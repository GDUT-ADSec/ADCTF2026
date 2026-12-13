#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

#define MAX_NOTES   32
#define TITLE_LEN   24
#define NOTE_MAGIC  0x4753544eU
#define HIST_LEN    8

struct note {
    size_t   size;
    char    *data;
    char     title[TITLE_LEN];
    unsigned flags;
    unsigned magic;
};

static struct note notes[MAX_NOTES];

static unsigned note_seq = 1;
static unsigned op_count;
static size_t   total_bytes;
static int      last_deleted = -1;

static struct {
    size_t size;
    char   title[TITLE_LEN];
} recycle;

static void *freed_ptrs[64];
static int   freed_count;

static char history[HIST_LEN][32];
static int  history_pos;
static int  history_count;

/* ---------------------------------------------------------------- 输入 */

static int read_int(void)
{
    char b[0x10] = {0};

    if (read(0, b, 0xf) <= 0)
        exit(0);
    return atoi(b);
}

static int read_line(char *dst, int max)
{
    int i = 0;
    char c;

    while (i < max) {
        if (read(0, &c, 1) <= 0)
            break;
        if (c == '\n')
            break;
        dst[i++] = c;
    }
    dst[i] = '\0';
    return i;
}

static void log_op(const char *name)
{
    snprintf(history[history_pos], sizeof(history[0]), "%s", name);
    history_pos = (history_pos + 1) % HIST_LEN;
    if (history_count < HIST_LEN)
        history_count++;
    op_count++;
}

/* ------------------------------------------------------- 已释放地址表 */

static int is_freed(const void *p)
{
    int i;

    for (i = 0; i < freed_count; i++) {
        if (freed_ptrs[i] == p)
            return 1;
    }
    return 0;
}

static void mark_freed(void *p)
{
    if (p == NULL)
        return;
    if (freed_count < (int)(sizeof(freed_ptrs) / sizeof(freed_ptrs[0])))
        freed_ptrs[freed_count++] = p;
}

static void unmark_freed(void *p)
{
    int i;

    for (i = 0; i < freed_count; i++) {
        if (freed_ptrs[i] == p) {
            freed_ptrs[i] = freed_ptrs[--freed_count];
            return;
        }
    }
}

static int slot_used(int i)
{
    return i >= 0 && i < MAX_NOTES && notes[i].magic == NOTE_MAGIC;
}

static int valid_index(int i)
{
    return i >= 0 && i < MAX_NOTES;
}

static size_t round_up(size_t n, size_t align)
{
    if (align == 0)
        return n;
    return (n + align - 1) / align * align;
}

static unsigned checksum(const char *s)
{
    unsigned h = 5381;

    while (*s != '\0')
        h = h * 33 + (unsigned char)*s++;
    return h;
}

static void note_line(int i)
{
    printf("  #%-2d %-24s %-6lu %s\n",
           i,
           notes[i].title,
           (unsigned long)notes[i].size,
           (notes[i].flags & 1) ? "已删除" : "正常");
}

/* -------------------------------------------------------------- 界面 */

static void menu(void)
{
    puts("1 新建   2 删除   3 查看   4 编辑   5 重命名   6 复制");
    puts("7 搜索   8 恢复   9 统计  10 历史  11 关于    12 退出");
    puts("13 帮助  14 汇总  15 提示");
}

static void self_check(void)
{
    int i, used = 0;
    size_t bytes = 0;

    for (i = 0; i < MAX_NOTES; i++) {
        if (slot_used(i)) {
            used++;
            bytes += notes[i].size;
        }
    }

    printf("[自检] 便签结构体: %lu 字节\n", (unsigned long)sizeof(struct note));
    printf("[自检] 槽位表: %d 项, 已用 %d 项\n", MAX_NOTES, used);
    printf("[自检] 单条上限: %d 字节\n", 0x200);
    printf("[自检] 当前占用: %lu 字节, 对齐后 %lu 字节\n",
           (unsigned long)bytes, (unsigned long)round_up(bytes, 0x10));
    printf("[自检] 版本校验: 0x%08x\n", checksum("ghost-1.4"));
    puts("[自检] 完成, 未发现异常。");
    puts("");
}

