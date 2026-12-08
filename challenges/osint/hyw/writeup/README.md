# 盒一位丶暗恋の物语 官方题解

> 难度: Hard
> 出题人: xihale

## 题面

目标是找到「他」的私人邮箱。题面直接给了两个入口：知乎 [`jue-shi-zhu-men`](https://www.zhihu.com/people/jue-shi-zhu-men/answers) 和 Bilibili `480317855`。题目提示线索就在这两个账号以及 X 和 Github 上面。那么邮箱可能在 profile 也可能在 Github 的 commits 信息等内容里面（比较深）。

## 搜集信息

![B站空间](./images/bilibili-space.webp)

![知乎](./images/zhihu-space.webp)

获取到：
昵称「御坂-夏浔」/「御坂夏浔」，生日 `06-15`、学校「韩山师范学院」。还有两个头像。

知乎信息比较零碎，头像也不一样，但是昵称是一样的，那么先从昵称入手。

## 昵称

可以搜到两个账号：
`@Misaka19437` 和 `@Xiaxun647252`

profile 和推文内容都没有线索，甚至不能确定是同一个人。

![X 账号](./images/x-profile.webp)

现在唯一的新的线索就是 `19437` 和 `647252`，查一下，前面的不知道是什么东西，但是，**注意到**后面的是 MISAKA（手机键盘 T9 编码：M=6、I=4、S=7、A=2、K=5、A=2 → 647252）

## GitHub

现在可以明确的是「炮姐」是很重要的线索，有关的信息主要是头像、昵称和 `647252`。

分别用两张图片搜图，B站那张可以搜出 `Moeweb647252 - GitHub`。
而昵称可以搜出来滚木。不过这个数字也可以找到这个 Github 账号，说明这很可能是线索。

![Yandex 反搜结果](./images/yandex-cbir.webp)

Google 也可以搜出来。

![头像比对](./images/avatar-compare.webp)

### 确认

`github.com/Moeweb647252`：坐标 `Chaozhou City, Guangdong Province, China`——韩山师范学院就在潮州，互相印证。

![GitHub](./images/github-profile.webp)

## commit 元数据挖邮箱

随便找个仓库抓一下邮箱就行

```bash
$ curl -s https://api.github.com/repos/Moeweb647252/tgbot/commits \
  | jq -r '.[].commit.author | "\(.name) <\(.email)>"' | sort -u
```

```plain
Misaka <misaka@nekoit.org>
Moeweb647252 <102890864+Moeweb647252@users.noreply.github.com>
```

## Flag

```plain
flag{misaka@nekoit.org}
```

## 路线总览

```mermaid
flowchart TD
    A1["知乎 jue-shi-zhu-men"] --> B["昵称 御坂-夏浔 / 御坂夏浔<br/>生日 06-15 · 韩山师范学院 · 两张头像"]
    A2["Bilibili 480317855"] --> B
    B --> C["X 账号<br/>@Misaka19437 · @Xiaxun647252"]
    B --> D["头像图片反搜<br/>Yandex / Google"]
    C --> E["数字线索<br/>647252 = MISAKA"]
    D --> F["GitHub Moeweb647252"]
    E --> F
    F --> G["坐标 Chaozhou City, Guangdong<br/>潮州韩山师范学院"]
    G --> H["commits API<br/>作者 name / email"]
    H --> I["私人邮箱 misaka@nekoit.org"]
    I --> J["flag{misaka@nekoit.org}"]
```
