<?php
require __DIR__ . '/config.php';
require_login();
$active = 'events';

$events = get_events();

// 为每个赛事生成会话级 SafeCheck Token
foreach ($events as $eid => $e) {
    if (empty($_SESSION['safe_token'][$eid])) {
        $_SESSION['safe_token'][$eid] = bin2hex(random_bytes(16));
    }
}

// 筛选参数
$category = $_GET['category'] ?? '';
$level    = $_GET['level'] ?? '';
$year     = $_GET['year'] ?? '';
$city     = $_GET['city'] ?? '';
$keyword  = trim($_GET['keyword'] ?? '');

// 下拉可选值
$categories = array_values(array_unique(array_column($events, 'category')));
$levels     = array_values(array_unique(array_column($events, 'level')));
$years      = array_values(array_unique(array_column($events, 'year')));
$cities     = array_values(array_unique(array_column($events, 'city')));

// 过滤
$list = $events;
if ($category !== '') $list = array_filter($list, function ($e) use ($category) { return $e['category'] === $category; });
if ($level    !== '') $list = array_filter($list, function ($e) use ($level)    { return $e['level'] === $level; });
if ($year     !== '') $list = array_filter($list, function ($e) use ($year)     { return (string)$e['year'] === $year; });
if ($city     !== '') $list = array_filter($list, function ($e) use ($city)     { return $e['city'] === $city; });
if ($keyword  !== '') $list = array_filter($list, function ($e) use ($keyword)  { return strpos($e['name'], $keyword) !== false; });

require __DIR__ . '/header.php';
?>
<div class="container">
  <h1>赛事</h1>
  <p class="hint">浏览各类校园赛事，点击「查看成绩」进入对应赛事的成绩查询。</p>

  <form method="GET" class="card" style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
    <select name="category">
      <option value="">全部项目</option>
      <?php foreach ($categories as $c): ?>
        <option value="<?= htmlspecialchars($c) ?>" <?= $category === $c ? 'selected' : '' ?>><?= htmlspecialchars($c) ?></option>
      <?php endforeach; ?>
    </select>
    <select name="level">
      <option value="">全部级别</option>
      <?php foreach ($levels as $l): ?>
        <option value="<?= htmlspecialchars($l) ?>" <?= $level === $l ? 'selected' : '' ?>><?= htmlspecialchars($l) ?></option>
      <?php endforeach; ?>
    </select>
    <select name="year">
      <option value="">全部年份</option>
      <?php foreach ($years as $y): ?>
        <option value="<?= $y ?>" <?= $year === (string)$y ? 'selected' : '' ?>><?= $y ?></option>
      <?php endforeach; ?>
    </select>
    <select name="city">
      <option value="">全部城市</option>
      <?php foreach ($cities as $c): ?>
        <option value="<?= htmlspecialchars($c) ?>" <?= $city === $c ? 'selected' : '' ?>><?= htmlspecialchars($c) ?></option>
      <?php endforeach; ?>
    </select>
    <input type="text" name="keyword" placeholder="关键词搜索赛事名称" value="<?= htmlspecialchars($keyword) ?>">
    <button type="submit">筛选</button>
    <a href="index.php" class="btn-plain" style="padding:7px 10px; border-radius:6px; text-decoration:none;">重置</a>
  </form>

  <div class="card">
    <table>
      <tr><th>赛事名称</th><th>项目</th><th>级别</th><th>年份</th><th>城市</th><th>操作</th></tr>
      <?php foreach ($list as $id => $e): ?>
      <tr>
        <td><?= htmlspecialchars($e['name']) ?></td>
        <td><?= htmlspecialchars($e['category']) ?></td>
        <td><?= htmlspecialchars($e['level']) ?></td>
        <td><?= $e['year'] ?></td>
        <td><?= htmlspecialchars($e['city']) ?></td>
        <td>
          <form action="CheckPSW_Reg_OL_Res_Jas.php" method="POST" class="psw-form" style="display:inline;">
            <input type="hidden" name="ID" value="<?= $id ?>">
            <input type="hidden" name="Key" value="1">
            <input type="hidden" name="P1" value="">
            <input type="hidden" name="Token" value="<?= $_SESSION['safe_token'][$id] ?>">
            <input type="password" name="PWS" placeholder="访问密码" style="width:110px;">
            <button type="submit">查看成绩</button>
          </form>
        </td>
      </tr>
      <?php endforeach; ?>
      <?php if (empty($list)): ?>
      <tr><td colspan="6" style="text-align:center; color:#888;">没有符合条件的赛事</td></tr>
      <?php endif; ?>
    </table>
  </div>
</div>
<script>
// 提交密码前，先请求 SafeCheck_Jas.php 换取 P1，再填入表单提交
document.querySelectorAll('.psw-form').forEach(function (f) {
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var fd = new FormData();
    fd.append('Key', f.elements['Key'].value);
    fd.append('ID', f.elements['ID'].value);
    fd.append('Token', f.elements['Token'].value);
    fetch('SafeCheck_Jas.php', { method: 'POST', body: fd })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d.P1) {
          f.elements['P1'].value = d.P1;
          f.submit();
        } else {
          alert(d.error || '安全校验失败');
        }
      });
  });
});
</script>
<?php require __DIR__ . '/footer.php'; ?>
