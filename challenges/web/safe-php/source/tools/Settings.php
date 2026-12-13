<?php
/**
 * 系统配置快照
 * 调试模式下把当前配置原样输出，方便对比线上/线下差异
 */
class Settings
{
    private $data;

    public function __toString()
    {
        return serialize($this->data);
    }
}
