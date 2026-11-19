# Refresh Shortcut

据说在电脑上有一个快捷键，按下就可以刷新页面

那我对图片进行刷新，会发生什么呢？

> 出题人: Luminoria

## Writeup

这题其实说的还挺明显的，快捷键可以刷新页面指的就是 <kbd>F5</kbd>，这里是指用了 F5 隐写，你随便搜一下就能搜到这个 repo

> https://github.com/matthewgao/F5-steganography

那么 F5 隐写需要密码，密码是什么呢？如果你是 Windows 用户，那你其实可以很容易发现就藏在图片的详细信息的备注里面

![](./images/Snapzy_2026-11-18_18-49-13_397.png)

如果不是 Windows 用户，`exiftool` 一下也能看到

![](./images/Snapzy_2026-11-18_18-52-37_004.png)

但是拿着这个字符串直接去解密是不行的，虽然不会报错，但是出不来结果

![](./images/Snapzy_2026-11-18_18-54-13_920.png)

这串字符串 `Kmyzob9Qvom` 其实是经过了 base58 编码的，需要解一下，这里不知道是 base58 编码的话丢进赛博厨子一下也出来了，或者问问 AI 也能够得到

解出来是 `p@ssW0Rd`，然后解密一下

```bash
java Extract Luluka.jpg -p p@ssW0Rd
```

得到的 output.txt 里面就有我们的 flag 内容，经过了 2 次 base64 编码，解码后得到 `flag{Lu1uk@-Wa-70teMo-K@wai!}`

![](./images/Snapzy_2026-11-18_18-57-07_060.png)