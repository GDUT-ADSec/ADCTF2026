# DNS 马斯特

你是 DNS 马斯特 (Master) 吗？证明你自己吧！

> 难度: Master

> 出题人: Luminoria

## 题解

题目给了一个 pcap 的流量包，我们首先用 Wireshark 打开，然后先快速看一下协议分布

![](./images/CleanShot_2026-11-03_01.14.54@2x.png)

可以看到有 UDP 和 HTTP，其中 HTTP 里面写了一个 `Portable Network Graphics`，其实就是 png 图片，也就是这里的 HTTP 流量里面有一张 png 图

然后上面的 UDP 全都是 DNS，跟这题「DNS 马斯特」的名字是高度相关的，DNS 肯定是做题的一个点

事已至此，先把 png 拿出来，直接在 Wireshark 的 File -> Export Objects -> HTTP，然后把文件先 dump 出来，发现是一张粥图

![](./images/dnsmaster.png)

一般这种情况看到 png 就直接先看 tweakpng，找找这张图在格式上是否有什么问题。当然了，很不幸，这张图在格式上确实没问题，非常的规整

![](./images/CleanShot_2026-10-29_00.08.46@2x.png)

然后就要考虑是否存在某种隐写，这里是单图，所以可以考虑 LSB 隐写，也确实是这个隐写

用 stegsolve 打开，直接整一手经典的 Plane 0 + LSB，拉到顶能看到经典的 `504B0304`，一个 ZIP 头

![](./images/CleanShot_2026-10-29_00.10.18@2x.png)

有的人可能喜欢用 zsteg，这个也可以

![](./images/CleanShot_2026-10-29_00.11.46@2x.png)

这里已经出来了，`b1,rgb,lsb,xy` 这一层是个 zip 压缩包，直接提取就行

```bash
$ zsteg -E b1,rgb,lsb,xy dnsmaster.png > output.zip
```

![](./images/CleanShot_2026-10-29_00.14.17@2x.png)

打开压缩包，可以看到这里有两个文件，分别为 `checkpoint.docx` 和 `wave.wav`，但是都需要密码

![](./images/CleanShot_2026-10-29_00.14.56@2x.png)

走到这里已经走不动了，得倒回去看看 DNS 部分

在下面能很明显看到查询的域名发生了变化，本来是 `*.challenge.ctf`，突然变成了 `*.dnsmaster.ctf`，并且 `*.dnsmaster.ctf` 域名的查询量比前者要少很多

![](./images/CleanShot_2026-11-03_01.15.32@2x.png)

所以我们拿这个开刀，先把这些域名提取出来，能够发现他们的共性是以数字作为子域名的前缀部分

```bash
$ tshark -Y 'dns && dns.qry.name contains "dnsmaster.ctf" && dns.flags.response == 1' -r dnsmaster.pcap -Tfields -e dns.qry.name
```

得到一堆域名

```
115.dnsmaster.ctf
100.dnsmaster.ctf
171.dnsmaster.ctf
142.dnsmaster.ctf
063.dnsmaster.ctf
055.dnsmaster.ctf
131.dnsmaster.ctf
060.dnsmaster.ctf
165.dnsmaster.ctf
055.dnsmaster.ctf
116.dnsmaster.ctf
063.dnsmaster.ctf
063.dnsmaster.ctf
144.dnsmaster.ctf
055.dnsmaster.ctf
067.dnsmaster.ctf
157.dnsmaster.ctf
055.dnsmaster.ctf
113.dnsmaster.ctf
156.dnsmaster.ctf
157.dnsmaster.ctf
127.dnsmaster.ctf
055.dnsmaster.ctf
144.dnsmaster.ctf
116.dnsmaster.ctf
065.dnsmaster.ctf
123.dnsmaster.ctf
105.dnsmaster.ctf
143.dnsmaster.ctf
```

我们可以尝试把这些数字提取出来，这里我用赛博厨子方便一点，得到

![](./images/CleanShot_2026-10-29_00.25.42@2x.png)

```
115 100 171 142 063 055 131 060 165 055 116 063 063 144 055 067 157 055 113 156 157 127 055 144 116 065 123 105 143
```

三位很规整的格式，且数字明显不超过 7，所以这个地方采用的是八进制

![](./images/CleanShot_2026-10-29_00.26.13@2x.png)

得到了 `M@yb3-Y0u-N33d-7o-KnoW-dN5SEc`，也就是 Maybe you need to know DNSSEC

说明我们看到的一堆 DNS 记录可能需要通过 DNSSEC 来进行区分。当你恶补了一下怎么在 Wireshark 里区分 DNSSEC 后，就知道可以看 dns.flags.authenticated 这个地方，只要是 `1` 就说明有 DNSSEC

![](./images/CleanShot_2026-11-03_01.16.27@2x.png)

所以这里故技重施，把对应的含 DNSSEC 的域名记录拿出来

```bash
$ tshark -Y 'dns && dns.qry.name contains "challenge.ctf" && dns.flags.response == 1 && dns.flags.authenticated == 1' -r dnsmaster.pcap -Tfields -e dns.qry.name
```

