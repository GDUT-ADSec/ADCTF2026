// 渲染层：网页风格的极简 Dino 画面。
#pragma once

#include <string>

#include <SDL.h>

struct Assets {
    SDL_Texture* star = nullptr;
    SDL_Texture* background = nullptr;
    SDL_Texture* bayonet = nullptr;
    SDL_Texture* awp = nullptr;
    SDL_Texture* font = nullptr;
};

class View {
public:
    bool init(SDL_Renderer* renderer);
    void draw();

    SDL_Renderer* renderer() const { return ren_; }

private:
    SDL_Renderer* ren_ = nullptr;
    Assets assets_{};

    void draw_texture(SDL_Texture* t, int x, int y, int w, int h, int alpha = 255);
    void draw_text(const std::string& s, int x, int y, int scale, SDL_Color color);
    void draw_text_center(const std::string& s, int cx, int y, int scale, SDL_Color color);
    int text_width(const std::string& s, int scale) const;
    void draw_world();
    void draw_recovery_card();
    void draw_game_over();
};
