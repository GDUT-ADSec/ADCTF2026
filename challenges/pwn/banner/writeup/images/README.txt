# 题解图片

已生成：

- 01-checksec.png   checksec 输出
- 02-offset.png     %38$p 命中 0x4141414141414141
- 03-got.png        printf@got 和 system@plt
- 04-getshell.png   改 GOT 后拿到 flag

生成方式：`work/gen_shots.py`，在 WSL 里真实执行命令后渲染成终端风格 PNG。
