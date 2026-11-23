# Tree

**This is an interactive problem.**

You are given an undirected tree with $n$ vertices numbered from $1$ to $n$. The degree of each vertex is at most $3$. The interactor has chosen a hidden vertex $s$.

In each query, you can specify two vertices $u$ and $v$. The interactor responds with the vertex on the path $u \leadsto v$ that is closest to $s$.

Your task is to determine $s$ using at most $\lceil \log_3 n \rceil$ queries.

The interactor is non-adaptive. The hidden vertex $s$ is fixed in advance for each test case and does not change during the interaction.

## Input

This problem uses remote interaction. You must connect to the host and port provided by the contest platform to communicate with the interactor over TCP. You may write a client program or connect manually using the following command:

```sh
nc <HOST> <PORT>
```

After the connection is established, the interactor first outputs a line containing an integer $T$, the number of test cases. The interaction then proceeds through $T$ test cases.

At the beginning of each test case, the interactor outputs a line containing an integer $n$, followed by $n-1$ lines, each containing two integers $a_i$ and $b_i$, representing an edge of the tree.

## Interaction Protocol

To make a query, output a line in the following format:

`? u v`

Here, $1 \le u, v \le n$ are the endpoints of the path you wish to query.

The interactor responds with an integer $p$ ($1 \le p \le n$), representing the vertex on the path closest to $s$.

To submit your guess for the hidden vertex, output a line in the following format:

`! s`

Here, $1 \le s \le n$ is your guess for the hidden vertex.

The interactor responds with an integer $a$ ($a \in \{-1, 1\}$) indicating whether your guess is correct.

- If $a = -1$, your guess is incorrect, and you must terminate your program immediately.
- If $a = 1$, your guess is correct, and you should proceed to the next test case. If this was the last test case, the interactor will output the **flag** on the next line, after which your program should terminate.

If you receive `-1` at any point or encounter end-of-file while waiting for a response from the interactor, you must terminate your program immediately.

The query limit applies separately to each test case. Submitting a guess does not count as a query.

## Constraints

$1 \le n \le 100000$, $\sum n \le 200000$, $1 \le T \le 200000$.

Each test case is guaranteed to contain a valid tree with maximum degree at most $3$.

> 难度: Normal

> 出题人: lin
