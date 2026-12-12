<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}
$current_user = $_SESSION['user'] ?? null;
$active_page  = $active ?? '';
?>
<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>校园赛事信息平台</title>
<style>
body { font-family: -apple-system, "Microsoft YaHei", sans-serif; margin: 0; background: #f5f6f8; color: #333; }
.nav { background: #1f6feb; color: #fff; padding: 0 24px; display: flex; align-items: center; height: 56px; }
.nav .brand { font-weight: 700; margin-right: 28px; color: #fff; text-decoration: none; font-size: 18px; }
.nav a { color: #e8f0fe; text-decoration: none; margin-right: 18px; padding: 6px 10px; border-radius: 6px; }
.nav a:hover { background: rgba(255,255,255,.15); }
.nav a.active { background: rgba(255,255,255,.25); color: #fff; }
.nav .spacer { flex: 1; }
.container { max-width: 1000px; margin: 24px auto; padding: 0 16px; }
.card { background: #fff; border: 1px solid #e5e7eb; border-radius: 10px; padding: 20px; margin-bottom: 16px; }
h1 { font-size: 22px; }
h2 { font-size: 17px; margin-top: 0; }
table { width: 100%; border-collapse: collapse; }
th, td { border: 1px solid #e5e7eb; padding: 10px; text-align: left; font-size: 14px; }
th { background: #f3f4f6; }
input, select, button { padding: 7px 10px; border: 1px solid #d1d5db; border-radius: 6px; font-size: 14px; }
button { background: #1f6feb; color: #fff; border: none; cursor: pointer; }
button:hover { background: #185abc; }
.btn-plain { background: #e5e7eb; color: #333; }
a { color: #1f6feb; }
.hint { color: #888; font-size: 13px; }
ul { padding-left: 20px; }
li { margin: 8px 0; }
</style>
</head>
<body>
<nav class="nav">
  <a class="brand" href="index.php">校园赛事信息平台</a>
  <a href="index.php" class="<?= $active_page === 'events' ? 'active' : '' ?>">赛事</a>
  <a href="certificate.php" class="<?= $active_page === 'cert' ? 'active' : '' ?>">奖状系统</a>
  <a href="resources.php" class="<?= $active_page === 'res' ? 'active' : '' ?>">资源</a>
  <a href="help.php" class="<?= $active_page === 'help' ? 'active' : '' ?>">帮助</a>
  <span class="spacer"></span>
  <?php if ($current_user): ?>
    <a href="login.php">欢迎，<?= htmlspecialchars($current_user) ?></a>
    <a href="logout.php">退出</a>
  <?php else: ?>
    <a href="login.php" class="<?= $active_page === 'login' ? 'active' : '' ?>">登录</a>
  <?php endif; ?>
</nav>
