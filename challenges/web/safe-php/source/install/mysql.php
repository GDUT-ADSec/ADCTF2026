<?php
/**
 * 部署辅助脚本（人工执行，Web 流程不会走到这里）
 * 按 config.inc.php 里的环境变量连接数据库，用于导入 platform.sql
 */
function db_connect()
{
    require_once __DIR__ . '/../config.inc.php';

    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=utf8',
        $_ZYC['db_server'],
        $_ZYC['db_port'],
        $_ZYC['db_database']
    );
    return new PDO($dsn, $_ZYC['db_user'], $_ZYC['db_password']);
}
