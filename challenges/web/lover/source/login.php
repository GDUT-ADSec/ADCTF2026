<?php
require __DIR__ . '/config.php';
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $users  = get_users();
    $action = $_POST['action'] ?? '';

    if ($action === 'login') {
        $u = trim($_POST['username'] ?? '');
        $p = $_POST['password'] ?? '';
        if (isset($users[$u]) && password_verify($p, $users[$u]['password'])) {
            $_SESSION['user'] = $u;
            header('Location: login.php');
            exit;
        }
        $error = '用户名或密码错误';
    } elseif ($action === 'register') {
        $u     = trim($_POST['username'] ?? '');
        $p     = $_POST['password'] ?? '';
        $email = trim($_POST['email'] ?? '');
        if ($u === '' || $p === '') {
            $error = '用户名和密码不能为空';
        } elseif (isset($users[$u])) {
            $error = '用户名已存在';
        } else {
            $users[$u] = [
                'username' => $u,
                'password' => password_hash($p, PASSWORD_DEFAULT),
                'email'    => $email,
                'role'     => 'user',
            ];
            save_users($users);
            $_SESSION['user'] = $u;
            header('Location: login.php');
            exit;
        }
    }
}

$current_user = $_SESSION['user'] ?? null;
$users = get_users();
$role  = $current_user ? ($users[$current_user]['role'] ?? 'user') : '';

$active = 'login';
require __DIR__ . '/header.php';
?>
<div class="container" style="max-width:480px;">
  <h1>登录 / 注册</h1>
  <?php if ($current_user): ?>
    <div class="card">
      <h2>欢迎回来，<?= htmlspecialchars($current_user) ?><?= $role === 'admin' ? '（管理员）' : '' ?></h2>
      <?php if ($role === 'admin'): ?>
        <p>管理员面板正在维护中，敬请期待。</p>
      <?php else: ?>
        <p>你已成功登录，可前往「赛事」「奖状系统」使用相关功能。</p>
      <?php endif; ?>
      <p><a href="logout.php">退出登录</a></p>
    </div>
  <?php else: ?>
    <div class="card">
      <h2>登录</h2>
      <?php if ($error): ?><p style="color:#c00;"><?= htmlspecialchars($error) ?></p><?php endif; ?>
      <form method="POST">
        <input type="hidden" name="action" value="login">
        <p><input type="text" name="username" placeholder="用户名" style="width:100%;"></p>
        <p><input type="password" name="password" placeholder="密码" style="width:100%;"></p>
        <p><button type="submit" style="width:100%;">登录</button></p>
        <p class="hint"><a href="login.php?forgot=1">忘记密码？</a></p>
      </form>
    </div>

    <div class="card">
      <h2>注册</h2>
      <form method="POST">
        <input type="hidden" name="action" value="register">
        <p><input type="text" name="username" placeholder="用户名" style="width:100%;"></p>
        <p><input type="password" name="password" placeholder="密码" style="width:100%;"></p>
        <p><input type="text" name="email" placeholder="邮箱（选填）" style="width:100%;"></p>
        <p><button type="submit" style="width:100%;">注册</button></p>
      </form>
    </div>

    <?php if (isset($_GET['forgot'])): ?>
    <div class="card">
      <h2>忘记密码</h2>
      <p>请联系教务处信息科老师协助重置密码。</p>
    </div>
    <?php endif; ?>
  <?php endif; ?>
</div>
<?php require __DIR__ . '/footer.php'; ?>
