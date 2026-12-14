<?php
// LabMS 实验室设备管理系统 - 门户首页
$version = '2.3.1';
$modules = array(
    array('title' => '管理后台', 'href' => 'admin/login.php', 'desc' => '设备台账、借用登记与权限管理'),
    array('title' => '数据迁移向导', 'href' => 'migrate.php', 'desc' => '从旧版本系统导入设备与人员数据'),
);
?>
<!doctype html>
<html lang="zh">
<head>
    <meta charset="utf-8">
    <title>LabMS - 实验室设备管理系统</title>
    <style>
        * { box-sizing: border-box; }
        body { font-family: sans-serif; margin: 0; color: #333; background: #f5f6f8; }
        header { background: #2f3b52; color: #fff; padding: 1.2rem 2rem; }
        header h1 { margin: 0; font-size: 1.3rem; font-weight: 500; }
        header span { color: #9aa6bd; font-size: .85rem; margin-left: .6rem; }
        main { max-width: 52rem; margin: 3rem auto; padding: 0 1.5rem; }
        .intro { color: #666; line-height: 1.7; margin-bottom: 2rem; }
        .grid { display: flex; gap: 1.2rem; flex-wrap: wrap; }
        .card { flex: 1 1 16rem; background: #fff; border: 1px solid #e3e6ea; border-radius: 6px;
                padding: 1.2rem 1.4rem; text-decoration: none; color: inherit; display: block; }
        .card:hover { border-color: #7a8bab; box-shadow: 0 2px 8px rgba(47, 59, 82, .08); }
        .card h2 { margin: 0 0 .5rem; font-size: 1rem; color: #2f3b52; }
        .card p { margin: 0; font-size: .875rem; color: #777; line-height: 1.6; }
        footer { text-align: center; color: #9aa6bd; font-size: .8rem; padding: 2rem 0 3rem; }
    </style>
</head>
<body>
    <header>
        <h1>LabMS 实验室设备管理系统<span>v<?php echo $version; ?></span></h1>
    </header>
    <main>
        <p class="intro">
            本系统用于实验室设备台账、借用登记与人员权限的日常管理。
            当前版本已完成数据迁移，处于维护状态，部分功能暂未开放。
        </p>
        <div class="grid">
            <?php foreach ($modules as $m): ?>
                <a class="card" href="<?php echo htmlspecialchars($m['href']); ?>">
                    <h2><?php echo htmlspecialchars($m['title']); ?></h2>
                    <p><?php echo htmlspecialchars($m['desc']); ?></p>
                </a>
            <?php endforeach; ?>
        </div>
    </main>
    <footer>LabMS &copy; 2026 实验室设备管理平台 · 校内使用</footer>
</body>
</html>
