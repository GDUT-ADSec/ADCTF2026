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

static void print_header(void)
{
    puts("ADCTF 横幅生成器 v0.4");
    puts("现场横幅，标题里可以写 %s 这类占位符。");
    puts("");
}

static void print_prompt(const char *what)
{
    puts(what);
}

static void read_input(char *dst, size_t n)
{
    read(0, dst, n);
}

static void print_title_done(void)
{
    puts("");
    puts("（标题渲染完成。）");
}

static void print_footer(void)
{
    puts("横幅已生成，挂到签到处。");
}

int main(void)
{
    char title[0x100];
    char sign[0x100];

    init();
    print_header();

    print_prompt("横幅标题：");

    read_input(title, 0x100);
    printf(title);
    print_title_done();

    print_prompt("署名：");

    read_input(sign, 0x100);
    printf(sign);

    print_footer();

    return 0;
}
