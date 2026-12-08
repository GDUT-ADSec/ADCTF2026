# DNS 马斯特

你是 DNS 马斯特 (Master) 吗？证明你自己吧！

> 难度: Master

> 出题人: Luminoria

## 构建说明

本题的解题链路相对来说比较复杂，需要的文件也比较多。这里分为原始载体和产物两种

原始载体需要提供一个用于隐写的 image.png 图片和一个用于转换为 wav 写入频谱的 audio.mp3 文件，这两个文件分别在 `source/png-processor` 和 `source/wav-processor` 目录下

中间产物包括以下内容

1. 用于校验 zip 密码的 executable 二进制文件
    - 通过源码 `source/executable/executable.c` 在 Linux x86_64 下使用同目录的 `build.sh` 编译生成
    - 对于本题目提供的附件来说，环境信息为 Debian GNU/Linux 13.6 (trixie)，gcc 为 gcc (Debian 14.2.0-19) 14.2.0
    - 编译后的文件名称应该重命名为 `dnsmaster`
2. 用于隐写公共容器密码的 word 文件
    - 内容与 `source/content/checkpoint.docx` 一致，但是在此文件的 `document.xml` 中，使用 `w:remark` 标签添加了经过零宽引写的载体字符串，同目录下的 `document.xml` 文件是已经嵌入过的
3. 用于隐写公共容器端口的 wav 文件
    - 由上面提供的原始载体 `audio.mp3` 通过 ffmpeg 转换为 wav，并截断时间为 6 秒后生成，这个可以用 `source/wav-processor/build.sh` 生成
4. 经过密码保护的 zip 文件
    - 需要先把 2 和 3 的文件丢到 `source/content` 目录中，然后用 `build.sh` 生成，产生 `dnsmaster.zip` 文件
5. 经过 LSB 隐写的 png 图
    - 需要将上面生成的 `dnsmaster.zip` 放到 `source/png-processor` 目录中，然后跑 `uv run main.py embed` 生成，产生 `output.png` 文件

将上述步骤都完成后，把 `output.png` 和 `dnsmaster` 都放到 `source/builder` 目录下，运行 `uv run src/dns_master_builder`，生成最终的 `dnsmaster.pcap` 文件

因为构建存在随机性，所以构建产生的 `dnsmaster.pcap` 文件不完全相同
