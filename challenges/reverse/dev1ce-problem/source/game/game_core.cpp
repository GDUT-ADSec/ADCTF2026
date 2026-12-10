#include "game_core.h"

#include <algorithm>

#include "../build/gen/secrets.h"
#include "logic.h"

namespace game {

// Cheat Engine 的目标变量：4 字节、全局、.data 段、从不迁移、从不编码。
volatile std::uint32_t g_score = 0;
static std::uint32_t g_score_micro = 0;

namespace {

constexpr float kGravity = 2600.0f;
constexpr float kJumpVelocity = 820.0f;
constexpr float kFastFallScale = 2.4f;
constexpr float kSpeedMin = 330.0f;
constexpr float kSpeedMax = 920.0f;
constexpr float kSpeedGainPer10s = 7.5f;
constexpr float kPointsPerSecond = 10.0f;

constexpr float kSpawnMargin = 24.0f;
constexpr float kClearDuration = 4.0f;

struct ObstacleShape {
    int w;
    int h;
};

ObstacleShape shape_of(ObstacleKind k) {
    switch (k) {
        case ObstacleKind::BlockSmall: return {18, 36};
        case ObstacleKind::BlockWide: return {26, 50};
        case ObstacleKind::BlockTall: return {14, 62};
        case ObstacleKind::FlyerHigh: return {34, 22};
        case ObstacleKind::FlyerLow: return {34, 22};
    }
    return {18, 36};
}

World g_world;

std::uint32_t next_rand() {
    g_world.spawn_state = logic::mix_state(g_world.spawn_state ^ kMixSalt[g_world.spawn_state % 8u]);
    return g_world.spawn_state;
}

float rand01() { return static_cast<float>(next_rand() & 0xFFFFu) / 65535.0f; }

bool overlaps(float al, float ar, float at, float ab, float bl, float br, float bt, float bb) {
    return al < br && ar > bl && at < bb && ab > bt;
}

bool item_near_spawn_lane() {
    for (const Obstacle& o : g_world.obstacles) {
        if (o.x > kWidth - 80.0f && o.x < kWidth + 320.0f) return true;
    }
    return false;
}

void spawn_obstacle() {
    const std::uint32_t r = next_rand();
    ObstacleKind kind;
    switch (r % 100u) {
        case 0: case 1: case 2: kind = ObstacleKind::FlyerHigh; break;
        case 3: case 4: kind = ObstacleKind::FlyerLow; break;
        default: {
            const std::uint32_t q = (r >> 8) % 3u;
            kind = q == 0 ? ObstacleKind::BlockSmall
                          : (q == 1 ? ObstacleKind::BlockWide : ObstacleKind::BlockTall);
        } break;
    }
    g_world.obstacles.push_back({static_cast<float>(kWidth) + kSpawnMargin, kind});

    const float t = std::clamp((g_world.speed - kSpeedMin) / (kSpeedMax - kSpeedMin), 0.0f, 1.0f);
    const float base_gap = 1.15f - 0.35f * t;
    g_world.spawn_timer = base_gap + rand01() * 0.45f;
}

void maybe_spawn_items() {
    if (g_world.item.active || item_near_spawn_lane()) return;

    if (g_world.bayonet_timer <= 0.0f) {
        g_world.item = {static_cast<float>(kWidth) + 40.0f, ItemKind::Bayonet, true};
        g_world.bayonet_timer = 32.0f + rand01() * 14.0f;
        return;
    }
    if (g_world.awp_timer <= 0.0f) {
        g_world.item = {static_cast<float>(kWidth) + 40.0f, ItemKind::Awp, true};
        g_world.awp_timer = 78.0f + rand01() * 26.0f;
    }
}

void apply_item() {
    if (!g_world.item.active) return;
    const float left = g_world.item.x;
    const float right = g_world.item.x + static_cast<float>(kItemBoxW);
    const float top = static_cast<float>(kGroundY - kItemCenterDy - kItemBoxH / 2);
    const float bottom = static_cast<float>(kGroundY - kItemCenterDy + kItemBoxH / 2);

    const float star_left = static_cast<float>(kStarX);
    const float star_right = static_cast<float>(kStarX + kStarW);
    const float star_bottom = static_cast<float>(kGroundY) - g_world.star_y;
    const float star_h = g_world.ducking ? kStarDuckH : kStarH;
    const float star_top = star_bottom - star_h;

    if (!overlaps(star_left, star_right, star_top, star_bottom, left, right, top, bottom)) return;

    if (g_world.item.kind == ItemKind::Bayonet) {
        g_score += 50u;
        g_world.pending_sfx |= kSfxPickup;
    } else {
        g_score += 100u;
        g_world.clear_timer = kClearDuration;
        g_world.obstacles.clear();
        g_world.pending_sfx |= kSfxAwp;
    }
    g_world.item.active = false;
}

bool hits_obstacle() {
    const float star_left = static_cast<float>(kStarX);
    const float star_right = static_cast<float>(kStarX + kStarW);
    const float star_bottom = static_cast<float>(kGroundY) - g_world.star_y;
    const float star_h = g_world.ducking ? kStarDuckH : kStarH;
    const float star_top = star_bottom - star_h;

    for (const Obstacle& o : g_world.obstacles) {
        const float left = o.x;
        const float right = o.x + static_cast<float>(obstacle_width(o));
        const float top = static_cast<float>(obstacle_top(o));
        const float bottom = static_cast<float>(obstacle_top(o) + obstacle_height(o));
        if (overlaps(star_left, star_right, star_top, star_bottom, left, right, top, bottom)) return true;
    }
    return false;
}

void accumulate_score(float dt) {
    g_score_micro += static_cast<std::uint32_t>(kPointsPerSecond * dt * 1000000.0f);
    while (g_score_micro >= 1000000u) {
        g_score_micro -= 1000000u;
        g_score += 1u;
    }
}

}  // namespace

World& world() { return g_world; }

void reset() {
    g_world = World{};
    g_score = 0;
    g_score_micro = 0;
    g_world.state = State::Ready;
}

void start_run() {
    g_world.state = State::Running;
    g_world.hint_dismissed = true;
    g_world.spawn_timer = 1.4f;
}

void update(float dt, bool jump_pressed, bool duck_held, bool restart_pressed) {
    if (dt > 0.05f) dt = 0.05f;  // 防止窗口拖动造成的大步长

    if (restart_pressed) {
        reset();
        return;
    }

    switch (g_world.state) {
        case State::Ready:
            if (jump_pressed) start_run();
            break;

        case State::GameOver:
            if (jump_pressed) {
                reset();
                start_run();
            }
            break;

        case State::Recovery:
            break;

        case State::Running: {
            g_world.elapsed += dt;
            g_world.speed = std::min(kSpeedMax, kSpeedMin + kSpeedGainPer10s * (g_world.elapsed / 10.0f));
            g_world.bg_offset += g_world.speed * 0.25f * dt;
            while (g_world.bg_offset >= static_cast<float>(kWidth)) g_world.bg_offset -= kWidth;
            g_world.run_phase += dt * (g_world.speed / 120.0f);

            // 垂直运动
            if (jump_pressed && g_world.star_y <= 0.0f) {
                g_world.star_vy = kJumpVelocity;
                g_world.ducking = false;
            }
            if (g_world.star_y > 0.0f || g_world.star_vy > 0.0f) {
                const float g = duck_held ? kGravity * kFastFallScale : kGravity;
                g_world.star_vy -= g * dt;
                g_world.star_y += g_world.star_vy * dt;
                if (g_world.star_y <= 0.0f) {
                    g_world.star_y = 0.0f;
                    g_world.star_vy = 0.0f;
                }
                g_world.ducking = duck_held;
            } else {
                g_world.ducking = duck_held;
            }

            // 障碍推进
            const float dx = g_world.speed * dt;
            for (Obstacle& o : g_world.obstacles) o.x -= dx;
            g_world.obstacles.erase(
                std::remove_if(g_world.obstacles.begin(), g_world.obstacles.end(),
                               [](const Obstacle& o) { return o.x + 64.0f < -40.0f; }),
                g_world.obstacles.end());

            if (g_world.clear_timer > 0.0f) {
                g_world.clear_timer -= dt;
            } else {
                g_world.spawn_timer -= dt;
                if (g_world.spawn_timer <= 0.0f) spawn_obstacle();
            }

            // 道具
            g_world.bayonet_timer -= dt;
            g_world.awp_timer -= dt;
            maybe_spawn_items();
            if (g_world.item.active) g_world.item.x -= dx;
            if (g_world.item.active && g_world.item.x < -60.0f) g_world.item.active = false;
            apply_item();

            // 计分与判定
            accumulate_score(dt);

            if (hits_obstacle()) {
                g_world.state = State::GameOver;
                g_world.pending_sfx |= kSfxDeath;
                g_world.ducking = false;
            } else if (g_score >= kTargetScore) {
                g_world.state = State::Recovery;
            }
            break;
        }
    }

    if (g_world.hint_dismissed) {
        g_world.hint_fade = std::max(0.0f, g_world.hint_fade - dt * 1.5f);
    }
}

int star_top_y() {
    const int h = g_world.ducking ? kStarDuckH : kStarH;
    return kGroundY - static_cast<int>(g_world.star_y) - h;
}

int obstacle_top(const Obstacle& o) {
    switch (o.kind) {
        case ObstacleKind::FlyerHigh: return kGroundY - 68;
        case ObstacleKind::FlyerLow: return kGroundY - 22;
        default: return kGroundY - shape_of(o.kind).h;
    }
}

int obstacle_height(const Obstacle& o) { return shape_of(o.kind).h; }

int obstacle_width(const Obstacle& o) { return shape_of(o.kind).w; }

const char* state_name(State s) {
    switch (s) {
        case State::Ready: return "ready";
        case State::Running: return "running";
        case State::GameOver: return "gameover";
        case State::Recovery: return "recovery";
    }
    return "?";
}

}  // namespace game
