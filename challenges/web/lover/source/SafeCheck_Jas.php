<?php
require __DIR__ . '/config.php';
require_login();

$id    = isset($_POST['ID']) ? (int)$_POST['ID'] : 0;
$token = isset($_POST['Token']) ? $_POST['Token'] : '';

header('Content-Type: application/json; charset=utf-8');

$events = get_events();
if (!isset($events[$id])) {
    http_response_code(404);
    echo '{"error":"event not found"}';
    exit;
}

// 会话级 Token 校验：防止跨会话/直接构造请求获取 P1
if (!hash_equals($_SESSION['safe_token'][$id] ?? '', $token)) {
    http_response_code(403);
    echo '{"error":"invalid token"}';
    exit;
}

// 校验通过，下发该赛事的 P1，由前端填充到密码校验表单中
echo json_encode(['ID' => $id, 'P1' => gen_p1($id)], JSON_UNESCAPED_UNICODE);
