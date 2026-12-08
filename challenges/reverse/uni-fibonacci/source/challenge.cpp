/*
出题构思来源于 hxpCTF 2017 - Fibonacci，本意是想训练选手们的思想和方法论吧，考察选手们识别算法后，理解怎么处理才是最好的方法
说实话我出的题要解出来都不是很难的，我是希望能开拓思路和学习思想，我特意找 AI 降了难度，取消了内联
思路如下：
题目本身是一个递归函数，会自动输出 Flag ，递归的规模非常大，直接运行需要很长时间
为了防止静态分析直接爆了，我设计了一个复杂的状态传递机制，使得每次递归调用的结果不仅依赖于输入，还依赖于前一次调用的状态
稍微装一点的说法就是 范畴论的 Kleisli 复合 ，表示“带某种效果/上下文/计算结构”的函数组合
最终，程序会生成一个密钥流，然后将密钥流与密文进行异或得到明文
标准期望解：我是希望选手们了解 Unicorn 并使用它对题目算法进行优化，非标准暴力静态解你能出那给你了
*/
#include <cstdint>
#include <cstdio>

#if defined(_MSC_VER)
#define NOINLINE __declspec(noinline)
#else
#define NOINLINE __attribute__((noinline))
#endif

static const int FLAG_LEN = 89;
static const uint8_t INIT_STATE = 0x5A;

static const int ROUND_N[8] = {56, 57, 58, 59, 60, 61, 62, 63};

struct Tables
{
    uint8_t sbox[256]; 
    uint8_t rk[64];    // 按 (n & 63) 索引的轮常量
};

// 几个加密，用来增加复杂度和静态分析难度
struct SplitMix
{ // 伪随机数生成
    uint64_t s;
    constexpr uint64_t next()
    {
        s += 0x9E3779B97F4A7C15ULL;
        uint64_t z = s;
        z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ULL;
        z = (z ^ (z >> 27)) * 0x94D049BB133111EBULL;
        return z ^ (z >> 31);
    }
};
constexpr Tables make_tables()
{ // Fisher-Yates洗牌算法，用于生成 SBOX 和轮常量
    Tables t{};
    for (int i = 0; i < 256; ++i)
        t.sbox[i] = (uint8_t)i;

    SplitMix sm{0x243F6A8885A308D3ULL};
    for (int i = 255; i > 0; --i)
    {
        uint64_t z = sm.next();
        int j = (int)(z % (uint64_t)(i + 1));
        uint8_t tmp = t.sbox[i];
        t.sbox[i] = t.sbox[j];
        t.sbox[j] = tmp;
    }
    for (int i = 0; i < 64; ++i)
        t.rk[i] = (uint8_t)(sm.next() >> 17);
    return t;
}
static constexpr Tables TABLES = make_tables();
static inline uint32_t swar_popcount64(uint64_t x)
{
    const uint64_t m1 = 0x5555555555555555ULL;
    const uint64_t m2 = 0x3333333333333333ULL;
    const uint64_t m4 = 0x0F0F0F0F0F0F0F0FULL;
    const uint64_t h01 = 0x0101010101010101ULL;
    x = x - ((x >> 1) & m1);
    x = (x & m2) + ((x >> 2) & m2);
    x = (x + (x >> 4)) & m4;
    return (uint32_t)((x * h01) >> 56);
}
static inline uint32_t swar_bitrev32(uint32_t v)
{
    v = ((v >> 1) & 0x55555555u) | ((v & 0x55555555u) << 1);
    v = ((v >> 2) & 0x33333333u) | ((v & 0x33333333u) << 2);
    v = ((v >> 4) & 0x0F0F0F0Fu) | ((v & 0x0F0F0F0Fu) << 4);
    v = ((v >> 8) & 0x00FF00FFu) | ((v & 0x00FF00FFu) << 8);
    return (v >> 16) | (v << 16);
}