static void tips(void)
{
    puts("使用提示:");
    puts("  - 每条便签都有独立的标题, 搜索时只匹配标题");
    puts("  - 删除的便签会进入回收站, 可以用恢复找回来");
    puts("  - 复制只复制便签本身, 不会额外占用新的空间");
    puts("  - 早睡早起, 记性会好一点");
    puts("");
}

static void dump_notes(void)
{
    int i, hit = 0;

    puts("  #  标题                     长度   状态");
    for (i = 0; i < MAX_NOTES; i++) {
        if (slot_used(i)) {
            note_line(i);
            hit++;
        }
    }
    if (hit == 0)
        puts("  (空)");
    else
        printf("共 %d 条, 合计 %lu 字节。\n", hit, (unsigned long)total_bytes);
    puts("");
}


static void banner(void)
{
    puts("========================================");
    puts("         ghost notes  v1.4              ");
    puts("   一个会自己记事的便签本  (c) LADD     ");
    puts("========================================");
    puts("");
}

static void help(void)
{
    puts("使用说明：");
    puts("  1  新建   新建一条便签，需要槽位、标题、长度和内容");
    puts("  2  删除   删除一条便签，删除后槽位会被回收");
    puts("  3  查看   按长度打印便签内容");
    puts("  4  编辑   修改便签内容，长度不变");
    puts("  5  重命名 修改便签标题，最多 23 个字节");
    puts("  6  复制   把一条便签复制到另一个空槽位");
    puts("  7  搜索   按关键字查找标题");
    puts("  8  恢复   找回最近一次删除的便签（内容不保留）");
    puts("  9  统计   查看当前使用情况");
    puts(" 10  历史   查看最近的操作记录");
    puts(" 11  关于   关于本程序");
    puts(" 12  退出");
    puts("");
}

static void about(void)
{
    puts("ghost notes 1.4");
    puts("作者：一个记性不好的人");
    puts("备注：删除功能已经测试过很多次了，不会残留。");
    puts("      如果发现便签还在，多半是你记错了。");
    puts("");
}

static void stats(void)
{
    int i, used = 0;
    size_t bytes = 0;

    for (i = 0; i < MAX_NOTES; i++) {
        if (slot_used(i)) {
            used++;
            bytes += notes[i].size;
        }
    }

    printf("槽位: %d/%d\n", used, MAX_NOTES);
    printf("占用: %lu 字节\n", (unsigned long)bytes);
    printf("累计分配: %lu 字节\n", (unsigned long)total_bytes);
    printf("操作次数: %u\n", op_count);
    printf("已释放块: %d\n", freed_count);
    puts("");
}

static void show_history(void)
{
    int i, idx;

    if (history_count == 0) {
        puts("还没有操作记录。");
        puts("");
        return;
    }

    puts("最近的操作：");
    for (i = 0; i < history_count; i++) {
        idx = (history_pos - history_count + i + HIST_LEN * 2) % HIST_LEN;
        printf("  - %s\n", history[idx]);
    }
    puts("");
}

/* -------------------------------------------------------------- 功能 */

static void add_note(void)
{
    int i;
    size_t sz;
    char *buf;

    printf("槽位: ");
    i = read_int();
    if (i < 0 || i >= MAX_NOTES) {
        puts("槽位不对。");
        return;
    }
    if (slot_used(i)) {
        puts("这个槽位已经有人了。");
        return;
    }

    printf("标题: ");
    read_line(notes[i].title, TITLE_LEN - 1);

    printf("大小: ");
    sz = (size_t)read_int();
    if (sz == 0 || sz > 0x200) {
        puts("长度不支持。");
        return;
    }

    buf = malloc(sz);
    if (buf == NULL) {
        puts("内存不够。");
        return;
    }
    unmark_freed(buf);

    notes[i].data = buf;
    notes[i].size = sz;
    notes[i].flags = 0;
    notes[i].magic = NOTE_MAGIC;

    total_bytes += sz;

    printf("内容: ");
    read(0, notes[i].data, notes[i].size);

    printf("已保存为 #%u。\n", note_seq++);
    log_op("add");
}

static void del_note(void)
{
    int i;

    printf("槽位: ");
    i = read_int();
    if (!slot_used(i)) {
        puts("这个槽位是空的。");
        return;
    }
    if (is_freed(notes[i].data)) {
        puts("这条已经删过了。");
        return;
    }

    recycle.size = notes[i].size;
    memcpy(recycle.title, notes[i].title, TITLE_LEN);
    last_deleted = i;

    free(notes[i].data);
    mark_freed(notes[i].data);

    memset(&notes[i], 0, sizeof(notes[i]));

    puts("删除完成。");
    puts("（回收站里还能找到，别担心。）");
    log_op("delete");
}

