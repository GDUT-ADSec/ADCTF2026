<?php
/**
 * CTF 新生赛 Web 题：SSO 单点登录（实战向）
 *
 * 复现一个真实 SSO 端点中的反射型 XSS 漏洞。
 * 核心考点链路：目录扫描 -> 参数 fuzz -> WAF 绕过 -> app_id 反射型 XSS。
 *
 * 说明：以下代码仅为靶场复现用，故意保留了漏洞点（无过滤反射）。
 */

$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$path = rtrim($path, '/');
if ($path === '') {
    $path = '/';
}

switch ($path) {
    case '/':
        route_home();
        break;
    case '/sso':
        route_sso();
        break;
    case '/oauth2/authorize':
        route_authorize();
        break;
    case '/login':
        route_login();
        break;
    default:
        route_404();
        break;
}

/**
 * 首页：进入站点后直接跳转到登录页（与原漏洞行为一致）
 */
function route_home()
{
    header('Location: /login');
}

/**
 * /sso 核心漏洞端点
 *
 * 复现的真实行为：
 *   - 带 sign 参数        -> 回显 "请求错误"（模拟签名校验失败）
 *   - 带 scope / code 参数 -> 跳转登录页（模拟 OAuth 授权流程）
 *   - 不带 app_id         -> 302 跳转到 /oauth2/authorize（OAuth 授权入口）
 *   - 带 app_id           -> 无过滤拼接回显 "应用{app_id}未配置"（反射型 XSS）
 */
function route_sso()
{
    // sign：模拟签名校验，任何 sign 都判定为非法
    if (isset($_GET['sign'])) {
        http_response_code(400);
        header('Content-Type: text/html; charset=utf-8');
        echo '请求错误';
        return;
    }

    // scope / code：触发 OAuth 授权流程，跳转登录页
    if (isset($_GET['scope']) || isset($_GET['code'])) {
        header('Location: /login');
        return;
    }

    // 缺少 app_id：跳转 OAuth 授权入口
    if (!isset($_GET['app_id'])) {
        $redirect_uri = urlencode('http://' . $_SERVER['HTTP_HOST'] . '/sso');
        header(
            'Location: /oauth2/authorize?scope=base&response_type=code'
            . '&redirect_uri=' . $redirect_uri
            . '&app_id=dosharesc'
        );
        return;
    }

    // ===== 简易 WAF：拦截弹窗函数与括号 =====
    $app_id = $_GET['app_id'];
    if (waf_detect($app_id)) {
        http_response_code(403);
        header('Content-Type: text/html; charset=utf-8');
        echo '<!DOCTYPE html><html><head><meta charset="utf-8"><title>403</title></head><body>';
        echo '<h1>403 Forbidden</h1>';
        echo '<p>' . waf_block_msg() . '</p>';
        echo '</body></html>';
        return;
    }

    // 合法的默认 app_id：正常展示应用信息
    if ($app_id === 'dosharesc') {
        header('Content-Type: text/html; charset=utf-8');
        echo '<!DOCTYPE html><html><head><meta charset="utf-8"><title>应用信息</title></head><body>';
        echo '<p><a href="/login">前往登录</a></p>';
        echo '</body></html>';
        return;
    }

    // ===== 漏洞点：app_id 未做任何过滤，直接拼接进 HTML 回显 =====
    header('Content-Type: text/html; charset=utf-8');
    echo '<!DOCTYPE html><html><head><meta charset="utf-8"><title>SSO 配置</title></head><body>';
    echo '<p>应用' . $app_id . '未配置</p>';
    echo '</body></html>';
}

/**
 * 简易 WAF：不区分大小写匹配弹窗函数名，并过滤左右小括号
 */
