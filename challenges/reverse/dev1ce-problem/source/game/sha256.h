// 最小 SHA-256 实现（FIPS 180-4），无第三方依赖。
#pragma once
#include <cstddef>
#include <cstdint>

namespace sha256 {

void digest(const void* data, std::size_t len, std::uint8_t out[32]);

}  // namespace sha256
