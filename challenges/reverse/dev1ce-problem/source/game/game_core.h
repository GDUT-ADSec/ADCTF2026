// 游戏核心：纯逻辑，不依赖 SDL，便于无头仿真验证。
//
// 分数 g_score 是 4 字节 volatile 全局变量，地址固定在 .data 段——
// 这是 #1 的 Cheat Engine 入口，刻意不做任何编码或校验。
#pragma once

#include <cstdint>
#include <vector>

namespace game {

constexpr int kWidth = 880;
constexpr int kHeight = 260;
constexpr int kGroundY = 210;
constexpr int kStarX = 120;
constexpr int kStarW = 40;
constexpr int kStarH = 48;
constexpr int kStarDuckH = 26;
constexpr std::uint32_t kTargetScore = 3000;

// 加分道具：方形拾取判定框 + 悬浮中心距地面高度，渲染层共用同一组常量
constexpr int kItemBoxW = 40;
constexpr int kItemBoxH = 40;
constexpr int kItemCenterDy = 40;

enum class State { Ready, Running, GameOver, Recovery };

enum class ObstacleKind { BlockSmall, BlockWide, BlockTall, FlyerHigh, FlyerLow };

struct Obstacle {
    float x = 0.0f;
    ObstacleKind kind = ObstacleKind::BlockSmall;
};

enum class ItemKind { Bayonet, Awp };

struct Item {
    float x = 0.0f;
    ItemKind kind = ItemKind::Bayonet;
    bool active = false;
};

enum Sound : unsigned {
    kSfxNone = 0,
    kSfxPickup = 1u << 0,
    kSfxDeath = 1u << 1,
    kSfxAwp = 1u << 2,
};

struct World {
    State state = State::Ready;
    float star_y = 0.0f;      // 距地面高度
    float star_vy = 0.0f;     // 向上为正
    bool ducking = false;
    float speed = 330.0f;
    float elapsed = 0.0f;
    float spawn_timer = 1.2f;
    float bayonet_timer = 30.0f;
    float awp_timer = 75.0f;
    float clear_timer = 0.0f;
    float bg_offset = 0.0f;
    float run_phase = 0.0f;
    float hint_fade = 1.0f;
    bool hint_dismissed = false;
    unsigned pending_sfx = kSfxNone;
    std::uint32_t spawn_state = 0xC0FFEE11u;
    std::vector<Obstacle> obstacles;
    Item item;
};

extern volatile std::uint32_t g_score;

World& world();
void reset();
void start_run();
void update(float dt, bool jump_pressed, bool duck_held, bool restart_pressed);

int star_top_y();
int obstacle_top(const Obstacle& o);
int obstacle_height(const Obstacle& o);
int obstacle_width(const Obstacle& o);
const char* state_name(State s);

}  // namespace game
