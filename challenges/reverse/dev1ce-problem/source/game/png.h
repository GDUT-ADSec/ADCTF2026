// 最小 PNG 解码器：支持 8-bit / 非隔行的灰度、灰度+Alpha、RGB、RGBA。
#pragma once

#include <cstddef>
#include <cstdint>
#include <string>
#include <vector>

struct ImageRGBA {
    int w = 0;
    int h = 0;
    std::vector<std::uint8_t> px;  // w*h*4, R,G,B,A
};

bool decode_png(const std::uint8_t* data, std::size_t size, ImageRGBA& out, std::string* err);
