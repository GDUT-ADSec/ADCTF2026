#include "render.h"

#include <cmath>
#include <cstdio>

#include "assets.h"
#include "game_core.h"
#include "logic.h"
#include "png.h"

namespace {

constexpr int kCellW = 10;
constexpr int kCellH = 20;

const SDL_Color kInk{0x53, 0x53, 0x53, 0xFF};
const SDL_Color kStarTint{0xFF, 0xFF, 0xFF, 0xFF};

SDL_Texture* make_texture(SDL_Renderer* ren, const ImageRGBA& img) {
    SDL_Texture* tex = SDL_CreateTexture(ren, SDL_PIXELFORMAT_RGBA32, SDL_TEXTUREACCESS_STATIC, img.w, img.h);
    if (!tex) return nullptr;
    SDL_UpdateTexture(tex, nullptr, img.px.data(), img.w * 4);
    SDL_SetTextureBlendMode(tex, SDL_BLENDMODE_BLEND);
    return tex;
}

SDL_Texture* load_png_texture(SDL_Renderer* ren, const char* resource) {
    const Blob blob = load_resource(resource);
    if (!blob.ok()) {
        SDL_Log("缺少资源：%s", resource);
        return nullptr;
    }
    ImageRGBA img;
    std::string err;
    if (!decode_png(blob.data, blob.size, img, &err)) {
        SDL_Log("解码 %s 失败：%s", resource, err.c_str());
        return nullptr;
    }
    return make_texture(ren, img);
}

void fill_rect(SDL_Renderer* ren, int x, int y, int w, int h, SDL_Color c) {
    SDL_SetRenderDrawColor(ren, c.r, c.g, c.b, c.a);
    SDL_Rect r{x, y, w, h};
    SDL_RenderFillRect(ren, &r);
}

void stroke_rect(SDL_Renderer* ren, int x, int y, int w, int h, SDL_Color c) {
    SDL_SetRenderDrawColor(ren, c.r, c.g, c.b, c.a);
    SDL_Rect r{x, y, w, h};
    SDL_RenderDrawRect(ren, &r);
}

}  // namespace

bool View::init(SDL_Renderer* renderer) {
    ren_ = renderer;
    assets_.star = load_png_texture(ren_, "STAR_PNG");
    assets_.background = load_png_texture(ren_, "BACKGROUND_PNG");
    assets_.bayonet = load_png_texture(ren_, "RUBY_BAYONET_PNG");
    assets_.awp = load_png_texture(ren_, "ETERNAL_AWP_PNG");
    assets_.font = load_png_texture(ren_, "FONT_PNG");
    return assets_.star && assets_.background && assets_.bayonet && assets_.awp && assets_.font;
}

void View::draw_texture(SDL_Texture* t, int x, int y, int w, int h, int alpha) {
    if (!t) return;
    SDL_SetTextureAlphaMod(t, static_cast<Uint8>(alpha));
    SDL_Rect dst{x, y, w, h};
    SDL_RenderCopy(ren_, t, nullptr, &dst);
    SDL_SetTextureAlphaMod(t, 255);
}

int View::text_width(const std::string& s, int scale) const {
    return static_cast<int>(s.size()) * kCellW * scale;
}

void View::draw_text(const std::string& s, int x, int y, int scale, SDL_Color color) {
    if (!assets_.font) return;
    SDL_SetTextureColorMod(assets_.font, color.r, color.g, color.b);
    int cx = x;
    for (unsigned char ch : s) {
        if (ch >= 32 && ch <= 126) {
            const int idx = ch - 32;
            SDL_Rect src{(idx % 16) * kCellW, (idx / 16) * kCellH, kCellW, kCellH};
            SDL_Rect dst{cx, y, kCellW * scale, kCellH * scale};
            SDL_RenderCopy(ren_, assets_.font, &src, &dst);
        }
        cx += kCellW * scale;
    }
    SDL_SetTextureColorMod(assets_.font, 255, 255, 255);
}

void View::draw_text_center(const std::string& s, int cx, int y, int scale, SDL_Color color) {
    draw_text(s, cx - text_width(s, scale) / 2, y, scale, color);
}

