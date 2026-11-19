#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

/* 命令日志：每次输入都留一份，方便运维排查（预留 4KB） */
char cmd_log[0x1000];

/* 当前待执行的命令，read 先读到这里 */
char cmd[0x100];

static const char *const whitelist[] = {
    "whoami",
    "ls",
};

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

static void print_banner(void)
{
    puts("10.0.3.17  (last login: 2015-08-21)");
    puts("白名单命令: whoami, ls");
    puts("");
}

static void print_prompt(void)
{
    printf("$ ");
}

static ssize_t read_command(void)
{
    return read(0, cmd, sizeof(cmd));
}

static void save_log(void)
{
    memcpy(cmd_log, cmd, sizeof(cmd));
}

static int is_whoami(const char *s)
{
    return strncmp(s, whitelist[0], 6) == 0;
}

static int is_ls(const char *s)
{
    return strncmp(s, whitelist[1], 2) == 0;
}

static void print_reject(void)
{
    puts("bash: 命令不在白名单内");

    /* 配置文件末尾的注释，没人删 */
    puts("# TODO: 白名单该更新了 —— 运维老张");
}

static void dispatch(const char *s)
{
    if (is_whoami(s)) {
        system(whitelist[0]);
    } else if (is_ls(s)) {
        system(whitelist[1]);
    } else {
        print_reject();
    }
}

static void copy_to_stack(char *dst)
{
    memcpy(dst, cmd, 0x30);        /* 只拷 0x30：dst + saved rbp + ret */
}

__attribute__((noinline))
static void run_command(void)
{
    char buf[0x20];

    print_prompt();
    read_command();
    copy_to_stack(buf);
    save_log();
    puts("");

    dispatch(buf);
}

int main(void)
{
    setvbuf(stdout, NULL, _IONBF, 0);
    setvbuf(stdin, NULL, _IONBF, 0);

    print_banner();
    run_command();

    return 0;
}
