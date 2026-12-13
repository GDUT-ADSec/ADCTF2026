<?php
/**
 * LabMS 实验室设备管理系统 - 数据迁移向导
 * 旧库升级时，迁移状态会临时保存在浏览器 cookie（init_state）里，
 * 下次访问时从 cookie 恢复配置并装配存储驱动。
 */
include_once __DIR__ . '/tools/Report.php';
include_once __DIR__ . '/tools/Input.php';
include_once __DIR__ . '/tools/Settings.php';
include_once __DIR__ . '/database/Driver.php';

if (!isset($_GET['initialize']) && file_exists(__DIR__ . '/config.inc.php')) {
    exit('系统已完成初始化，如需重新迁移请删除或重命名 config.inc.php。');
}

if (!empty($_GET) || !empty($_POST)) {
    if (empty($_SERVER['HTTP_REFERER'])) {
        exit;
    }
    if (strpos($_SERVER['HTTP_REFERER'], $_SERVER['HTTP_HOST']) === false) {
        exit;
    }
}

if (!empty($_POST)) {
    setcookie('init_state', base64_encode(serialize($_POST)), time() + 3600);
    exit('迁移状态已保存，请继续第二步。');
}

$state = false;
if (isset($_COOKIE['init_state'])) {
    $state = unserialize(base64_decode($_COOKIE['init_state']));
}

if (!is_array($state) || !isset($state['driver'], $state['prefix'])) {
    ?>
<!doctype html>
<html lang="zh">
<head>
    <meta charset="utf-8">
    <title>LabMS - 数据迁移向导</title>
    <style>
        body { font-family: sans-serif; margin: 4rem auto; max-width: 28rem; color: #333; }
        label { display: block; margin-top: 1rem; }
        input, select { width: 100%; padding: .4rem; margin-top: .3rem; }
        button { margin-top: 1.5rem; padding: .6rem 2rem; }
    </style>
</head>
<body>
    <h2>数据迁移向导（第 1 步，共 3 步）</h2>
    <p>请填写旧系统的数据库连接信息，向导会把配置临时保存到浏览器，
       全部步骤完成前不要清除 cookie。</p>
    <form method="post" action="migrate.php?initialize=1">
        <label>存储驱动
            <select name="driver">
                <option value="mysql">MySQL</option>
                <option value="sqlite">SQLite</option>
            </select>
        </label>
        <label>数据库地址
            <input type="text" name="host" value="127.0.0.1">
        </label>
        <label>库名
            <input type="text" name="database" value="labms">
        </label>
        <label>用户名
            <input type="text" name="user" value="root">
        </label>
        <label>密码
            <input type="password" name="password">
        </label>
        <button type="submit">保存并继续</button>
    </form>
</body>
</html>
    <?php
    exit;
}

$db = new Driver($state['driver'], $state['prefix']);
