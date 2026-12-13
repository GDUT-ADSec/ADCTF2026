#include "logic.h"

#include <cstdio>
#include <cstring>

#include "../build/gen/secrets.h"
#include "sha256.h"

namespace {

constexpr char kMaterialTemplate[] = "DEVICE/RESTORE/v1|%s|%s|%s|1993-10";
constexpr int kSealPrefixLen = 5;

// 让分析者能确认容器算法，但不泄露任何密钥材料
constexpr char kCipherLabel[] = "core/aes-256-gcm/nonce12/tag16";

}  // namespace

namespace logic {

std::uint32_t mix_state(std::uint32_t state) {
    state ^= state >> 13;
    state *= 0x85EBCA6Bu;
    state ^= state >> 16;
    state *= 0xC2B2AE35u;
    state ^= state >> 16;
    return state;
}

void recovery_fragment(std::uint8_t out[8]) {
    std::uint32_t s = kMixSeed;
    for (int i = 0; i < 8; ++i) {
        s = mix_state(s ^ kMixSalt[i]);
        out[i] = static_cast<std::uint8_t>((s >> kByteSelectorShift) & 0xFFu);
    }
}

std::string logic_hex() {
    std::uint8_t f[8];
    recovery_fragment(f);
    char buf[17];
    for (int i = 0; i < 8; ++i) std::snprintf(buf + i * 2, 3, "%02x", f[i]);
    buf[16] = '\0';
    return std::string(buf);
}

std::string build_material(const char* img_hex, const char* aud_hex) {
    const std::string lg = logic_hex();
    char buf[192];
    std::snprintf(buf, sizeof buf, kMaterialTemplate, img_hex, aud_hex, lg.c_str());
    return std::string(buf);
}

bool restore_attempt() {
    // 本机缺少图像/音频两段材料，只能以空串参与拼装 —— 结果必然与密封承诺不符。
    const std::string material = build_material("", "");
    std::uint8_t key[32];
    sha256::digest(material.data(), material.size(), key);

    std::uint8_t seal_input[kSealPrefixLen + 32];
    std::memcpy(seal_input, "SEAL|", kSealPrefixLen);
    std::memcpy(seal_input + kSealPrefixLen, key, 32);

    std::uint8_t seal[32];
    sha256::digest(seal_input, sizeof seal_input, seal);

    // 取地址并经由 volatile 指针读取：让编译器把承诺值实实在在写进 .data，
    // 便于分析者用十六进制视图确认"这里有一个 4 字节校验值"。
    const volatile unsigned char* expected = kSealId;
    int diff = 0;
    for (int i = 0; i < 4; ++i) diff |= (seal[i] ^ expected[i]);
    return diff == 0;
}

std::string trial_key() {
    std::string s;
    s.reserve(sizeof(kFlag1Obf));
    for (std::size_t i = 0; i < sizeof(kFlag1Obf); ++i) {
        s.push_back(static_cast<char>(kFlag1Obf[i] ^ kFlag1Key[i % sizeof(kFlag1Key)]));
    }
    return s;
}

const char* cipher_label() { return kCipherLabel; }

}  // namespace logic
