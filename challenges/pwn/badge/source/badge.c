#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

__attribute__((noinline, force_align_arg_pointer))
void backdoor(void)
{
    system("cat /flag");
    exit(0);
}

static void init(void)
{
    setvbuf(stdout, NULL, _IONBF, 0);
    setvbuf(stdin, NULL, _IONBF, 0);
}

static int read_len;

int main(void)
{
    char buf[0x20];

    init();

    puts("访客登记系统 v0.3");
    puts("2019-03-12 / 实习生老王");
    puts("");
    puts("请输入访客姓名：");

    read_len = read(0, buf, 0x100);

    puts("");
    puts("正在打印访客证...");
    printf("姓名：%s\n", buf);

    if (read_len > 0x20) {
        puts("警告：姓名长度超出打印区域。");
    } else {
        puts("打印完成。");
    }

    return 0;
}