void View::draw_world() {
    using namespace game;
    const World& w = world();

    // 视差云层
    const int off = static_cast<int>(w.bg_offset);
    draw_texture(assets_.background, -off, 0, kWidth, kHeight, 255);
    draw_texture(assets_.background, kWidth - off, 0, kWidth, kHeight, 255);

    // 地面线
    fill_rect(ren_, 0, kGroundY, kWidth, 2, kInk);

    // 地面碎点（随云层同步滚动，装饰用）
    for (int i = 0; i < 14; ++i) {
        const float base = static_cast<float>(i) * 71.0f;
        const float x = std::fmod(base - w.bg_offset * 1.6f + 1400.0f, 1000.0f) - 40.0f;
        fill_rect(ren_, static_cast<int>(x), kGroundY + 6, 6, 2, SDL_Color{0xC9, 0xC9, 0xC9, 0xFF});
    }

    // 障碍
    for (const Obstacle& o : w.obstacles) {
        const int x = static_cast<int>(o.x);
        const int top = obstacle_top(o);
        const int ow = obstacle_width(o);
        const int oh = obstacle_height(o);
        if (o.kind == ObstacleKind::FlyerHigh || o.kind == ObstacleKind::FlyerLow) {
            stroke_rect(ren_, x, top, ow, oh, kInk);
            stroke_rect(ren_, x + 1, top + 1, ow - 2, oh - 2, kInk);
            fill_rect(ren_, x + 6, top + oh / 2 - 1, ow - 12, 2, kInk);
        } else {
            fill_rect(ren_, x, top, ow, oh, kInk);
            fill_rect(ren_, x + ow - 4, top + 4, 2, oh - 8, SDL_Color{0x77, 0x77, 0x77, 0xFF});
        }
    }

    // 道具：以拾取框中心为锚点，按各自素材尺寸居中绘制
    if (w.item.active) {
        const bool awp = w.item.kind == ItemKind::Awp;
        const int cx = static_cast<int>(w.item.x) + kItemBoxW / 2;
        const int cy = kGroundY - kItemCenterDy + static_cast<int>(std::sin(w.elapsed * 3.0f) * 3.0f);
        if (awp) {
            draw_texture(assets_.awp, cx - 32, cy - 14, 64, 28);
        } else {
            draw_texture(assets_.bayonet, cx - 24, cy - 24, 48, 48);
        }
    }

    // 主角
    const int sy = star_top_y();
    const int bob = (w.state == State::Running && w.star_y <= 0.0f)
                        ? static_cast<int>(std::sin(w.run_phase) * 1.5f)
                        : 0;
    if (w.ducking) {
        draw_texture(assets_.star, kStarX - 8, kGroundY - kStarDuckH - 2, 56, 30);
    } else {
        draw_texture(assets_.star, kStarX - 8, sy - 2 + bob, 56, 56);
    }
    (void)kStarTint;

    // 分数
    char buf[32];
    std::snprintf(buf, sizeof buf, "%05u", static_cast<unsigned>(g_score));
    draw_text(buf, kWidth - text_width(buf, 2) - 18, 16, 2, kInk);

    // 操作提示（唯一允许出现在界面上的文字）
    if (w.hint_fade > 0.01f) {
        const int alpha = static_cast<int>(w.hint_fade * 160.0f);
        draw_text_center("SPACE / UP   JUMP        DOWN   DUCK", kWidth / 2, kHeight - 34, 1,
                         SDL_Color{kInk.r, kInk.g, kInk.b, static_cast<Uint8>(alpha)});
    }
}

void View::draw_game_over() {
    using namespace game;
    fill_rect(ren_, 0, 0, kWidth, kHeight, SDL_Color{247, 247, 247, 190});
    draw_text_center("GAME OVER", kWidth / 2, 92, 3, kInk);
    draw_text_center("PRESS R TO RESTART", kWidth / 2, 172, 1, SDL_Color{0x8A, 0x8A, 0x8A, 0xFF});
}

void View::draw_recovery_card() {
    using namespace game;
    const int card_w = 440;
    const int card_h = 200;
    const int cx = kWidth / 2;
    const int card_x = cx - card_w / 2;
    const int card_y = (kHeight - card_h) / 2;

    fill_rect(ren_, 0, 0, kWidth, kHeight, SDL_Color{247, 247, 247, 235});
    fill_rect(ren_, card_x, card_y, card_w, card_h, SDL_Color{255, 255, 255, 255});
    stroke_rect(ren_, card_x, card_y, card_w, card_h, kInk);
    stroke_rect(ren_, card_x + 1, card_y + 1, card_w - 2, card_h - 2, kInk);

    const std::string bar(38, '=');
    draw_text_center(bar, cx, card_y + 18, 1, kInk);
    draw_text_center("DEVICE RECOVERY TERMINAL", cx, card_y + 35, 1, kInk);
    draw_text_center(bar, cx, card_y + 52, 1, kInk);

    draw_text_center("SCORE THRESHOLD REACHED", cx, card_y + 75, 1, kInk);
    draw_text_center("RECOVERY TRIAL UNLOCKED", cx, card_y + 92, 1, kInk);

    draw_text_center("TRIAL KEY:", cx, card_y + 116, 1, kInk);
    draw_text_center(logic::trial_key(), cx, card_y + 137, 1, kInk);

    draw_text_center(bar, cx, card_y + 162, 1, kInk);

    (void)logic::cipher_label();
    (void)logic::restore_attempt();
}

void View::draw() {
    using namespace game;
    const World& w = world();

    SDL_SetRenderDrawColor(ren_, 247, 247, 247, 255);
    SDL_RenderClear(ren_);

    draw_world();

    switch (w.state) {
        case State::GameOver: draw_game_over(); break;
        case State::Recovery: draw_recovery_card(); break;
        default: break;
    }

    SDL_RenderPresent(ren_);
}