得到了一堆的域名，通过同样的方式先去掉部分

![](./images/CleanShot_2026-11-03_01.18.21@2x.png)

比较明显的 base 编码特征了，考虑到 DNS 不区分大小写，可能是 base32，所以试试

发现可解，然后如果你这里没看出来的话，转为 Hex，发现 0x1F 0x8B，说明经过 gzip 处理

![](./images/CleanShot_2026-11-03_01.21.34@2x.png)

所以 gunzip 一下，给保存为文件

![](./images/CleanShot_2026-11-03_01.22.45@2x.png)

file 一下，确认为 Linux 的可执行文件

![](./images/CleanShot_2026-10-29_00.32.34@2x.png)

拖进 IDA 看看，发现是一个简单的异或

![](./images/CleanShot_2026-10-29_00.33.47@2x.png)

看看字符串，发现有一串提示

![](./images/CleanShot_2026-10-29_00.34.29@2x.png)

> Hint: random behaves differently on different platforms. Try Linux with gcc!
> If your result is 0x17871058 when your i=16, then you are correct.

然后我们看看对比用的数组的具体内容，导出得到

![](./images/CleanShot_2026-10-29_00.36.44@2x.png)

> D6 5A 27 70 50 00 20 DB 4B 4A 8D 11 7A 6C 78 C2 2F 3C 7F FD 0E 45 F8 63 04 81 20 5C 6E FB 2F 55 D6 00 18 1B 0D B1 18 D2

顺带追溯一下 seed，为 `0xDEADBEEF`

```assembly
.data:00000000000040F0 seed            dd 0DEADBEEFh           ; DATA XREF: main+24↑r
```

所以我们写一个解密的东西

```c
#include <stdlib.h>
#include <stdio.h>

int ciphertext[] = {
    0xD6, 0x5A, 0x27, 0x70, 0x50, 0x00, 0x20, 0xDB, 
    0x4B, 0x4A, 0x8D, 0x11, 0x7A, 0x6C, 0x78, 0xC2, 
    0x2F, 0x3C, 0x7F, 0xFD, 0x0E, 0x45, 0xF8, 0x63, 
    0x04, 0x81, 0x20, 0x5C, 0x6E, 0xFB, 0x2F, 0x55, 
    0xD6, 0x00, 0x18, 0x1B, 0x0D, 0xB1, 0x18, 0xD2
};

unsigned int SEED = 0xDEADBEEF;

int main()
{
    srand(SEED);
    for (int i = 0; i < 40; i++)
    {
        unsigned int r = rand();
        printf("%c", ciphertext[i] ^ (r & 0xFF));
    }
    puts("");
    return 0;
}
```

此时我们得到了密码为 `7h15-15-7h3-p455w0rd-f0r-7h3-21p-4rch1v3` -> `This is the password for the zip archive`

拿这个密码去解密我们的压缩包，发现成功了

![](./images/CleanShot_2026-10-29_00.43.22@2x.png)

此时得到一个 docx 文件和一个 wav 文件，打开 docx 文件，可以看到第一部分的 flag，为 `flag{dN5-m@st3r-Kn0wS-DnS5ec-`

![](./images/CleanShot_2026-10-29_00.44.56@2x.png)

看看 wav 文件，常规操作就是拖进 Audacity，看看频谱图发现有一串神秘数字 `13378`

![](./images/CleanShot_2026-10-29_00.46.57@2x.png)

然而这个时候我们不知道这串数字是干嘛的，好像走入死胡同了，但是别忘了，docx 本质是个 zip，改一下后缀，解压，然后能在 document.xml 里面发现很多雷霆字符

![](./images/CleanShot_2026-10-29_00.49.12@2x.png)

稍微有点经验就知道零宽字符，直接去提取，得到 `y0u-4r3-7h3-dn5-m4573r-wh!ch-!5-0nly-0n3-573p-70-5ucc355`

![](./images/CleanShot_2026-10-29_00.50.36@2x.png)

这串东西肯定有用，但不是 flag，我们倒回去看流量包，然后能发现，每一次的查询的 A 记录结果都指向了同一个服务器 IP `120.25.223.100`

![](./images/CleanShot_2026-10-29_00.52.12@2x.png)

那有没有可能上面的 `13378` 是端口呢？也就是说 `120.25.223.100` 和 `13378` 是配套的东西，这时候我们使用 nc 试试

```bash
$ nc 120.25.223.100 13378
```

发现连上了，要我们认证身份，直接去平台拿一个身份识别码即可，然后把我们上面提到的那串字符串输进去，得到第二部分 flag 为 `Can_iDENtiFy-Th3m-Throught-Tr@fFIc_anD_5teg4NoGR@PHy-is-interesting-huh0}`

> [!warning]
>
> 这里会根据用户输入的身份识别码去进行 Leet，具体的 flag 会因人而异

![](./images/CleanShot_2026-11-02_01.46.58@2x.png)

所以最终的 flag 为 `flag{dN5-m@st3r-Kn0wS-DnS5ec-Can_iDENtiFy-Th3m-Throught-Tr@fFIc_anD_5teg4NoGR@PHy-is-interesting-huh0}`
