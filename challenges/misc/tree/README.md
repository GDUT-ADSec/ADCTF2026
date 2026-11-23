# Tree

**This is an interactive problem.**

You are given an undirected tree with $n$ vertices numbered from $1$ to $n$. Each vertex has degree at most $3$. The interactor has already chosen a hidden vertex $r$.

In each query, you may specify two vertices $u, v$. The interactor will return the vertex on the path $u\leadsto v$ that is closest to $r$.

You must find $r$ using at most $\lceil\log_3 n\rceil$ queries.

The interactor is non-adaptive. The answer for each test case is fixed in advance and does not change during the interaction.

## Input

This problem uses remote interaction. You must connect to the host and port provided by the contest platform to communicate with the interactor over TCP. You can write a client program or connect manually using the following command.

```sh
nc <HOST> <PORT>
```

Once the connection is established, the interactor first sends a line containing an integer $T$, the number of test cases. The interaction then proceeds through $T$ test cases.

At the start of each test case, the interactor sends a line containing an integer $n$, followed by $n-1$ lines. Each of these lines contains two integers $a_i, b_i$ representing an edge of the tree.

## Interaction Protocol

To make a query, output a line `? u v` ($1 \le u, v \le n$), where `u` and `v` are the endpoints of the path you want to query.  
The interactor then sends an integer $p$ ($1 \le p \le n$) in response to your query.  

To guess the hidden vertex, output a line `! r` ($1 \le r \le n$), where `r` is your guess for the hidden vertex.  
The interactor then sends an integer $a$ ($a \in \{-1, 1\}$) indicating whether your guess is correct. If $a=-1$, your guess is incorrect and your client must exit immediately. If $a=1$, your guess is correct and you should immediately start processing the next test case. If there are no more test cases, your client should exit.  

If your client reads `-1` at any time or encounters end of input while waiting for data from the interactor, it must exit immediately.

Queries are counted separately for each test case. Guessing the hidden vertex does not count as a query.

## Constraints

$1 \le n \le 100000$, $\sum n \le 200000$, $1 \le T \le 200000$.

Each test case is guaranteed to contain a valid tree with maximum degree at most $3$.

> 难度: Normal

> 出题人: lin