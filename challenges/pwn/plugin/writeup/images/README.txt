# 题解图片

已生成：

- 01-checksec.png   checksec 输出
- 02-mmap.png       mmap + read + call rax
- 03-truncated.png  48 字节被截断到 32
- 04-getshell.png   23 字节版本跑通拿到 flag

生成方式：`work/gen_shots.py`，在 WSL 里真实执行命令后渲染成终端风格 PNG。
重新生成：

```bash
cd D:\ctf\work && python gen_shots.py
```
