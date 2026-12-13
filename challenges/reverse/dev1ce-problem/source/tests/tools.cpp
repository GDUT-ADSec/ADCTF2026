// 出题人内部工具（不随附件分发）：
//   tools shot <out.bmp> <ready|running|recovery|gameover>   无头渲染一帧
//   tools bot  [seconds]                                     机器人试玩，验证可通关
//
// 用 SDL 的 dummy 视频驱动 + 软件渲染器，可在无窗口环境下运行。
#include <SDL.h>

#include <algorithm>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

#include "game_core.h"
#include "render.h"

namespace {

constexpr double kStep = 1.0 / 60.0;

struct Input {
    bool jump = false;
    bool duck = false;
};

// 简单机器人：按"到达障碍的时间"决定跳或蹲。
Input bot_decide() {
    using namespace game;
    const World& w = world();
    Input in;

    float nearest = 1e9f;
    game::ObstacleKind nearest_kind = game::ObstacleKind::BlockSmall;

    for (const Obstacle& o : w.obstacles) {
        const float right = o.x + static_cast<float>(obstacle_width(o));
        if (right < static_cast<float>(kStarX)) continue;  // 已过去
        if (o.x < nearest) {
            nearest = o.x;
            nearest_kind = o.kind;
        }
    }
    if (nearest > 1e8f) return in;

    const float gap = nearest - static_cast<float>(kStarX + kStarW);
    const float t = gap / w.speed;  // 到达所需时间

    const bool high_flyer = nearest_kind == game::ObstacleKind::FlyerHigh;
    if (high_flyer) {
        if (t < 0.34f) in.duck = true;
        return in;
    }
    if (t < 0.30f && w.star_y <= 0.0f) in.jump = true;
    return in;
}

template <typename Fn>
void run_frames(int frames, Fn&& controller, bool use_bot) {
    for (int i = 0; i < frames; ++i) {
        Input in;
        if (use_bot) in = bot_decide();
        controller(in, i);
        game::update(static_cast<float>(kStep), in.jump, in.duck, false);
    }
}

void do_shot(SDL_Renderer* ren, const char* path, const std::string& mode) {
    game::reset();
    if (mode == "ready") {
        run_frames(20, [](Input&, int) {}, false);
    } else if (mode == "running") {
        run_frames(60, [](Input& in, int) { in.jump = true; }, false);
        run_frames(300, [](Input&, int) {}, true);
    } else if (mode == "gameover") {
        run_frames(60, [](Input& in, int) { in.jump = true; }, false);
        run_frames(900, [](Input&, int) {}, false);  // 不躲不跳，必然撞
    } else if (mode == "recovery") {
        run_frames(60, [](Input& in, int) { in.jump = true; }, false);
        run_frames(240, [](Input&, int) {}, true);
        game::g_score = game::kTargetScore;
        run_frames(2, [](Input&, int) {}, false);
    } else if (mode == "item-bayonet" || mode == "item-awp") {
        run_frames(60, [](Input& in, int) { in.jump = true; }, false);
        run_frames(120, [](Input&, int) {}, true);
        const bool awp = mode == "item-awp";
        game::world().item = {620.0f, awp ? game::ItemKind::Awp : game::ItemKind::Bayonet, true};
        game::world().obstacles.clear();  // 只留道具，方便观察
        run_frames(1, [](Input&, int) {}, false);
    } else {
        std::fprintf(stderr, "未知模式：%s\n", mode.c_str());
        return;
    }

    View view;
    if (!view.init(ren)) {
        std::fprintf(stderr, "素材初始化失败\n");
        return;
    }
    view.draw();

    SDL_Surface* surface =
        SDL_CreateRGBSurfaceWithFormat(0, game::kWidth, game::kHeight, 32, SDL_PIXELFORMAT_ARGB8888);
    if (!surface) return;
    SDL_RenderReadPixels(ren, nullptr, SDL_PIXELFORMAT_ARGB8888, surface->pixels, surface->pitch);
    SDL_SaveBMP(surface, path);
    SDL_FreeSurface(surface);
    std::printf("state=%s score=%u -> %s\n", game::state_name(game::world().state),
                static_cast<unsigned>(game::g_score), path);
}

int do_bot(double max_seconds) {
    game::reset();
    game::update(static_cast<float>(kStep), true, false, false);  // 开局

    double t = 0.0;
    int deaths = 0;
    double survival_best = 0.0;
    double survival = 0.0;

    while (t < max_seconds && game::world().state != game::State::Recovery) {
        const Input in = bot_decide();
        game::update(static_cast<float>(kStep), in.jump, in.duck, false);
        t += kStep;
        survival += kStep;
        if (game::world().state == game::State::GameOver) {
            ++deaths;
            survival_best = std::max(survival_best, survival);
            survival = 0.0;
            game::update(static_cast<float>(kStep), true, false, false);  // 重开
            game::update(static_cast<float>(kStep), true, false, false);
        }
    }

    std::printf("bot: t=%.1fs score=%u state=%s deaths=%d best=%.1fs\n", t,
                static_cast<unsigned>(game::g_score), game::state_name(game::world().state), deaths,
                survival_best);
    return game::world().state == game::State::Recovery ? 0 : 2;
}

}  // namespace

int main(int argc, char** argv) {
    if (argc < 2) {
        std::fprintf(stderr, "usage: tools shot <out.bmp> <mode> | tools bot [seconds]\n");
        return 1;
    }

    const bool need_video = std::strcmp(argv[1], "shot") == 0;
    if (need_video && argc < 4) {
        std::fprintf(stderr, "usage: tools shot <out.bmp> <mode>\n");
        return 1;
    }

    SDL_SetHint(SDL_HINT_RENDER_DRIVER, "software");
    if (SDL_Init(need_video ? SDL_INIT_VIDEO : SDL_INIT_TIMER) != 0) {
        std::fprintf(stderr, "SDL_Init 失败：%s\n", SDL_GetError());
        return 1;
    }

    int rc = 0;
    if (need_video) {
        SDL_Window* window =
            SDL_CreateWindow("tools", 0, 0, game::kWidth, game::kHeight, SDL_WINDOW_HIDDEN);
        SDL_Renderer* ren = SDL_CreateRenderer(window, -1, SDL_RENDERER_SOFTWARE);
        if (!ren) {
            std::fprintf(stderr, "渲染器失败：%s\n", SDL_GetError());
            rc = 1;
        } else {
            do_shot(ren, argv[2], argv[3]);
            SDL_DestroyRenderer(ren);
        }
        SDL_DestroyWindow(window);
    } else if (std::strcmp(argv[1], "bot") == 0) {
        const double seconds = argc > 2 ? std::atof(argv[2]) : 900.0;
        rc = do_bot(seconds);
    } else {
        std::fprintf(stderr, "未知命令：%s\n", argv[1]);
        rc = 1;
    }

    SDL_Quit();
    return rc;
}
