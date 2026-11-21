# Writeup：音乐密码

## Flag

```
flag{Y0u_H4v3_M4st3r3d_B0th_M0rs3_4nd_B4se64_Enc0ding_T3chn1qu3s}
```

## 解题过程

###

### 第一步：推出摩斯电码并解密

我们可以观察到密文每组恰好 5 个音符，两种音符对应的意思各不相同。于是我们有了三个怀疑对象：二进制、摩斯电码和培根密码。那到底是哪一个呢？
我们认真观察一下这175组符号，除了最后一组，其他174组要么 ♪ 都在 ♫ 前面，要么 ♫ 都在 ♪ 前面，绝无 ♪♫♪♫♪ 这种交错混排。若是二进制和培根密码，那这种交错的现象应该多次出现而不是成为一种特例，那基本可以确定是摩斯电码了，但是这个特例又是怎么回事呢？我们得找出原因。查一下摩斯表，原来是'='，那我们的猜想就就闭环了，这就是摩斯电码，接下来让我们写脚本来把密文还原。




让我们写个脚本来恢复第一层加密


```python
M2C = {'-----':'0','.----':'1','..---':'2','...--':'3','....-':'4','.....':'5',
       '-....':'6','--...':'7','---..':'8','----.':'9','-...-':'='}

notes = """♪♪♫♫♫ ♪♪♪♪♪ ♪♪♪♫♫ ♫♫♫♪♪ ♪♪♪♪♫ ♫♫♫♫♪ ♪♪♪♫♫ ♪♪♪♫♫ ♪♪♫♫♫ ♪♪♪♪♪
♪♪♪♪♪ ♪♪♪♪♪ ♪♪♪♪♫ ♪♪♪♪♪ ♪♪♫♫♫ ♪♪♪♪♪ ♪♫♫♫♫ ♪♪♫♫♫ ♫♫♫♫♫ ♫♫♪♪♪
♪♪♫♫♫ ♪♫♫♫♫ ♪♪♪♫♫ ♪♫♫♫♫ ♪♫♫♫♫ ♫♫♫♪♪ ♫♫♫♫♫ ♪♪♪♫♫ ♪♫♫♫♫ ♫♫♪♪♪
♪♪♪♪♪ ♪♪♪♪♫ ♪♫♫♫♫ ♪♪♫♫♫ ♪♪♪♪♪ ♪♪♪♫♫ ♫♪♪♪♪ ♪♫♫♫♫ ♪♫♫♫♫ ♪♪♪♫♫
♪♫♫♫♫ ♪♪♪♫♫ ♫♫♫♫♫ ♫♫♪♪♪ ♪♫♫♫♫ ♪♪♪♫♫ ♪♪♪♪♪ ♪♪♫♫♫ ♪♫♫♫♫ ♪♪♫♫♫
♪♪♪♪♪ ♪♪♪♪♪ ♫♫♫♫♫ ♫♫♫♪♪ ♪♪♪♪♪ ♪♫♫♫♫ ♪♪♫♫♫ ♪♪♪♪♪ ♫♫♫♫♫ ♪♪♪♪♪
♫♪♪♪♪ ♪♫♫♫♫ ♫♫♫♫♫ ♪♪♫♫♫ ♪♫♫♫♫ ♪♪♫♫♫ ♫♫♫♫♫ ♫♫♪♪♪ ♪♫♫♫♫ ♫♫♪♪♪
♪♪♪♪♫ ♫♫♫♫♫ ♪♪♫♫♫ ♪♪♪♫♫ ♪♪♪♪♪ ♪♪♫♫♫ ♪♪♪♪♪ ♪♪♫♫♫ ♪♪♪♪♫ ♫♫♫♪♪
♪♪♫♫♫ ♫♫♫♪♪ ♪♪♪♫♫ ♫♫♫♫♪ ♪♫♫♫♫ ♪♪♫♫♫ ♪♪♪♪♪ ♪♫♫♫♫ ♪♪♫♫♫ ♪♪♪♫♫
♪♪♪♪♪ ♪♫♫♫♫ ♪♫♫♫♫ ♫♫♪♪♪ ♪♪♪♪♫ ♫♪♪♪♪ ♪♪♫♫♫ ♪♪♪♪♪ ♫♫♫♫♫ ♪♪♪♪♪
♫♪♪♪♪ ♪♫♫♫♫ ♫♫♫♫♫ ♪♪♫♫♫ ♪♫♫♫♫ ♪♪♪♫♫ ♫♫♫♫♫ ♫♫♪♪♪ ♪♫♫♫♫ ♪♪♪♫♫
♪♪♪♫♫ ♫♫♪♪♪ ♪♫♫♫♫ ♪♪♪♫♫ ♪♪♪♫♫ ♪♪♪♪♪ ♪♫♫♫♫ ♫♫♪♪♪ ♪♪♪♫♫ ♪♫♫♫♫
♪♫♫♫♫ ♫♫♪♪♪ ♪♪♫♫♫ ♪♪♫♫♫ ♪♪♪♪♪ ♫♫♪♪♪ ♪♪♪♫♫ ♪♪♪♪♪ ♪♫♫♫♫ ♪♪♫♫♫
♫♫♫♫♫ ♫♪♪♪♪ ♪♫♫♫♫ ♫♫♪♪♪ ♪♪♪♪♫ ♪♫♫♫♫ ♪♪♫♫♫ ♫♫♪♪♪ ♪♪♪♫♫ ♫♫♫♪♪
♪♪♫♫♫ ♫♫♫♫♪ ♪♪♪♫♫ ♪♫♫♫♫ ♪♪♫♫♫ ♪♫♫♫♫ ♫♫♫♫♫ ♪♪♪♫♫ ♪♫♫♫♫ ♪♪♪♫♫
♪♪♪♫♫ ♪♪♪♪♪ ♪♪♫♫♫ ♫♪♪♪♪ ♫♫♫♫♫ ♫♪♪♪♪ ♪♪♪♪♪ ♫♪♪♪♪ ♪♪♪♪♫ ♫♫♫♫♪
♪♪♫♫♫ ♫♫♫♪♪ ♪♪♫♫♫ ♪♪♪♫♫ ♪♪♫♫♫ ♫♫♫♫♫ ♪♪♪♪♪ ♪♫♫♫♫ ♪♪♫♫♫ ♫♫♫♪♪
♪♪♪♪♪ ♪♪♪♪♪ ♪♪♪♪♪ ♪♪♫♫♫ ♫♪♪♪♫"""          # 题目密文全文
digits = ''.join(M2C[g.replace('♪','.').replace('♫','-')] for g in notes.split())
print(digits)   # 253849332555452512072131180317 ... =
```

