#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/prctl.h>
#include <sys/syscall.h>
#include <linux/filter.h>
#include <linux/seccomp.h>
#include <linux/audit.h>

/* 编译器留下的边角代码，没有地方调用 */
__attribute__((naked, noinline))
void gadget_pop_rdi(void)
{
    __asm__ volatile("pop %rdi\n\tret");
}

__attribute__((naked, noinline))
void gadget_pop_rsi(void)
{
    __asm__ volatile("pop %rsi\n\tret");
}

__attribute__((naked, noinline))
void gadget_pop_rdx(void)
{
    __asm__ volatile("pop %rdx\n\tret");
}

/* 只允许非 execve 的系统调用 */
static void setup_seccomp(void)
{
    struct sock_filter filter[] = {
        BPF_STMT(BPF_LD | BPF_W | BPF_ABS,
                 offsetof(struct seccomp_data, nr)),
        BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, __NR_execve, 0, 1),
        BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_KILL_PROCESS),
        BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ALLOW),
    };
    struct sock_fprog prog = {
        .len = (unsigned short)(sizeof(filter) / sizeof(filter[0])),
        .filter = filter,
    };

    prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0);
    prctl(PR_SET_SECCOMP, SECCOMP_MODE_FILTER, &prog);
}

/* 0 表示第一次启动，之后是崩溃后被拉起来 */
static int session;

__attribute__((noinline))
void vuln(void)
{
    char buf[0x40];
    ssize_t n;

    puts("要记点什么？写完回车保存：");
    printf("note> ");
    n = read(0, buf, 0x200);
    puts("");
    puts("[保存] 已写入 ./notes/draft.note");

    if (n > (ssize_t)sizeof(buf)) {
        puts("[诊断] 超出缓冲区，校验失败，转储现场：");
        write(1, buf, sizeof(buf));
        puts("");
    } else {
        puts("[诊断] 校验通过，草稿已归档。");
    }
}

int main(void)
{
    setvbuf(stdout, NULL, _IONBF, 0);
    setvbuf(stdin, NULL, _IONBF, 0);

    if (session++) {
        puts("笔记 v0.9  ·  上次异常退出，草稿已恢复");
    } else {
        puts("笔记 v0.9  ·  离线 · 单文件");
        puts("每次保存都会自动做一次内容校验。");
    }
    puts("");

    setup_seccomp();

    vuln();

    return 0;
}
