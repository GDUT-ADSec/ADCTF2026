<?php
require __DIR__ . '/config.php';
require_login();

$id          = isset($_POST['ID']) ? (int)$_POST['ID'] : 0;
$p1          = isset($_POST['P1']) ? $_POST['P1'] : '';
$eventItemID = isset($_POST['EventItemID']) ? (int)$_POST['EventItemID'] : 0;

// 漏洞点：只校验 P1 与 ID 是否匹配，不校验 Session/Cookie，也不校验赛事密码
if ($p1 !== gen_p1($id)) {
    http_response_code(403);
    exit('invalid token');
}

$results = get_results();
$item    = $results[$eventItemID] ?? null;

if (!$item || $item['event_id'] !== $id) {
    // 项目不存在或不属于该赛事：返回短包
    exit('not found');
}

// 项目存在：返回长包（完整成绩页面）
$events = get_events();
$eventName = $events[$id]['name'] ?? '未知赛事';
$itemName  = $item['records'][0]['item'] ?? ('项目 ' . $eventItemID);
?>
<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title><?= htmlspecialchars($eventName) ?> - 成绩</title>
<style>
body{font-family:-apple-system,"Microsoft YaHei",sans-serif;background:#f5f6f8;color:#333;margin:0;}
.top{background:#1f6feb;color:#fff;padding:14px 24px;} .top a{color:#e8f0fe;text-decoration:none;margin-right:16px;}
.container{max-width:800px;margin:24px auto;padding:0 16px;}
.card{background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:20px;margin-bottom:16px;}
table{width:100%;border-collapse:collapse;}
th,td{padding:10px;border-bottom:1px solid #eee;text-align:left;}
th{background:#f0f4fa;}
</style>
</head>
<body>
<div class="top"><a href="index.php">返回赛事列表</a> <b><?= htmlspecialchars($eventName) ?> - 成绩查询</b></div>
<div class="container">
  <h1><?= htmlspecialchars($eventName) ?></h1>
  <div class="card">
    <h2><?= htmlspecialchars($itemName) ?>（项目编号 <?= $eventItemID ?>）</h2>
    <table>
      <tr><th>名次</th><th>姓名</th><th>班级</th><th>项目</th><th>成绩</th></tr>
      <?php foreach ($item['records'] as $r): ?>
      <tr>
        <td><?= htmlspecialchars((string)$r['rank']) ?></td>
        <td><?= htmlspecialchars($r['name']) ?></td>
        <td><?= htmlspecialchars($r['class']) ?></td>
        <td><?= htmlspecialchars($r['item']) ?></td>
        <td><?= htmlspecialchars($r['score']) ?></td>
      </tr>
      <?php endforeach; ?>
    </table>
  </div>
</div>
</body>
</html>