static void show_note(void)
{
    int i;

    printf("槽位: ");
    i = read_int();
    if (!slot_used(i)) {
        puts("这个槽位是空的。");
        return;
    }

    printf("标题: %s\n", notes[i].title);
    printf("长度: %lu\n", (unsigned long)notes[i].size);
    write(1, notes[i].data, notes[i].size);
    write(1, "\n", 1);
    log_op("show");
}

static void edit_note(void)
{
    int i;

    printf("槽位: ");
    i = read_int();
    if (!slot_used(i)) {
        puts("这个槽位是空的。");
        return;
    }

    read(0, notes[i].data, notes[i].size);
    puts("已更新。");
    log_op("edit");
}

static void rename_note(void)
{
    int i;
    char tmp[TITLE_LEN];

    printf("槽位: ");
    i = read_int();
    if (!slot_used(i)) {
        puts("这个槽位是空的。");
        return;
    }

    printf("新标题: ");
    read_line(tmp, TITLE_LEN - 1);
    memcpy(notes[i].title, tmp, TITLE_LEN);
    puts("标题已更新。");
    log_op("rename");
}

static void dup_note(void)
{
    int src, dst;

    printf("源槽位: ");
    src = read_int();
    if (!slot_used(src)) {
        puts("源槽位是空的。");
        return;
    }

    printf("目标槽位: ");
    dst = read_int();
    if (dst < 0 || dst >= MAX_NOTES) {
        puts("目标槽位不对。");
        return;
    }
    if (slot_used(dst)) {
        puts("目标槽位已经有便签了。");
        return;
    }

    notes[dst] = notes[src];
    puts("复制完成。");
    log_op("dup");
}

static void search_note(void)
{
    int i, hit = 0;
    char key[TITLE_LEN];

    printf("关键字: ");
    read_line(key, TITLE_LEN - 1);

    for (i = 0; i < MAX_NOTES; i++) {
        if (!slot_used(i))
            continue;
        if (key[0] != '\0' && strstr(notes[i].title, key) == NULL)
            continue;
        printf("  #%-2d %-24s %lu 字节\n", i, notes[i].title,
               (unsigned long)notes[i].size);
        hit++;
    }

    if (hit == 0)
        puts("没有找到。");
    else
        printf("共 %d 条。\n", hit);
    log_op("search");
}

static void restore_note(void)
{
    int i;

    if (last_deleted < 0) {
        puts("回收站是空的。");
        return;
    }

    for (i = 0; i < MAX_NOTES; i++) {
        if (slot_used(i))
            continue;

        notes[i].data = malloc(recycle.size);
        if (notes[i].data == NULL) {
            puts("内存不够。");
            return;
        }
        unmark_freed(notes[i].data);
        memset(notes[i].data, 0, recycle.size);

        notes[i].size = recycle.size;
        memcpy(notes[i].title, recycle.title, TITLE_LEN);
        notes[i].flags = 0;
        notes[i].magic = NOTE_MAGIC;

        last_deleted = -1;
        printf("已恢复到槽位 %d（内容已清空）。\n", i);
        log_op("restore");
        return;
    }

    puts("没有空闲槽位。");
}

/* -------------------------------------------------------------- 主循环 */

int main(void)
{
    int c;

    setvbuf(stdout, NULL, _IONBF, 0);
    setvbuf(stdin, NULL, _IONBF, 0);

    banner();
    self_check();
    tips();

    for (;;) {
        menu();
        printf("> ");

        c = read_int();
        switch (c) {
        case 1:  add_note();     break;
        case 2:  del_note();     break;
        case 3:  show_note();    break;
        case 4:  edit_note();    break;
        case 5:  rename_note();  break;
        case 6:  dup_note();     break;
        case 7:  search_note();  break;
        case 8:  restore_note(); break;
        case 9:  stats();        break;
        case 10: show_history(); break;
        case 11: about();        break;
        case 12: return 0;
        case 13: help();         break;
        case 14: dump_notes();   break;
        case 15: tips();         break;
        default:
            puts("没有这个选项。");
            break;
        }
    }
}
