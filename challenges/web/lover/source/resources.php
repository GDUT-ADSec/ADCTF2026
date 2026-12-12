<?php
require __DIR__ . '/config.php';
require_login();
$active = 'res';
require __DIR__ . '/header.php';
?>
<div class="container">
  <h1>资源下载</h1>
  <div class="card">
    <ul>
      <li><a href="#">《校园体育赛事管理办法》</a></li>
      <li><a href="#">《运动员报名表（模板）》</a></li>
      <li><a href="#">《2024 年度赛程安排》</a></li>
      <li><a href="#">《成绩录入操作手册》</a></li>
      <li><a href="#">《奖状打印流程说明》</a></li>
    </ul>
    <p class="hint">部分资源仅限校内网络访问。</p>
  </div>
</div>
<?php require __DIR__ . '/footer.php'; ?>
