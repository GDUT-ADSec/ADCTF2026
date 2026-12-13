#include <SDL.h>

#include <cstdio>
#include <string>

#include "assets.h"
#include "game_core.h"
#include "logic.h"
#include "render.h"

namespace {

constexpr int kFps = 60;

SDL_AudioDeviceID g_audio = 0;

struct Clip {
    Uint8* data = nullptr;
    Uint32 len = 0;
};

Clip g_boot;
Clip g_pickup;
Clip g_death;

bool load_clip(const char* resource, Clip& out) {
    const Blob blob = load_resource(resource);
    if (!blob.ok()) return false;

    SDL_AudioSpec want{};
    want.freq = 44100;
    want.format = AUDIO_S16SYS;
    want.channels = 1;

    SDL_RWops* rw = SDL_RWFromConstMem(blob.data, static_cast<int>(blob.size));
    Uint8* buf = nullptr;
    Uint32 len = 0;
    if (!SDL_LoadWAV_RW(rw, 1, &want, &buf, &len)) return false;
    out.data = buf;
    out.len = len;
    return true;
}

void play(const Clip& clip) {
    if (!g_audio || !clip.data) return;
    SDL_ClearQueuedAudio(g_audio);
    SDL_QueueAudio(g_audio, clip.data, clip.len);
    SDL_PauseAudioDevice(g_audio, 0);
}

void drain_sfx() {
    const unsigned sfx = game::world().pending_sfx;
    game::world().pending_sfx = game::kSfxNone;
    if (sfx & game::kSfxDeath) {
        play(g_death);
    } else if (sfx & game::kSfxAwp) {
        play(g_pickup);
    } else if (sfx & game::kSfxPickup) {
        play(g_pickup);
    }
}

}  // namespace

int main(int, char**) {
    SDL_SetHint(SDL_HINT_RENDER_SCALE_QUALITY, "nearest");
    if (SDL_Init(SDL_INIT_VIDEO | SDL_INIT_AUDIO | SDL_INIT_TIMER) != 0) {
        SDL_Log("SDL_Init 失败：%s", SDL_GetError());
        return 1;
    }

    SDL_Window* window = SDL_CreateWindow("dev1ceProblem", SDL_WINDOWPOS_CENTERED, SDL_WINDOWPOS_CENTERED,
                                          game::kWidth, game::kHeight, SDL_WINDOW_SHOWN);
    if (!window) {
        SDL_Log("创建窗口失败：%s", SDL_GetError());
        SDL_Quit();
        return 1;
    }

    SDL_Renderer* renderer = SDL_CreateRenderer(window, -1, SDL_RENDERER_ACCELERATED);
    if (!renderer) renderer = SDL_CreateRenderer(window, -1, SDL_RENDERER_SOFTWARE);
    if (!renderer) {
        SDL_Log("创建渲染器失败：%s", SDL_GetError());
        SDL_DestroyWindow(window);
        SDL_Quit();
        return 1;
    }
    SDL_SetRenderDrawBlendMode(renderer, SDL_BLENDMODE_BLEND);

    View view;
    if (!view.init(renderer)) {
        SDL_Log("素材加载失败：%s", SDL_GetError());
        SDL_DestroyRenderer(renderer);
        SDL_DestroyWindow(window);
        SDL_Quit();
        return 1;
    }

    SDL_AudioSpec want{};
    want.freq = 44100;
    want.format = AUDIO_S16SYS;
    want.channels = 1;
    want.samples = 2048;
    g_audio = SDL_OpenAudioDevice(nullptr, 0, &want, nullptr, 0);
    if (g_audio) {
        SDL_PauseAudioDevice(g_audio, 0);
        load_clip("BOOT_WAV", g_boot);
        load_clip("PICKUP_WAV", g_pickup);
        load_clip("DEATH_WAV", g_death);
        play(g_boot);
    }

    game::reset();

    const Uint64 freq = SDL_GetPerformanceFrequency();
    Uint64 last = SDL_GetPerformanceCounter();
    const double step = 1.0 / static_cast<double>(kFps);

    bool running = true;
    double accumulator = 0.0;

    while (running) {
        bool jump_pressed = false;
        bool restart_pressed = false;

        SDL_Event event;
        while (SDL_PollEvent(&event)) {
            if (event.type == SDL_QUIT) {
                running = false;
            } else if (event.type == SDL_KEYDOWN && event.key.repeat == 0) {
                switch (event.key.keysym.sym) {
                    case SDLK_SPACE:
                    case SDLK_UP:
                    case SDLK_w:
                        jump_pressed = true;
                        break;
                    case SDLK_r:
                        restart_pressed = true;
                        break;
                    case SDLK_ESCAPE:
                        running = false;
                        break;
                    default:
                        break;
                }
            }
        }

        const Uint8* keys = SDL_GetKeyboardState(nullptr);
        const bool duck_held = keys[SDL_SCANCODE_DOWN] || keys[SDL_SCANCODE_S];

        const Uint64 now = SDL_GetPerformanceCounter();
        const double dt = static_cast<double>(now - last) / static_cast<double>(freq);
        last = now;
        accumulator += dt;
        if (accumulator > 0.25) accumulator = 0.25;

        while (accumulator >= step) {
            game::update(static_cast<float>(step), jump_pressed, duck_held, restart_pressed);
            jump_pressed = false;
            restart_pressed = false;
            accumulator -= step;
            drain_sfx();
        }

        view.draw();

        const double frame_time = static_cast<double>(SDL_GetPerformanceCounter() - now) /
                                  static_cast<double>(freq);
        const double sleep_ms = (step - frame_time) * 1000.0;
        if (sleep_ms > 0.5) SDL_Delay(static_cast<Uint32>(sleep_ms));
    }

    if (g_audio) SDL_CloseAudioDevice(g_audio);
    if (g_boot.data) SDL_FreeWAV(g_boot.data);
    if (g_pickup.data) SDL_FreeWAV(g_pickup.data);
    if (g_death.data) SDL_FreeWAV(g_death.data);
    SDL_DestroyRenderer(renderer);
    SDL_DestroyWindow(window);
    SDL_Quit();
    return 0;
}
