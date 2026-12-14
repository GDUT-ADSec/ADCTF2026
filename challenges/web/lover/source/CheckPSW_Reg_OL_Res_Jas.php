<?php
require __DIR__ . '/config.php';
require_login();

$id  = isset($_POST['ID']) ? (int)$_POST['ID'] : 0;
$pws = isset($_POST['PWS']) ? $_POST['PWS'] : '';

$events = get_events();
if (!isset($events[$id])) {
    http_response_code(404);
    exit('赛事不存在');
}
$event = $events[$id];

// P1 由服务端生成，不信任客户端提交的值
$p1 = gen_p1($id);

if ($pws === $event['password']) {
    // 密码正确，自动提交隐藏表单，发出第二个请求包加载成绩页面
    $items = get_event_items($id);
    $firstItemID = $items[0] ?? 0;
    ?>
<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>成绩查询 - <?= htmlspecialchars($event['name']) ?></title>
<style>
body{font-family:-apple-system,"Microsoft YaHei",sans-serif;background:#f5f6f8;color:#333;margin:0;}
.top{background:#1f6feb;color:#fff;padding:14px 24px;} .top a{color:#e8f0fe;text-decoration:none;margin-right:16px;}
.container{max-width:600px;margin:40px auto;padding:0 16px;text-align:center;}
.card{background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:30px;}
button{padding:8px 14px;border:none;border-radius:6px;background:#1f6feb;color:#fff;cursor:pointer;}
button:hover{background:#185abc;}
</style>
</head>
<body>
<div class="top"><a href="index.php">返回赛事列表</a> <b><?= htmlspecialchars($event['name']) ?> - 成绩查询</b></div>
<div class="container"><div class="card">
  <h1><?= htmlspecialchars($event['name']) ?></h1>
  <p>密码验证成功，正在加载成绩……</p>
  <form id="loadResult" action="LoadEventResultPublic_Jas.php" method="POST">
    <input type="hidden" name="ID" value="<?= $id ?>">
    <input type="hidden" name="P1" value="<?= htmlspecialchars($p1) ?>">
    <input type="hidden" name="EventItemID" value="<?= $firstItemID ?>">
    <noscript><button type="submit">查看成绩</button></noscript>
  </form>
</div></div>
<script>document.getElementById('loadResult').submit();</script>
</body>
</html>
    <?php
} else {
    // 密码错误（ID 与 P1 已随请求暴露）
    ?>
<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>密码错误</title>
<style>body{font-family:-apple-system,"Microsoft YaHei",sans-serif;background:#f5f6f8;color:#333;margin:0;}
.top{background:#1f6feb;color:#fff;padding:14px 24px;} .top a{color:#e8f0fe;text-decoration:none;margin-right:16px;}
.container{max-width:600px;margin:40px auto;padding:0 16px;text-align:center;}
.card{background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:30px;}</style>
</head>
<body>
<div class="top"><a href="index.php">返回赛事列表</a></div>
<div class="container"><div class="card">
  <h1>密码错误</h1>
  <p>该赛事的访问密码不正确，请重试。</p>
  <p><a href="index.php">返回赛事列表</a></p>
</div></div>
</body>
</html>
    <?php
}