### 第二步：找出密码表并用其推出flag
解码完是一大串数字和一个等号，好像没什么规律，但如果我们把每两个数字分为一组，就会发现每一组数字都小于64，而且还有一个等号，那我们就可以推测这是base64加密。
让我们直接在cyberchef上恢复，等等，怎么是乱码，我的flag跑哪去了?
因为base64的密码表被魔改了导致原来的模板不起作用了，所以让我们写个脚本，找一下新的密码表，并直接用它来找出flag
在这里先来讲一下找密码表的原理，由于我们的flag规定格式为'flag{...}'，所以在多种不同密码表的枚举中，只要我们看见了带'flag{'的就能大致推断这就是我们要的答案了。

 ```python
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""已知明文攻击恢复魔改 Base64 密码表（在 writeup 目录下运行，密文取自 ../README.md）"""

import base64
import re

STD = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"

MORSE = {'-----': '0', '.----': '1', '..---': '2', '...--': '3', '....-': '4',
         '.....': '5', '-....': '6', '--...': '7', '---..': '8', '----.': '9',
         '-...-': '='}

README = '../README.md'   # 题目 README，密文在 "## 密文" 一节


def notes_to_symbols(notes):
    """音符 -> 摩斯 -> 符号串(两位数字 + 末尾 '=')"""
    return ''.join(MORSE[g.replace('♪', '.').replace('♫', '-')]
                   for g in notes.split())


def split_symbols(sym):
    """符号串 -> ['25','38',...,'=']  数字两位一组, '=' 单独一组"""
    out, i = [], 0
    while i < len(sym):
        out.append(sym[i] if sym[i] == '=' else sym[i:i + 2])
        i += 1 if sym[i] == '=' else 2
    return out


def determined_b64_chars(plain):
    """已知明文经标准 Base64 编码后, 完全确定的字符数"""
    b64 = base64.b64encode(plain.encode()).decode()
    full = (len(plain) // 3) * 4            # 完整 3 字节组: 4 个字符全部确定
    extra = {0: 0, 1: 1, 2: 2}[len(plain) % 3]  # 余1字节->1个, 余2字节->2个
    return b64[:full + extra]


def recover_table(symbols, known_plain):
    """已知明文攻击: 返回 {符号: 标准Base64字符}"""
    known = determined_b64_chars(known_plain)
    table = {}
    for sym, std_char in zip(symbols, known):
        if sym in table and table[sym] != std_char:
            raise ValueError(f'矛盾: "{sym}" 同时映射到 {table[sym]} 和 {std_char}')
        table[sym] = std_char
    return table


def guess_full_table(table):
    """找规律补全: 若每个数字对的数值都等于其标准表下标 -> 表是标准顺序(恒等映射)"""
    if table and all(s.isdigit() and int(s) == STD.index(c) for s, c in table.items()):
        return {f'{i:02d}': STD[i] for i in range(64)}, '数字对数值 == 标准表下标'
    return table, None


def decode(symbols, table):
    b64 = ''.join('=' if s == '=' else table.get(s, '?') for s in symbols)
    if '?' in b64:
        return b64, None
    return b64, base64.b64decode(b64).decode()


def main():
    text = open(README, encoding='utf8').read()
    notes = re.search(r'## 密文\s*```\s*(.*?)```', text, re.S).group(1)

    symbols = split_symbols(notes_to_symbols(notes))
    print(f'[1] 摩斯解码: 共 {len(symbols)} 个符号 '
          f'({len(symbols) - 1} 个数字对 + 1 个末尾等号)')

    known = 'flag{'
    table = recover_table(symbols, known)
    print(f'[2] 已知明文 "{known}" 完全确定前 {len(determined_b64_chars(known))} 个标准字符, '
          f'恢复出 {len(table)} 条映射:')
    for s in sorted(table):
        print(f'        {s} -> {table[s]}')

    full, rule = guess_full_table(table)
    if rule:
        print(f'[3] 规律发现: {rule} -> 整张 64 字符表直接推出')

    b64, flag = decode(symbols, full)
    print(f'[4] 还原标准 Base64:\n    {b64}')
    if flag:
        print(f'[5] FLAG: {flag}')
    else:
        print('[5] 表不完整, 未知符号以 ? 占位 (实际攻击中可用"明文是可打印ASCII"继续约束推导)')


if __name__ == '__main__':
    main()
 ```

