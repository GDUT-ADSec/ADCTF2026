# server

跑的时候需要传入一定的环境变量

- `FLAG`(Optional): 明文 flag，作为被 LEET 的模板，如果不传入 SERVER 则不需要
- `SERVER`(Optional): 用于验证身份的 Ret2Shell 平台链接，例如 `https://ctf.bili33.top`

如果要使用动态 flag，则必须在 ret2shell 平台上把评测脚本设置为同目录下的 `judge.rx` 文件的内容
