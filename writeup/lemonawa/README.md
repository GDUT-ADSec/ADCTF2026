# OSINT

## 盒一位丶暗恋の物语

### 题目

呐，喜欢一个人的心情，大概就像夏末午后被悄悄摇晃过的碳酸汽水吧。明明告白的信笺已经折好了边角，可指尖悬在键盘上，才发觉自己连投递心意的地址都未曾知晓。迄今为止，我只偷偷拾到了他散落在数字世界里的几枚碎片——[知乎上的只言片语](https://www.zhihu.com/people/jue-shi-zhu-men/answers)、[Bilibili 里流转的画面](https://space.bilibili.com/480317855)，还有隐匿在 Twitter 与 GitHub 深处的微小足迹……拜托了，谁能帮笨拙的我穿行过这片信息的迷雾，寻到那个能将心意妥帖寄达的私人邮箱呢？唔……气泡快要溢出来了，找到的话，请一定要悄悄封进 `flag{}` 的信封里交给我呀！

> 难度: Hard

> 出题人: xihale

### 做法

Twitter？Twitter已经没有了，我们不看这个，翻墙头是不对的好孩子不要学

题目中出现了两个超链接，分别指向知乎和Bilibili

我们点开知乎的界面

![](./images/zhihu-profile.png)

我们的xihale有125篇回答，1篇文章

而找到一个人最快的方式，就是看他有没有什么独特的玩意

我们点开他的[文章](https://zhuanlan.zhihu.com/p/1904222865173254853)

![](./images/zhihu-article.png)

然后胡乱地复制一些东西到搜索框中

![](./images/search-result.png)

这里推荐的第一篇就是[掘金的文章](https://juejin.cn/post/7502048644255891495)，我们点开他

![](./images/juejin-article.png)

嗯，姐姐大人的头像！应该找对地方了

如果我们不知道姐姐大人的话，看到知乎文章的发布时间

![](./images/zhihu-date.png)

和掘金文章时间一模一样！应该是找对地方了。

我们点开掘金的[首页](https://juejin.cn/user/2813023770909947)

![](./images/juejin-profile.png)

注意到这里有一个GitHub小图标，我们[点开他](https://github.com/Moeweb647252)

![](./images/github-profile.png)

遗憾的是，我们的姐姐大人并没有在首页展示自己的邮箱

但是，Git的commit要求要设置一个邮箱地址

我们随意点开一个commit，在后面加上`.patch`，就可以呈现git commit时所用的邮箱

例如[这个](https://github.com/Moeweb647252/nekoland/commit/a1d03c9b154c194f9aee25af3cdcd36da833475a.patch)

```
From a1d03c9b154c194f9aee25af3cdcd36da833475a Mon Sep 17 00:00:00 2001
From: Kaiqi Zhu <misaka@nekoit.org>
Date: Thu, 2 Apr 2026 14:43:09 +0800
Subject: [PATCH] docs: add DeepWiki badge to README

---
 README.md | 2 ++
 1 file changed, 2 insertions(+)

diff --git a/README.md b/README.md
index 354f3f9..61fc564 100644
--- a/README.md
+++ b/README.md
@@ -1,5 +1,7 @@
 # nekoland
 
+[![Ask DeepWiki](https://deepwiki.com/badge.svg)](https://deepwiki.com/Moeweb647252/nekoland)
+
 `nekoland` is a multi-crate Bevy ECS and Smithay based Wayland compositor workspace.
 
 The repository is no longer just a compile-time scaffold. It contains a working compositor
```

第二行的`misaka@nekoit.org`很可能就是我们要找的邮箱！我们按照题意，将`flag{misaka@nekoit.org}`提交到系统

```
$ flag{misaka@nekoit.org}
[*] 正在提交: flag{misaka@nekoit.org}
已提交，正在等待评测...
[+] 正确: Correct!
```

### flag

`flag{misaka@nekoit.org}`

![](./images/accepted.png)