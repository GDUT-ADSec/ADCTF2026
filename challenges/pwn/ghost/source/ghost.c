#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

struct note {
    size_t size;
    char *data;
};

static struct note notes[16];

static int read_int(void)
{
    char b[0x10] = {0};
    if (read(0, b, 0xf) <= 0)
        exit(0);
    return atoi(b);
}

static void add(void)
{
    int i = read_int();
    int sz;

    if (i < 0 || i > 15)
        return;

    printf("size: ");
    sz = read_int();
    if (sz <= 0 || sz > 0x200)
        return;

    notes[i].data = malloc(sz);
    notes[i].size = sz;

    printf("content: ");
    read(0, notes[i].data, sz);
}

static void del(void)
{
    int i = read_int();

    if (i < 0 || i > 15)
        return;

    free(notes[i].data);

    puts("删除完成。");
    puts("（奇怪，便签好像还在。）");
}

static void show(void)
{
    int i = read_int();

    if (i < 0 || i > 15)
        return;

    /* 便签里可能存了任意字节，按长度原样输出 */
    write(1, notes[i].data, notes[i].size);
    write(1, "\n", 1);
}

static void edit(void)
{
    int i = read_int();

    if (i < 0 || i > 15)
        return;

    read(0, notes[i].data, notes[i].size);
}

int main(void)
{
    setvbuf(stdout, NULL, _IONBF, 0);
    setvbuf(stdin, NULL, _IONBF, 0);

    puts("便签本 v0.1");
    puts("作者：一个记性不好的人");
    puts("");

    for (;;) {
        puts("1. 新建   2. 删除   3. 查看   4. 编辑   5. 退出");
        printf("> ");

        switch (read_int()) {
        case 1: add();  break;
        case 2: del();  break;
        case 3: show(); break;
        case 4: edit(); break;
        default: return 0;
        }
    }
}
