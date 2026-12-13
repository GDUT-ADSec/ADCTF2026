# 构建说明

```bash
sudo apt install -y gcc-riscv64-linux-gnu qemu-user-static curl git python3-pip
pip3 install pdfrw
git clone https://github.com/ading2210/linuxpdf
cd linuxpdf
```

把本目录的 `challenge.c`、`build.py` 放进仓库：

```bash
mkdir -p challenge
cp <本目录>/challenge.c challenge/
cp <本目录>/build.py .
```

```bash
python3 build.py
```

产物为 `out/linux.pdf`
