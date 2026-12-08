# Click the Circles Again

又一次，Click the circles

据说在 Osu! 中，可以通过反馈音效来判断是否打准了哦

> 前文请参见：https://github.com/GDUTMeow-Challenges/Challenge-Click-the-Circles
>
> 上一次的题目跟本题无任何联系，得到 flag 后请手动加上 flag 头，flag 内容为全小写
>
> 本题为脑洞题，做不出来可以先放着，或者用锤子锤一下出题人，建议使用 Osu! 的编辑器打开来看，可能会好做一点
>
> 出题组不具有此谱面的版权，仅在内部比赛使用此谱面，不用于任何商业行为。请不要打扰谱师，也请在二次分发之前取得相应许可

> 出题人: Luminoria

## Writeup

没错，又一次出了 Osu! 的题，Osu! 真的很好玩，快去试试吧！

首先我们拿到的文件是一个 `Click the Circles Again.osz` 文件，这个文件是一个 Osu! 的谱面包文件，同时也是一个压缩包，我们先复制一份，然后解压出来

![](./images/Snapzy_2026-11-18_14-07-31_874.png)

一般来说，谱面的构成是

- 至少一个音频文件
- 至少一张背景图
- 至少一个难度的谱面，这个谱面的后缀名为 `.osu`

题目给的谱面包解压以后得到的谱面只有一个难度，叫做 `ADCTF2026`，可以认为我们真正需要去解题的目标是这个 `.osu` 文件，不过你也可以去看其他的文件，确实没有什么收获就是了

`.osu` 文件本身是一类文本文件，如果你去搜一下对应的文档，应该很容易就能找到这一篇

- https://osu.ppy.sh/wiki/zh/Client/File_formats/osu_%28file_format%29

然后你就很容易在 `[metadata]` 部分看到如下的内容

```yaml
[Metadata]
Title: Ni Yao Tiao Wu Ma
TitleUnicode: 你要跳舞吗
Artist: Xin Ku Zi
ArtistUnicode: 新裤子
Creator: Luminoria (WE DO NOT OWN THE COPYRIGHT OF THIS MAP)
Version: ADCTF2026
Source: There's a classic crypto way that uses only 0/1/2/4/8. But how could I perform 0 and 1? I think I may use <empty> as 1 and 6 as zero since I can combine two of the numbers into 6. The others follows the guidance of the composer.
Tags: This is the map edited for ADCTF2026. We do not own the copyright of this map. So do not use it in commercial area.
```

当然你要是有 Osu! 的话直接打开也能看到

![](./images/Snapzy_2026-11-18_14-13-18_115.png)

这里出题人在 `Source` 里面留下了信息

> There's a classic crypto way that uses only 0/1/2/4/8. But how could I perform 0 and 1? I think I may use <empty> as 1 and 6 as zero since I can combine two of the numbers into 6. The others follows the guidance of the composer.

