观察代码可知, RSA 的两个素数 $p,q$ 分别为 P521 椭圆曲线上某个点的横纵坐标, 因此有 $\mathtt{ecc_p} = 2^{521}-1$
$$q^2\equiv p^3+ap+b\pmod{\mathtt{ecc_p}}$$  
又因为 $n=pq$, 两边同时乘以 $p^2$, 得到  
$$n^2\equiv p^5+ap^3+bp^2\pmod{\mathtt{ecc_p}}$$  
因此只需在 $\mathrm{GF}(\mathtt{ecc_p})$ 上求解多项式 $f(x)=x^5+ax^3+bx^2-n^2$, 遍历所得根并利用 $n\bmod x=0$ 筛选出 $p$, 再计算 $q=n/p$ 即可分解 $n$. 最后正常计算 $d\equiv e^{-1}\pmod{\varphi(n)}$, 通过 $m\equiv c^d\pmod n$ 恢复明文即可.
