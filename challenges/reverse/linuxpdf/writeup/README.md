# Linuxpdf 题解

考察了基础的阅读与定位关键源代码的能力，以及 Linux下的简单反调试，信号机制，以及基础 BFS 搜索算法

使用对应浏览器打开 Linuxpdf 得到如下场景

![broken](./images/page1.png)

可以发现最底下提供了对应的源代码地址

<https://github.com/ading2210/linuxpdf>

我们的目的显然是找到被 pdf 藏起来的文件

找到构建 Linuxpdf 的 build.sh 并简短审阅源代码

![broken](./images/page0.png)

发现关键 embed_files.py file_template.js

而且也可以看见把四个 JS 模块按顺序拼接成一个完整的文件，再将拼接好的 JavaScript 代码注入到一个 PDF 文件中，生成最终的 linux.pdf

先看关键脚本

embed_files 翻译过来是嵌入文件

![broken](./images/page2.png)

从这里我们可以看见一个文件是经过了 zlib 再过标准 base64 塞给 __files_data__

我们再去看 file_template.js

![broken](./images/page3.png)

构建后会形成如下例样：

```js
var embedded_files = {"vm_64.cfg":"eNq...","pdf/index.html":"eNq...",...};
for (let filename in embedded_files) {
  ...
}
```

写出dump的脚本进行扫描

![broken](./images/page4.png)

那么又有一个问题了，输出这么多文件，难道都是有用的吗？

当然不是了，我们可以根据文件由大到小，使用如下方式查看是否有实际内容

![broken](./images/page5.png)

Binary file 的显然是没有东西的，且加载后也可以先 shift + f12 查找可疑字符串

最后我们可以定位到 00000...0b

## 解法1 动调

![broken](./images/page6.png)

Ctrl + X 追一下字符串可追到 sub_1095C

![broken](./images/page7.png)

开动调，题目要求输入一个 1-100 的随机数 随后便触发了 SIGFPE signal，然后崩溃了

观察 sub_1078A 发现这个即反调试点，我们把

```text
.text:0000000000010822    c.li a0, 1
改为
.text:0000000000010822    c.li a0, 0
```

即可绕过反调试

观察走到正确逻辑的前提函数 sub_106B2

![broken](./images/page8.png)

审计该函数发现这是一个走迷宫的小游戏，且迷宫位于 byte_83000

但是直接 dump 出迷宫并写 BFS 搜索无法找到解

![broken](./images/page9.png)

可以看到这里对 byte_83000 做了一次处理，但是我们既然过了反调试，没必要逆向该算法，直接下断点直接 dump 出迷宫并写 BFS 搜索即可

解出正确路径后提示我们 "欸？居然真的能答对呢，那么你一路上都看到了什么呢？"

那我们微调 BFS 打印结果路径，去掉多余的 "_" 即可得到最终答案

## 解法2 静态解

其实只是对上述的加密算法进行处理罢了，主要思想殊途同归，注意到这是一个暴露的 Linear Congruential Generator，线性同余生成器

![broken](./images/page10.png)

```py
import struct

seed = 0x12345678

start = 0x83000
end   = 0x839C4

with open("challenge", "rb") as f:
    f.seek(start - 0x10000)
    data = bytearray(f.read(end - start))

for i in range(len(data)):
    seed = (1103515245 * seed + 12345) & 0xFFFFFFFF
    data[i] ^= (seed >> 16) & 0xFF

print(data.decode(errors="replace"))
```

写脚本对应 dump 出迷宫即可，后续同上

最终得到 flag{gold_lies_between_pages}