这里所说的 01248 密码指的是[云影密码](https://ctf-wiki.org/crypto/classical/others/#01248)，通过 1 2 4 8 的加和来表示在字母表中对应位置的字母，使用 0 来分隔不同的部分。下面给对这个部署的选手举个例子

字母表中的 A 是第一位，所以换成云影密码为 `1`，D 为第四位，换过来是 `4`，那对于 `ADCTF` 这个序列，我们换成云影密码为 `1040120488024`。当然了也存在很多变种，例如把大数放在前面，那还是按照我们这个例子，结果就变成了 `1040210884042`

![](./images/Snapzy_2026-11-18_14-18-36_341.png)

还是有点区别的。所以这里我们记下来这题需要用到云影密码。对于这里，还有额外的说明

- 对于什么都没有的情况下，记作 `1`
- 使用 6 作为分隔符

现在的问题就在于我们怎么找到对应的密码所在的位置。在这个谱面里有着大量的雷霆小人

![](./images/Snapzy_2026-11-18_14-20-35_726.png)

并且如果你足够细心的话，你能发现这些小人的打击音效设定跟其他的 note 都不太一样；就算你没发现，题目给出的信息 `可以通过反馈音效来判断是否打准了哦` 也足以引导你往这个方向去思考

> [!tip]
> 
> 在此处我们不讨论找到了原谱面的解法，找到原谱面做对比也是一种解法，毕竟出题人没有自己画一个谱面，说不定下次就有了

![](./images/Snapzy_2026-11-18_14-23-19_698.png)

我们已知 Osu! 的谱面是一种文本形式，那么在其中就肯定有一种方式来记录对应的 note 打击音效。同样是在上面给过的那个 Osu! 官方的 wiki 的同页面中，下方就有「时间点」这一个章节。对于每一个 timing 的语法有

> 时间语法：时间,拍长,节拍,音效组,音效参数,音量,是否为非继承时间点（红线）,效果

我们随便找一个 timing 看看

```
128,205,2848,5,0,2:0:0:0:
```

像这里，我们就可以得到

- 时间: 128
- 拍长: 205
- 节拍: 2848
- 音效组: 5
- 音效参数: 0

后面的无关紧要，大概浏览一下，可以发现音效参数这里基本都是 0，但是在小人长条里面出现了其他的值。例如第一个小人里是这样的

```
484,314,42848,6,8,B|495:234|495:234|431:172|431:172...
```

这里出现了音效参数是 8。倒回去文档，在音效一节有

![](./images/Snapzy_2026-11-18_14-35-59_642.png)

题目里面建议用 Osu! 打开其实就是希望选手不用从谱面的文本模式中提取，而是直接拉谱面编辑器去看

所以在上方我们的第一个小人是选择了 `Clap` 音效，这里的值是 8，是对得上的。往后是 `8` 和 `4`，说明这里的云影密码还在数字顺序上做了魔改，把大数字放在前面了

![](./images/Snapzy_2026-11-18_14-36-47_245.png)

由此，我们已经得到了本题的正确解题方式，去分析小人里面的音效选择，把他们通过魔改后的云影密码转换出来字母得到 flag

通过拖谱面，最终我们得到的数字序列为

```
8842164162168468162168216884686416841616421616816842666666
```

当然你也可以跟我一样写个脚本

```python
with open(
    "Xin Ku Zi - Ni Yao Tiao Wu Ma (Luminoria (WE DO NOT OWN THE COPYRIGHT OF THIS MAP)) [ADCTF2026].osu",
    "r",
) as f:
    lines = f.readlines()

hit_objects = []

for i, line in enumerate(lines):
    if "[HitObjects]" in line:
        hit_objects = lines[i + 1 :]
        break

targets = []

for object in hit_objects:
    if len(object) < 100:
        continue
    parts = object.split(",")
    if len(parts) <= 6:
        continue
    if not parts[5].startswith("B"):
        continue
    targets.append(parts[4])

print("".join(targets).replace("00", "0"))
```

但是写脚本的坑有点大，首先是 0 不可能连续出现，连续出现时一定是有数据污染了，不过可以直接在脚本中做代换（因为连续出现时，按照代换规则就是 2 个 `1`，应当使用一个 `2` 代替 2 个 `1`。这里的污染数据应该是类似于 `1:33.048` 的那个过山车或者 `2:24.448` 的 `你要` 两个字），其次是 `0` 应该被代换为 `1`，还有就是 0 不可能出现在 `6` 的后面的同时出现在大数的前面。像我这里提取出来的话结果应该为

```
884206406206084680620682068846864068406064206068068426666666606666666666666666666666660
                 ↑
```

这里指向的这个 `0` 就是有问题的 `0`，应该删掉，得到

```
88420640620608468620682068846864068406064206068068426666666606666666666666666666666660
```

忽略掉后面的一堆 6，把 `0` 换成 `1`，然后直接去做解密

最终得到内容为 `weclickthemagain`，则得到 flag 为 `flag{weclickthemagain}`
