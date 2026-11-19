# 题解图片

已生成：

- 01-checksec.png   checksec 输出（Full RELRO）
- 02-gadget.png     pop rdi / pop rsi / pop rdx / leave; ret
- 03-pivot.png      gdb 单步两次 leave，rsp 从栈迁到 cmd+0x30
- 04-getshell.png   read 写 /bin/sh + system 拿 shell

生成方式：`work/gen_shots.py`，在 WSL 里真实执行命令后渲染成终端风格 PNG。
