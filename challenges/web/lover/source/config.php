<?php
/**
 * 校园赛事信息平台 - 数据与公共函数
 */

// 生成赛事访问 token（P1）
function gen_p1($id) {
    return md5('campus_secret_' . $id);
}

// 从环境变量 FLAG 读取 flag（部署时通过 -e FLAG=xxx 注入）
function get_flag() {
    $flag = getenv('FLAG');
    return ($flag !== false && $flag !== '') ? $flag : 'flag{change_me}';
}

// 登录校验：所有页面与接口均需登录后访问
function require_login() {
    if (session_status() === PHP_SESSION_NONE) {
        session_start();
    }
    if (empty($_SESSION['user'])) {
        header('Location: login.php');
        exit;
    }
}

// 赛事列表
function get_events() {
    return [
        3090 => ['name' => '春季田径运动会', 'category' => '田径',   'level' => '校级', 'year' => 2024, 'city' => '广州', 'password' => 'sport2024'],
        3091 => ['name' => '秋季篮球联赛',   'category' => '篮球',   'level' => '校级', 'year' => 2024, 'city' => '广州', 'password' => 'Xk9#mP2@vL5nQ8wRzT4y'],
        3092 => ['name' => '夏季游泳锦标赛', 'category' => '游泳',   'level' => '市级', 'year' => 2023, 'city' => '广州', 'password' => 'Sw3$bN7!kM5pQ2rT'],
        3093 => ['name' => '冬季足球联赛',   'category' => '足球',   'level' => '校级', 'year' => 2023, 'city' => '深圳', 'password' => 'Zq8@xW4#cV6bN9mK'],
        3094 => ['name' => '羽毛球公开赛',   'category' => '羽毛球', 'level' => '省级', 'year' => 2024, 'city' => '深圳', 'password' => 'Yf5$tG2!jH8kL4pQ'],
        3095 => ['name' => '乒乓球友谊赛',   'category' => '乒乓球', 'level' => '校级', 'year' => 2022, 'city' => '珠海', 'password' => 'Wd7@rT3#eR6yU9iO'],
        3096 => ['name' => '排球邀请赛',     'category' => '排球',   'level' => '市级', 'year' => 2023, 'city' => '佛山', 'password' => 'Vu2$pA5!sD9fG3hJ'],
        3097 => ['name' => '秋季田径运动会', 'category' => '田径',   'level' => '校级', 'year' => 2023, 'city' => '广州', 'password' => 'Tq4@zX6#cV2bN8mK'],
        3098 => ['name' => '春季篮球联赛',   'category' => '篮球',   'level' => '校级', 'year' => 2023, 'city' => '东莞', 'password' => 'Re8$wQ1!kJ7hL5pZ'],
    ];
}

// 成绩数据：EventItemID => ['event_id' => 赛事ID, 'records' => 成绩列表]
function get_results() {
    $results = [];

    // 春季田径运动会（3090）：3 个项目，真实成绩，用于引导选手理解系统
    $results[92899] = ['event_id' => 3090, 'records' => [
        ['name' => '张三', 'class' => '高一(1)班', 'item' => '100米', 'score' => '12.34', 'rank' => 1],
        ['name' => '李四', 'class' => '高一(2)班', 'item' => '100米', 'score' => '12.89', 'rank' => 2],
        ['name' => '王五', 'class' => '高一(3)班', 'item' => '100米', 'score' => '13.01', 'rank' => 3],
    ]];
    $results[92900] = ['event_id' => 3090, 'records' => [
        ['name' => '赵六', 'class' => '高二(1)班', 'item' => '跳远', 'score' => '5.67', 'rank' => 1],
        ['name' => '孙七', 'class' => '高二(2)班', 'item' => '跳远', 'score' => '5.21', 'rank' => 2],
    ]];
    $results[92901] = ['event_id' => 3090, 'records' => [
        ['name' => '周八', 'class' => '高三(1)班', 'item' => '铅球', 'score' => '10.20', 'rank' => 1],
    ]];

    // 秋季篮球联赛（3091）：20 个项目 EventItemID 92902~92921，flag 藏在 92919
    for ($i = 0; $i < 20; $i++) {
        $eid = 92902 + $i;
        $results[$eid] = ['event_id' => 3091, 'records' => [
            ['name' => '球员' . ($i + 1) . 'A', 'class' => '高一(' . ($i % 10 + 1) . ')班', 'item' => '小组赛第' . ($i + 1) . '场', 'score' => (80 + $i) . ' - ' . (70 + $i), 'rank' => 1],
            ['name' => '球员' . ($i + 1) . 'B', 'class' => '高一(' . ($i % 10 + 1) . ')班', 'item' => '小组赛第' . ($i + 1) . '场', 'score' => (75 + $i) . ' - ' . (60 + $i), 'rank' => 2],
        ]];
    }
    // flag 藏在 92919（秋季篮球联赛第 18 个项目）
    $results[92919]['records'][] = [
        'name'  => '小美',
        'class' => '保密',
        'item'  => '篮球',
        'score' => get_flag(),
        'rank'  => 0,
    ];

    // 其他赛事：各 2 个项目（EventItemID 自 92922 起连续分配）
    $others = [3092, 3093, 3094, 3095, 3096, 3097, 3098];
    $eid = 92922;
    foreach ($others as $evid) {
        for ($j = 0; $j < 2; $j++) {
            $results[$eid] = ['event_id' => $evid, 'records' => [
                ['name' => '运动员' . $evid . '-' . ($j + 1), 'class' => '高二(1)班', 'item' => '比赛项目' . ($j + 1), 'score' => sprintf('%.2f', 12 + $evid % 100 + $j), 'rank' => 1],
            ]];
            $eid++;
        }
    }

    return $results;
}

// 获取某赛事的所有 EventItemID
function get_event_items($event_id) {
    $items = [];
    foreach (get_results() as $eid => $r) {
        if ($r['event_id'] == $event_id) {
            $items[] = $eid;
        }
    }
    return $items;
}

// 用户数据（JSON 文件，首次访问自动初始化 admin 账户）
function get_users() {
    $dir  = __DIR__ . '/data';
    $file = $dir . '/users.json';
    if (!is_dir($dir)) {
        @mkdir($dir, 0777, true);
    }
    if (!file_exists($file)) {
        $users = [
            'admin' => [
                'username' => 'admin',
                'password' => password_hash('admin123', PASSWORD_DEFAULT),
                'email'    => 'admin@school.edu.cn',
                'role'     => 'admin',
            ],
        ];
        file_put_contents($file, json_encode($users, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
    }
    return json_decode(file_get_contents($file), true) ?: [];
}

function save_users($users) {
    $dir  = __DIR__ . '/data';
    if (!is_dir($dir)) {
        @mkdir($dir, 0777, true);
    }
    file_put_contents($dir . '/users.json', json_encode($users, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
}
