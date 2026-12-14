观察代码可知, $e=65536=2^{16}$, 且 $p\equiv q\equiv3\pmod4$. 令 $a=\mathtt{num1},b=\mathtt{num2}$, 根据二项式展开  
$$b=(p-q)^e\equiv p^e+q^e\pmod n$$  
其中交叉项均含有 $pq=n$, 因此  
$$a+b\equiv2p^e\pmod n,\qquad a-b\equiv-2q^e\pmod n$$  
于是可以直接通过 $p=\gcd(a+b,n),\ q=n/p$ 分解 $n$.

接下来由于 $\gcd(e,\varphi(n))=4\ne1$, 无法直接计算私钥指数. 
又因为 $e=2^{16}$, 可以将 $c\equiv m^{2^{16}}\pmod n$ 看成连续 16 次平方, 利用 Rabin 算法逐层开方. 
对于 $p,q\equiv3\pmod4$, 可以通过 $r=x^{(p+1)/4}\bmod p$ 计算平方根. 即使 $x$ 非二次剩余, 根据欧拉判别法仍有 $r^2\equiv\pm x\pmod p$, 由于初始密文必为二次剩余, 第一次开方满足 $x_1^2\equiv c\pmod p$. 此后若 $x_{k+1}^2\equiv\pm x_k\pmod p$, 则
$$x_{k+1}^{2^{k+1}}\equiv(\pm x_k)^{2^k}\equiv c\pmod p$$
模 $q$ 同理, 因此符号差异不会影响最终结果.
前 15 层任取一组根并通过 CRT 合并, 最后一层枚举模 $p,q$ 下正负根的 4 种组合. 由于 $\gcd(e,p-1)=\gcd(e,q-1)=2$, 最终恰好有 4 个候选明文, 根据 `flag` 格式筛选即可.
