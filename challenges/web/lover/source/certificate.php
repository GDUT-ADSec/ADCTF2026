<?php
require __DIR__ . '/config.php';
require_login();
$active = 'cert';

// 获奖记录（静态数据）
$certs = [
    ['student' => '张三', 'activity' => '春季田径运动会', 'award' => '100米 第一名', 'year' => 2024],
    ['student' => '李四', 'activity' => '春季田径运动会', 'award' => '跳远 第二名', 'year' => 2024],
    ['student' => '王五', 'activity' => '秋季篮球联赛', 'award' => '最佳球员', 'year' => 2024],
    ['student' => '赵六', 'activity' => '夏季游泳锦标赛', 'award' => '自由泳 第一名', 'year' => 2023],
    ['student' => '孙七', 'activity' => '羽毛球公开赛', 'award' => '男单 第三名', 'year' => 2024],
    ['student' => '周八', 'activity' => '排球邀请赛', 'award' => '最佳主攻手', 'year' => 2023],
];

$q = trim($_GET['q'] ?? '');
$list = $certs;
if ($q !== '') {
    $list = array_filter($list, function ($c) use ($q) {
        return strpos($c['student'], $q) !== false
            || strpos($c['activity'], $q) !== false
            || strpos($c['award'], $q) !== false;
    });
}

require __DIR__ . '/header.php';
?>
<div class="container">
  <h1>奖状系统</h1>
  <div class="card" style="display:flex; gap:12px; align-items:center; flex-wrap:wrap;">
    <a href="certificate.php">所有活动</a>
    <form method="GET" style="display:inline; flex:1; min-width:240px;">
      <input type="text" name="q" placeholder="模糊查找：姓名 / 活动 / 奖项" value="<?= htmlspecialchars($q) ?>" style="width:260px;">
      <button type="submit">查找</button>
    </form>
    <?php if (empty($current_user)): ?>
      <a href="login.php">登录</a>
    <?php else: ?>
      <span class="hint">已登录：<?= htmlspecialchars($current_user) ?></span>
    <?php endif; ?>
  </div>

  <div class="card">
    <table>
      <tr><th>姓名</th><th>活动</th><th>奖项</th><th>年份</th></tr>
      <?php foreach ($list as $c): ?>
      <tr>
        <td><?= htmlspecialchars($c['student']) ?></td>
        <td><?= htmlspecialchars($c['activity']) ?></td>
        <td><?= htmlspecialchars($c['award']) ?></td>
        <td><?= $c['year'] ?></td>
      </tr>
      <?php endforeach; ?>
      <?php if (empty($list)): ?>
      <tr><td colspan="4" style="text-align:center; color:#888;">未找到相关奖状</td></tr>
      <?php endif; ?>
    </table>
  </div>
</div>
<?php require __DIR__ . '/footer.php'; ?>
