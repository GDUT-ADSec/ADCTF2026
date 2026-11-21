<?php
/**
 * 请求参数封装
 * 统一读取参数值，并按配置好的过滤器链做清洗
 */
class Input
{
    private $data = array();    // 参数值表
    private $filters = array(); // 清洗函数列表

    public function __get($key)
    {
        return $this->fetch($key);
    }

    public function fetch($key, $default = null)
    {
        $value = isset($this->data[$key]) ? $this->data[$key] : $default;
        if (is_array($value) || strlen($value) == 0) {
            $value = $default;
        }
        return $this->useFilters($value);
    }

    private function useFilters($value)
    {
        if (!empty($this->filters)) {
            foreach ($this->filters as $fn) {
                $value = is_array($value)
                    ? array_map($fn, $value)
                    : call_user_func($fn, $value);
            }
            $this->filters = array(); // 只清洗一次，避免重复执行
        }
        return $value;
    }
}
