# 膨胀的黑洞

众所周知，Unix 系系统里面存在一个黑洞，能够吃掉你所有的输出。

诶不对，我的黑洞怎么越来越大了？？？

容器服务提供的地址和端口需要通过 ssh 连接，假设容器提供的为 `1.2.3.4:1337`，则应当使用 `ssh root@1.2.3.4 -p1337` 进行连接，用户密码为 `toor`

如果出现 `Host key verification failed.` 的提示，请先去你的 `~/.ssh/known_hosts` 里面把对应的服务器记录删掉

> 难度: Easy

> 出题人: Luminoria

---

## 出题人备注

玩家是 **root**，所以文件权限挡不住人；挡住的是内核的两道闸门：

1. `watchd` 是 ELF（取代原来的 bash 脚本），启动后立刻
   `prctl(PR_SET_DUMPABLE, 0)` —— bash 做不到这一点；
2. 镜像 ENTRYPOINT 是一层 `guard.sh`，用
   `capsh --drop=cap_sys_ptrace,cap_sys_rawio,cap_sys_module,cap_sys_admin,
   cap_setfcap,cap_setpcap,cap_perfmon,cap_bpf,cap_checkpoint_restore`
   把这些能力从 **bounding set** 里永久删掉，再 exec entrypoint。

两条缺一不可：

* 只删能力：目标 `dumpable=1` 且同 uid 时，内核**不要求** `CAP_SYS_PTRACE`，照样能
  `dd /proc/<pid>/mem` 读出变量（已实测）；
* 只设 dumpable：容器若仍带 `SYS_PTRACE`（比如平台用 `--privileged`），一样能读。

`capsh --drop` 只依赖 `libcap` 包（`apk add libcap`），不需要平台支持 `--cap-drop`。

部署：

```bash
docker build -t gdutmeow/expansion-blackhole:latest ./source

docker run -d --name expansion-blackhole \
  -p 2222:22 \
  -e 'FLAG=flag{your_flag_here}' \
  gdutmeow/expansion-blackhole:latest
```

两个前提：

1. 平台必须使用镜像自带的 ENTRYPOINT（`guard.sh`），不能在外部覆盖；
2. 不能给选手 `docker exec` —— 它会按容器 `Config.Env` 重新注入 `FLAG` 环境变量，
   连内存都不用 dump 就能读到。
