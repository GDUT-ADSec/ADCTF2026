#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

static void init(void)
{
    setvbuf(stdout, NULL, _IONBF, 0);
    setvbuf(stdin, NULL, _IONBF, 0);
}

/* 一个从来没被调用过的工具函数 */
__attribute__((noinline))
void _unused(void)
{
    system("true");
}

int main(void)
{
    char title[0x100];
    char sign[0x100];

    init();

    puts("ADCTF 横幅生成器 v0.4");
    puts("现场横幅，标题里可以写 %s 这类占位符。");
    puts("");
    puts("横幅标题：");

    read(0, title, 0x100);
    printf(title);
    puts("");
    puts("（标题渲染完成。）");

    puts("署名：");

    read(0, sign, 0x100);
    printf(sign);

    puts("横幅已生成，挂到签到处。");

    return 0;
}
