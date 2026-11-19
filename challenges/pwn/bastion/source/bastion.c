#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

/* 命令日志：每次输入都留一份，方便运维排查（预留 4KB） */
char cmd_log[0x1000];

/* 当前待执行的命令，read 先读到这里 */
char cmd[0x100];

__attribute__((naked, noinline))
void gadget_pop_rdi(void)
{
    __asm__ volatile("pop %rdi\n\tret");
}

__attribute__((naked, noinline))
void gadget_pop_rsi_r15(void)
{
    __asm__ volatile("pop %rsi\n\tpop %r15\n\tret");
}

__attribute__((naked, noinline))
void gadget_pop_rdx(void)
{
    __asm__ volatile("pop %rdx\n\tret");
}

__attribute__((noinline))
void banner(void)
{
    puts("10.0.3.17  (last login: 2015-08-21)");
    puts("白名单命令: whoami, ls");
    puts("");
}

__attribute__((noinline))
void run_command(void)
{
    char buf[0x20];

    printf("$ ");
    read(0, cmd, 0x100);
    memcpy(buf, cmd, 0x30);        /* 只拷 0x30：buf + saved rbp + ret */
    memcpy(cmd_log, cmd, sizeof(cmd));
    puts("");

    if (strncmp(buf, "whoami", 6) == 0) {
        system("whoami");
    } else if (strncmp(buf, "ls", 2) == 0) {
        system("ls");
    } else {
        puts("bash: 命令不在白名单内");

        /* 配置文件末尾的注释，没人删 */
        puts("# TODO: 白名单该更新了 —— 运维老张");
    }
}

int main(void)
{
    setvbuf(stdout, NULL, _IONBF, 0);
    setvbuf(stdin, NULL, _IONBF, 0);

    banner();
    run_command();

    return 0;
}