function waf_detect($s)
{
    // 1. 禁止 alert / confirm / prompt（不区分大小写）
    if (preg_match('/(?:alert|confirm|prompt)/i', $s)) {
        return true;
    }

    // 2. 禁止圆括号
    if (strpos($s, '(') !== false || strpos($s, ')') !== false) {
        return true;
    }

    // 3. 禁止 img 与 on 同时出现（不区分大小写），拦截 <img onerror=...> 类事件注入
    if (preg_match('/img/i', $s) && preg_match('/on/i', $s)) {
        return true;
    }

    // 4. 禁止 eval（不区分大小写）
    if (preg_match('/eval/i', $s)) {
        return true;
    }

    return false;
}

/**
 * WAF 拦截提示：从自定义句子中随机挑一句
 */
function waf_block_msg()
{
    $msgs = array(
        '叶罗丽魔法：纯洁如冰雪，净化你肮脏的payload吧！',
        '叶罗丽魔法：宝剑，救赎你黑暗的poc吧！',
        '叶罗丽魔法：闪亮的防火墙美丽的光，一闪一闪照亮世间邪恶！',
        '叶罗丽魔法：古往今来，waf长河的力量！',
        "青史几行名姓，北邙无数荒丘。前人三血后人收，说甚龙争虎斗~",
        "千古少年黑客，一时多少嘉豪，龙争虎斗谩劬劳，落得一场谈笑~",
        "一壶浊酒喜相逢，古今ak事，都付笑谈中……",
    );
    return $msgs[array_rand($msgs)];
}

/**
 * /oauth2/authorize：OAuth 授权入口。
 * 登录前直接展示登录页，不做第二次跳转（保持与原漏洞一致：
 * redirect_uri 只在授权成功之后才会被使用，登录前不触发相关跳转）。
 */
function route_authorize()
{
    render_login_page('');
}

/**
 * /login：外观真实的登录页，但不实现真实认证。
 * 任何提交都返回通用错误，避免引入弱口令/注入等额外攻击面。
 */
function route_login()
{
    $error = '';
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        // 演示环境：不校验账号密码，统一返回通用错误
        $error = '用户名或密码错误';
    }
    render_login_page($error);
}

/**
 * 渲染登录页（供 /oauth2/authorize 和 /login 复用）
 */
function render_login_page($error)
{
    header('Content-Type: text/html; charset=utf-8');
    echo '<!DOCTYPE html><html><head><meta charset="utf-8"><title>统一认证 · 登录</title>';
    echo '<style>
        body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#f5f6f8;display:flex;align-items:center;justify-content:center;height:100vh;margin:0}
        .card{background:#fff;padding:36px 40px;border-radius:8px;box-shadow:0 2px 12px rgba(0,0,0,.08);width:320px}
        h1{font-size:20px;margin:0 0 4px}
        .sub{color:#888;font-size:13px;margin:0 0 24px}
        label{font-size:14px;color:#333}
        input{width:100%;box-sizing:border-box;margin:8px 0 16px;padding:9px 12px;border:1px solid #ddd;border-radius:4px;font-size:14px}
        button{width:100%;padding:10px;background:#2f6fed;color:#fff;border:none;border-radius:4px;font-size:14px;cursor:pointer}
        .err{color:#e5484d;font-size:13px;margin:12px 0 0;text-align:center}
        </style></head><body>';
    echo '<div class="card">';
    echo '<h1>统一认证平台</h1>';
    echo '<p class="sub">请使用企业账号登录</p>';
    echo '<form method="post" action="/login">';
    echo '<label>用户名</label><input type="text" name="username" placeholder="请输入用户名">';
    echo '<label>密码</label><input type="password" name="password" placeholder="请输入密码">';
    echo '<button type="submit">登 录</button>';
    echo '</form>';
    if ($error !== '') {
        echo '<p class="err">' . $error . '</p>';
    }
    echo '</div></body></html>';
}

/**
 * 404
 */
function route_404()
{
    http_response_code(404);
    header('Content-Type: text/html; charset=utf-8');
    echo '<!DOCTYPE html><html><head><meta charset="utf-8"><title>404</title></head><body>';
    echo '<h1>404 Not Found</h1>';
    echo '</body></html>';
}
