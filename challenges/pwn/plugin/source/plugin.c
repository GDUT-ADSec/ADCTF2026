#include <stdio.h>
#include <stdlib.h>
#include <sys/mman.h>
#include <unistd.h>

static void init(void)
{
    setvbuf(stdout, NULL, _IONBF, 0);
    setvbuf(stdin, NULL, _IONBF, 0);
}

int main(void)
{
    void *mem;
    int n;
    int i;

    init();

    puts("插件加载器 v1.0");
    puts("github.com/laozhang/plugin-loader");
    puts("\"Absolutely safe. Trust me.\"");
    puts("");
    puts("请粘贴插件（已编码，max 32 bytes）：");

    mem = mmap(NULL, 0x1000,
               PROT_READ | PROT_WRITE | PROT_EXEC,
               MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    if (mem == MAP_FAILED) {
        perror("mmap");
        return 1;
    }

    n = read(0, mem, 0x20);

    /* 插件在传输前会做一次简单编码，加载时先还原 */
    for (i = 0; i < n; i++)
        ((unsigned char *)mem)[i] ^= 0x42;

    printf("已解码 %d 字节，正在执行...\n", n);

    ((void (*)(void))mem)();

    puts("执行完毕。");
    return 0;
}
