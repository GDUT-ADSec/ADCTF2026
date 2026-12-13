<?php
/**
 * 存储驱动装配
 * 根据迁移状态里的驱动名拼出适配器类名并实例化
 */
class Driver
{
    private $driverName;      // 驱动名，如 mysql
    private $prefix;           // 表前缀
    private $options = array();
    private $instance;         // 实际的适配器实例

    public function __construct($driverName, $prefix = 'lab_')
    {
        $this->driverName = $driverName;
        $this->prefix = $prefix;

        $class = 'Adapter_' . $driverName; 
        try {
            $this->instance = new $class();
        } catch (Throwable $e) {
            exit('不支持的存储驱动。');
        }
    }
}