static NOINLINE uint64_t encrypt(int n, uint64_t v1, uint8_t st1,
                                 uint64_t v2, uint8_t st2, uint8_t *state)
{
    //   st2 ^ (uint8)lo   —— 取父层合并值的低字节混入
    //   SBOX[t0]         —— 过一次非线性置换
    //   + pc + rk[n&63]  —— 掺入本节点的 popcount 和按 n 取的轮常量
    //   ^ SBOX[st1]       —— 再掺入左子树的出口上下文
    //   rotl8(u, 3)      —— 字节内旋转
    //   ^ (rv>>24) ^ pc  —— 掺入比特反转的高字节
    uint64_t r = v1 + v2;
    uint32_t lo = (uint32_t)r;
    uint32_t pc = swar_popcount64(r);
    uint32_t rv = swar_bitrev32(lo);
    uint8_t k = TABLES.rk[(uint32_t)n & 63u];
    uint8_t t0 = (uint8_t)(st2 ^ (uint8_t)lo);
    uint8_t s = TABLES.sbox[t0];
    uint8_t u = (uint8_t)(s + (uint8_t)pc + k);
    u = (uint8_t)(u ^ TABLES.sbox[st1]);
    uint8_t c3 = (uint8_t)((u << 3) | (u >> 5));
    c3 = (uint8_t)(c3 ^ (uint8_t)(rv >> 24) ^ (uint8_t)pc);
    *state = c3;
    return r + ((uint64_t)c3 << 40) + ((uint64_t)(rv & 0xFFu) << 8) + (uint64_t)(uint8_t)pc;
}
static NOINLINE uint64_t fib(int n, uint8_t *state)
{
    // 接受两个参数，int n 这个是什么不多说，第二个参数 uint8_t *state 指向状态上下文
    uint8_t st = *state;
    if (n == 0)
    {
        *state = (uint8_t)(st ^ 1u);
        return 1ULL;
    }
    if (n == 1)
    {
        return 1ULL;
    }
    uint64_t v1 = fib(n - 2, state);
    uint8_t st1 = *state;
    uint64_t v2 = fib(n - 1, state);
    uint8_t st2 = *state;
    return encrypt(n, v1, st1, v2, st2, state);
}

static const uint8_t CIPHER[FLAG_LEN] = {
    0x36,
    0xB4,
    0xFD,
    0x11,
    0xE8,
    0xE2,
    0xB8,
    0xD5,
    0x1D,
    0x95,
    0x34,
    0x1E,
    0xA7,
    0xA8,
    0x41,
    0x65,
    0x74,
    0x87,
    0xC9,
    0xBD,
    0xC1,
    0x92,
    0x1A,
    0xE0,
    0x9C,
    0xB7,
    0x7F,
    0xBD,
    0xB1,
    0x7F,
    0xB1,
    0x6D,
    0xC5,
    0xE2,
    0x15,
    0x22,
    0x02,
    0x73,
    0xBD,
    0xCC,
    0xB0,
    0x0A,
    0xC5,
    0xDB,
    0xE9,
    0xCA,
    0x90,
    0x06,
    0xC0,
    0x28,
    0x3A,
    0xB1,
    0x38,
    0xC3,
    0x7C,
    0x15,
    0x2A,
    0x28,
    0x71,
    0x70,
    0x6C,
    0x3A,
    0xAC,
    0xBF,
    0x9E,
    0x94,
    0x7F,
    0x35,
    0x66,
    0xB4,
    0x2B,
    0x4C,
    0x68,
    0x60,
    0x00,
    0x2D,
    0x13,
    0x45,
    0x2C,
    0x5A,
    0xF9,
    0xEB,
    0x87,
    0x86,
    0x40,
    0x4B,
    0x08,
    0x21,
    0xAF,
};

int main()
{
    uint8_t st = INIT_STATE;
    uint8_t key[8 * 12];
    std::fprintf(stderr, "outputing flag,just a moment...\n");
    for (int r = 0; r < 8; ++r)
    {
        std::fprintf(stderr, "  round %d/8  n=%d ... ", r + 1, ROUND_N[r]);
        std::fflush(stderr);
        uint64_t v = fib(ROUND_N[r], &st);
        for (int j = 0; j < 12; ++j)
        {
            const int idx = r * 12 + j;
            uint64_t m = v ^ ((uint64_t)st << 56) ^ (((uint64_t)(idx + 1)) * 0x9E3779B97F4A7C15ULL);
            m ^= m >> 33;
            m *= 0xFF51AFD7ED558CCDULL;
            m ^= m >> 33;
            key[idx] = (uint8_t)(m >> 24);
        }
        std::fprintf(stderr, "done\n");
    }
    char flag[FLAG_LEN + 1];
    for (int i = 0; i < FLAG_LEN; ++i)
        flag[i] = (char)(uint8_t)(CIPHER[i] ^ key[i]);
    flag[FLAG_LEN] = '\0';
    std::printf("%s\n", flag);
    return 0;
}
