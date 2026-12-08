// 恢复协议逻辑：PRNG 状态混合（逻辑通道）、材料拼装、密钥派生、密封校验。
//
// 这些函数是 #2 的核心分析目标：
//   logic::mix_state()        —— 同时被障碍/道具生成调用（热函数）
//   logic::recovery_fragment()—— 生成第三段 8 字节材料，结果不落盘、不打印
//   logic::build_material()   —— 给出拼接模板与顺序
//   logic::restore_attempt()  —— SHA-256 派生 + 密封校验（缺 2 段材料，必然失败）
#pragma once

#include <cstdint>
#include <string>

namespace logic {

std::uint32_t mix_state(std::uint32_t state);

// 逻辑通道：8 字节材料
void recovery_fragment(std::uint8_t out[8]);

// 16 位小写十六进制
std::string logic_hex();

// "DEVICE/RESTORE/v1|<IMG>|<AUD>|<LOGIC>|1993-10"
std::string build_material(const char* img_hex, const char* aud_hex);

// SHA-256(material) 的前 4 字节与密封承诺比对
bool restore_attempt();

// 试炼口令（Flag 1），运行时从混淆表还原
std::string trial_key();

// 告诉选手"这是什么东西"的最小元信息（不含任何密钥材料）
const char* cipher_label();

}  // namespace logic
