#!/usr/bin/env python3
"""音乐密码 - 密文生成脚本

加密流程: flag -> 标准 Base64 -> 映射到自创表 -> 两位数字索引 -> 摩斯电码 -> 音符
"""

import base64

STD = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
CUS = "QWERTYUIOPASDFGHJKLZXCVBNMqwertyuiopasdfghjklzxcvbnm0123456789#@"

MORSE = {'0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-',
         '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
         '=': '-...-'}


def encrypt(flag: str) -> str:
    # 第一层: 魔改 Base64 (标准表字符替换为自创表字符)
    b64 = base64.b64encode(flag.encode()).decode()
    cipher = ''.join(CUS[STD.index(c)] if c != '=' else '=' for c in b64)
    # 第二层: 查自创表得两位数字索引 ('=' 直通), 转摩斯再转音符
    digits = ''.join(f"{CUS.index(c):02d}" if c != '=' else '=' for c in cipher)
    groups = [MORSE[d].replace('.', '♪').replace('-', '♫') for d in digits]
    # 每行 10 组排版
    return '\n'.join(' '.join(groups[i:i + 10]) for i in range(0, len(groups), 10))


if __name__ == '__main__':
    FLAG = "flag{Y0u_H4v3_M4st3r3d_B0th_M0rs3_4nd_B4se64_Enc0ding_T3chn1qu3s}"
    print(encrypt(FLAG))
