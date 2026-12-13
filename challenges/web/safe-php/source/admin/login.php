<?php
/**
 * LabMS 后台登录入口
 * 迁移完成前暂未接入数据库，先使用安装时生成的初始口令校验
 */
session_start();

$INIT_USER = 'admin';
$INIT_PASS_HASH = '5f4dcc3b5aa765d61d8327deb882cf99';

if (isset($_POST['username'], $_POST['password'])) {
    if ($_POST['username'] === $INIT_USER && hash_equals($INIT_PASS_HASH, md5($_POST['password']))) {
        $_SESSION['admin'] = true;
        exit('登录成功，后台功能维护中。');
    }
    exit('用户名或密码错误。');
}
?>
<!doctype html>
<html lang="zh">
<head>
    <meta charset="utf-8">
    <title>LabMS - 后台登录</title>
</head>
<body>
    <h2>LabMS 管理后台</h2>
    <form method="post">
        <label>用户名 <input type="text" name="username"></label>
        <label>密码 <input type="password" name="password"></label>
        <button type="submit">登录</button>
    </form>
</body>
</html>
