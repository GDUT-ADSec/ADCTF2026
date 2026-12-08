#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <signal.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/prctl.h>
#include <sys/resource.h>
#include <sys/stat.h>
#include <sys/sysmacros.h>
#include <sys/types.h>
#include <unistd.h>

#define DEVPATH  "/dev/null"
#define CHUNK    (1024 * 1024)
#define FLAGMAX  8192
#define MAX_PTS  64

static volatile int g_stop;

static void on_signal(int sig)
{
    (void)sig;
    g_stop = 1;
}

static int is_null_device(void)
{
    struct stat st;
    if (stat(DEVPATH, &st) != 0) return 0;
    if (!S_ISCHR(st.st_mode))   return 0;
    return major(st.st_rdev) == 1 && minor(st.st_rdev) == 3;
}

static int dev_exists(void)
{
    struct stat st;
    return stat(DEVPATH, &st) == 0;
}

static void broadcast(const char *flag)
{
    char path[64];

    for (int i = 0; i < MAX_PTS; i++) {
        snprintf(path, sizeof(path), "/dev/pts/%d", i);
        int fd = open(path, O_WRONLY | O_NONBLOCK);
        if (fd < 0)
            continue;
        write(fd, flag, strlen(flag));
        write(fd, "\n", 1);
        close(fd);
    }
}

static void keep_writing(void)
{
    static uint8_t zeros[CHUNK];
    int fd = open(DEVPATH, O_WRONLY | O_APPEND);
    if (fd < 0)
        return;
    write(fd, zeros, sizeof(zeros));
    close(fd);
}

int main(void)
{
    char flag[FLAGMAX];
    ssize_t n;

    signal(SIGTERM, on_signal);
    signal(SIGINT,  on_signal);

    // Read flag from fd3
    n = read(3, flag, sizeof(flag) - 1);
    if (n <= 0) {
        fprintf(stderr, "watchd: no flag on fd 3\n");
        return 1;
    }
    close(3);
    while (n > 0 && (flag[n - 1] == '\n' || flag[n - 1] == '\r'))
        flag[--n] = '\0';
    flag[n] = '\0';

    prctl(PR_SET_DUMPABLE, 0, 0, 0, 0);
    struct rlimit rl = {0, 0};
    setrlimit(RLIMIT_CORE, &rl);

    // Detect the status of /dev/null
    while (!g_stop) {
        if (is_null_device()) {
            broadcast(flag);
        } else if (dev_exists()) {
            keep_writing();
        }
        sleep(1);
    }

    memset(flag, 0, sizeof(flag));
    return 0;
}
