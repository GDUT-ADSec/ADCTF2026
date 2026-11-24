# Automatic Cafe

「[奥博洛斯](https://moegirl.uk/index.php?title=%E5%A5%A5%E5%8D%9A%E6%B4%9B%E6%96%AF&variant=zh-cn)」来到了你在点心船上从欢愉星神阿哈手里接过来的咖啡店，你能够喂饱奥博洛斯吗？

> 难度: Normal

> 出题人: Luminoria

## Writeup

很简单的一个 nc 脚本题，首先尝试连接一下服务器，看看有啥

```bash
>>===================================================================================<<
||                                                                                   ||
||                                                                                   ||
||      _         _                        _   _                ____       __        ||
||     / \  _   _| |_ ___  _ __ ___   __ _| |_(_) ___  _ __    / ___|__ _ / _| ___   ||
||    / _ \| | | | __/ _ \| '_ ` _ \ / _` | __| |/ _ \| '_ \  | |   / _` | |_ / _ \  ||
||   / ___ \ |_| | || (_) | | | | | | (_| | |_| | (_) | | | | | |__| (_| |  _|  __/  ||
||  /_/   \_\__,_|\__\___/|_| |_| |_|\__,_|\__|_|\___/|_| |_|  \____\__,_|_|  \___|  ||
||                                                                                   ||
||                                                                                   ||
>>===================================================================================<<


[+] 欢迎来到 Automation Cafe，首先，让我们看看我们的菜单有些什么
+-----------+--------+-----------------------+-------------------------+
| 名称      | 加料   | 冰量                  | 甜度                    |
+-----------+--------+-----------------------+-------------------------+
| 美式      | -      | 全冰/正常冰/少冰/去冰 | 甜/半甜/少甜/不额外加糖 |
| 拿铁      | 牛奶   | 正常冰/少冰/去冰      | 甜/半甜/少甜/不额外加糖 |
| 山楂美式  | 山楂汁 | 正常冰/少冰/去冰      | 甜/半甜/少甜/不额外加糖 |
| 橙 C 美式 | 橙汁   | 正常冰/少冰/去冰      | 甜/半甜/少甜/不额外加糖 |
| 苹果美式  | 苹果汁 | 正常冰/少冰/去冰      | 甜/半甜/少甜/不额外加糖 |
| 雪顶咖啡  | 冰淇淋 | 正常冰/少冰/去冰      | 甜/半甜/少甜/不额外加糖 |
+-----------+--------+-----------------------+-------------------------+

[*] 作为一名服务生，你可以使用以下操作来完成饮品的制作
+------+----------+----------------+
| 序号 | 操作     | 说明           |
+------+----------+----------------+
| 1    | 加咖啡   | 加入一份咖啡   |
| 2    | 加冰     | 加入一份冰块   |
| 3    | 加糖     | 加入一份糖浆   |
| 4    | 加奶     | 加入一份牛奶   |
| 5    | 加山楂汁 | 加入一份山楂汁 |
| 6    | 加橙汁   | 加入一份橙汁   |
| 7    | 加苹果汁 | 加入一份苹果汁 |
| 8    | 加冰淇淋 | 加入冰淇淋雪顶 |
| 9    | 加水     | 加入一份饮用水 |
| 0    | 摇晃     | 摇匀           |
+------+----------+----------------+
[!] 温馨提示：全冰美式不加水，其他冰量要加水补齐哦，冰和水的添加数量之和应该为 3。关于冰量和甜度，有如下的对应关系
[*] [冰量] 全冰/冰/少冰/去冰 = 加冰 3/2/1/0 次
[*] [甜度] 甜/半甜/少甜/不额外加糖 = 加糖 3/2/1/0 次
[!] 别忘了在制作完成之后，按照客人的要求做出合适的操作哦 Kira~☆

[*] 第一杯让我来给你演示一下吧：我要山楂美式，少冰，少甜，需要摇匀
[*] 看清楚我的操作：1 5 2 9 9 3 0，然后就完成啦！先加什么没有任何区别哦，但是摇匀一定要在最后摇才可以

[*] 现在「奥博洛斯」已经在门口等待点单了，每一单你只有 2 秒的时间完成制作，祝你好运！
我要一杯拿铁，少冰，少甜，需要摇匀
Operations: 
[!] 超时了，奥博洛斯等不及了把你吃掉了 T_T
```

可以看到我们可以做很多事情啊，但是要根据对方的要求做。这里先简单 fuzz 一下要求会长这么样，我这里随便 fuzz 了 10 次

- 我要一杯雪顶咖啡，少冰，半甜，需要摇匀
- 我要一杯橙 C 美式，少冰，甜，需要摇匀
- 我要一杯苹果美式，不额外加冰，半甜
- 我要一杯苹果美式，少冰，不额外加糖，需要摇匀
- 我要一杯山楂美式，少冰，不额外加糖
- 我要一杯美式，全冰，少甜
- 我要一杯橙 C 美式，少冰，甜
- 我要一杯美式，不额外加冰，半甜
- 我要一杯橙 C 美式，不额外加冰，少甜，需要摇匀
- 我要一杯雪顶咖啡，正常冰，甜

> 嘶不是，怎么 roll 不出来拿铁，这对吗

总之我们能看到句式比较固定，都是 `我要一杯` + `<饮品>` + `，` + `<冰量>` + `，` + `<甜度>` [+ `摇匀`]

所以针对这个，我们解析也可以写的比较简单

解析的问题解决了，接下来就是操作问题了，这里特意说了全冰美式不加水，然后其他的冰 + 水的份数之和为 3，剩下就是很常规的东西了

先简单弄一个能够弄出题目的东西

```python
from pwn import *

io = remote("127.0.0.1", 1337)

context.log_level = "debug"

io.recvuntil("祝你好运！".encode())  # 丢掉前面的各种提示性输出
requirement = io.recvuntil(b"Operations:").decode().strip()
print(requirement)
io.interactive()
```

![](./images/Snapzy_2026-11-25_00-05-33_543.png)

发现能够正常解析，不错的开始，然后就是根据我们的题目给出对应的操作，简单拆一下题目，得到我们要的东西

```python
from pwn import *

io = remote("127.0.0.1", 1337)

# context.log_level = "debug"

def solve(requirement: str):
    data = requirement.split("\n")[0].replace("我要一杯", "").split("，")
    print(data)

io.recvuntil("祝你好运！".encode())  # 丢掉前面的各种提示性输出
requirement = io.recvuntil(b"Operations:").decode().strip()
print(requirement)
solve(requirement)
io.interactive()
```

然后成功把题目拆成了几个关键词部分

![](./images/Snapzy_2026-11-25_00-09-06_933.png)

然后根据我们拆的部分来做出对应的操作，可以得到我们的解题用的一个函数，来直接算出我们的操作

```python
def solve(requirement: str):
    ops = []
    data = requirement.split("\n")[0].replace("我要一杯", "").split("，")
    drink = data[0]
    ice = data[1]
    suger = data[2]
    shake = len(data) > 3
    
    match drink:
        case "拿铁":
            ops.append("4")
        case "山楂美式":
            ops.append("5")
        case "橙 C 美式":
            ops.append("6")
        case "苹果美式":
            ops.append("7")
        case "雪顶咖啡":
            ops.append("8")
    ops.append("1")
    
    match ice:
        case "全冰":
            for _ in range(3):
                ops.append("2")
        case "正常冰":
            for _ in range(2):
                ops.append("2")
            ops.append("9")
        case "少冰":
            ops.append("2")
            for _ in range(2):
                ops.append("9")
        case "不额外加冰":
            for _ in range(3):
                ops.append("9")
            
    match suger:
        case "甜":
            for _ in range(3):
                ops.append("3")
        case "半甜":
            for _ in range(2):
                ops.append("3")
        case "少甜":
            ops.append("3")
        case "不额外加糖":
            pass
    
    if shake:
        ops.append("0")
    
    return " ".join(ops)
```

跑过一次发现，居然不只有一杯（那当然了，不然怎么叫贪饕）

![](./images/Snapzy_2026-11-25_00-16-40_939.png)

那就拉个循环

```python
from pwn import *

io = remote("127.0.0.1", 1337)

# context.log_level = "debug"

def solve(requirement: str):
    ops = []
    data = requirement.split("\n")[0].replace("我要一杯", "").split("，")
    drink = data[0]
    ice = data[1]
    suger = data[2]
    shake = len(data) > 3
    
    match drink:
        case "拿铁":
            ops.append("4")
        case "山楂美式":
            ops.append("5")
        case "橙 C 美式":
            ops.append("6")
        case "苹果美式":
            ops.append("7")
        case "雪顶咖啡":
            ops.append("8")
    ops.append("1")
    
    match ice:
        case "全冰":
            for _ in range(3):
                ops.append("2")
        case "正常冰":
            for _ in range(2):
                ops.append("2")
            ops.append("9")
        case "少冰":
            ops.append("2")
            for _ in range(2):
                ops.append("9")
        case "不额外加冰":
            for _ in range(3):
                ops.append("9")
            
    match suger:
        case "甜":
            for _ in range(3):
                ops.append("3")
        case "半甜":
            for _ in range(2):
                ops.append("3")
        case "少甜":
            ops.append("3")
        case "不额外加糖":
            pass
    
    if shake:
        ops.append("0")
    
    return " ".join(ops)

io.recvuntil("祝你好运！".encode())  # 丢掉前面的各种提示性输出
requirement = io.recvuntil(b"Operations: ").decode().strip()
ops = solve(requirement)
print(f"{requirement} => {ops}")
io.sendline(ops.encode())
try:
    while io.recvuntil("效果拔群！\n".encode()):
        requirement = io.recvuntil(b"Operations: ", timeout=2).decode().strip()
        ops = solve(requirement)
        print(f"{requirement} => {ops}")
        io.sendline(ops.encode())
except Exception as e:
    data = io.recvall()
    print(data.decode())
    io.interactive()

```

这里注意不要开 context.log_level，输出也是要吃性能的，很容易就超过 2s 了，所以你可以看到我上面给出的最终版是给它注释掉了的

最终跑完得到 flag

![](./images/Snapzy_2026-11-25_00-41-47_002.png)

## 杂谈

其实本来没打算出这个题的，但是我们的 [::-1] 大人出的 nc 题多少有点粘算法了，想着再整一个出来玩，不是正巧崩铁 4.7 就是一个沙威玛活动，所以就以这个背景和玩法除了这道题，希望能够给你带来些许欢愉
