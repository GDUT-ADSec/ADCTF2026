0.阅读题目描述，注意到题目描述中说“请利用漏洞在目标站点上执行任意 JavaScript，并按要求将存在漏洞的url发送到验题容器（成功弹出内容为 `ADCTF2026` 的弹窗即视为利用成功）。”，这很明显是xss漏洞。

1.打开题目容器，发现来到/login路由，只有光秃秃一个登录框。经过简单测试可以发现输入的用户名和密码都不会在响应中回显，所以登录框这个功能点不存在xss。（其实我个人认为：登录框中的post型xss在不能转换成get请求或与csrf攻击结合的情况下，都属于无意义的self-xss，因此我是不屑于在这种地方设置考点的）。

![](images/1795009892970.png)

2.这里我们似乎受阻了，那不如再仔细阅读一下题目的描述呢：

> 你接到一次渗透测试任务：目标是一个为企业内部多个应用提供单点登录（SSO）服务的站点。

> 请利用漏洞在目标站点上执行任意 JavaScript，并按要求将存在漏洞的url发送到验题容器（成功弹出内容为 `ADCTF2026` 的弹窗即视为利用成功）。

> 本次测试只需证明漏洞存在，无需进一步窃取数据。

所以这明显是在提示我们，存在一个/sso端点。（什么？你扫目录扫出来了/sso？那还说啥，给你了兄弟。）

3.访问/sso，发现被重定向到了/oauth2/authorize?scope=base&response_type=code&redirect_uri=http%3A%2F%2F134.175.144.66%3A32071%2Fsso&app_id=dosharesc 并且此时重新渲染了登录页面。
![](images/1795010669404.png)

4.这里发现url中出现了四个参数，我们可以依次修改参数的值，不出意外的话……都没有在响应中回显。

![](images/1795010862146.png)

5.这里需要一点脑洞（选手不要骂，因为这是真实漏洞改的，那个洞就是这样的）

（不要凶可爱的华南虎王嘛~）

路线一（常规做法）：我们不难注意到，可以将/oauth2/authorize?scope=base&response_type=code&redirect_uri=http%3A%2F%2F134.175.144.66%3A32071%2Fsso&app_id=dosharesc后面的四个参数拼接到/sso后面，变成/sso?scope=base&response_type=code&redirect_uri=http%3A%2F%2F134.175.144.66%3A32071%2Fsso&app_id=dosharesc

路线二（我的做法）：我们猜测/sso端点存在隐藏参数，用著名的arjun工具（[github.com/s0md3v/Arjun](https://github.com/s0md3v/Arjun)）进行fuzz

```
arjun -u "http://134.175.144.66:32071/sso" -m get --disable-redirects -w Allparam.txt
```

![](images/1795012165624.png)

本场景中，由于直接访问/sso会发生重定向，但是我们就是要测试/sso端点的参数，所以需要加--disable-redirects禁用重定向。

用arjun默认字典扫描结果不全，推荐fuzzdict（[github.com/cpkkcb/fuzzDicts](https://github.com/cpkkcb/fuzzDicts)）字典中的allparam.txt

6.反正两种做法都是殊途同归，发现app_id参数修改为非默认值时会回显：

![](images/1795013050535.png)

7.那就尝试xss攻击了：

经典payload： <img src=1 onerror=alert(1)>

![](images/1795013194966.png)

不出意外是被ban了。

对于这种基于简单正则匹配，并且不会封ip的简单waf，我们可以研究下它到底禁了什么东西，再看怎么绕过。

8.![](images/1795013349600.png)

img标签没禁

![](images/1795013393791.png)

空格也没禁

这里靶场挂了，重开了靶机。

加上onerror（先不用alert，免得一次性引入过多变量）

![](images/1795013554016.png)

又被禁了，并且换ontoggle等事件也一样被禁，难道真的是on被禁了？

试一下单走一个on

![](images/1795013727016.png)

可以发现on没被禁，所以waf其实是禁了on和其它东西的某些组合，进一步测试发现是禁on和img同时出现。

那就换svg标签：

![](images/1795014008622.png)

svg onload正常回显

![](images/1795014065070.png)

看来alert被禁了，而且其实prompt confirm都中招了，进一步测试发现圆括号也在黑名单里。

9.那就想办法用拼接语法打散alert关键字：

```
<svg onload="window['al'+'ert']`ADCTF2026`">
```

原理：alert是全局对象window的一个方法，即window.alert。又因为对象取属性既可以用点也可以用中括号，那么自然可以写作window['alert']。用加号拼接字符串语法即可改写成window['al'+'ert']，再用反引号语法绕过圆括号过滤即可。

10.![](images/1795014975466.png)

注意payload里的+号会被视为空格的一种url编码，所以要把+号url编码为%2B防止被识别错：

![](images/1795015058627.png)

11.把url复制了提交到验题容器即可：

![](images/1795015114988.png)

得到flag。
