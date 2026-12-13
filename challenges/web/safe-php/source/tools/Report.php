<?php
/**
 * 设备清单导出模块
 * 把查询到的设备记录渲染成 CSV 文本，供后台"导出清单"功能使用
 */
class Report
{
    private $title;          // 报表标题
    private $rows = array(); // 待导出的设备记录

    public function __toString()
    {
        $out = $this->title . "\n";
        foreach ($this->rows as $row) {
            $out .= $row['id'] . ',' . $row['name'] . ',' . $row['owner']->nickname . "\n";
        }
        return $out;
    }
}
