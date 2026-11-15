# 中国雪山图片素材说明

全部图片来自 [Wikimedia Commons](https://commons.wikimedia.org/)（自由许可：CC0 / CC BY / CC BY-SA / 公有领域），可商用、可再分发，但 **CC BY / CC BY-SA 需要署名并注明许可**，署名信息见下表。

## 目录

| 目录 | 内容 |
| --- | --- |
| `tmp/` | 原始高清图，命名 `<序号>_<名称>_<海拔>.jpg`，每张 ≥ 1920×1080 |
| `frontend/src/assets/` | 压缩版，同名同格式，每张 ≤ 100 KB |
| `tmp/_manifest.json` | 每张图的 Commons 文件名 / 许可 / 原始分辨率 / 来源页 |
| `scripts/` | 抓取（`fetch_peaks.py`）、整理（`build_tmp.py`）、压缩（`build_assets.py`）脚本 |

命名规则：`<序号>_<名称>_<海拔高度>.<后缀>`，按海拔从高到低排列。

## 名单（按海拔降序）

| # | 山峰 | 海拔(m) | tmp 原图分辨率 | Commons 文件 | 许可 |
|---|------|--------|---------------|--------------|------|
| 01 | 珠穆朗玛峰 | 8848 | 1920×1280 | Everest base camp (EBC).jpg | CC BY-SA 4.0 |
| 02 | 乔戈里峰 | 8611 | 1920×1607 | K2 day.jpg | CC BY-SA 3.0 |
| 03 | 洛子峰 | 8516 | 1920×1280 | Nuptse and Lhotse reflection.jpg | CC BY-SA 4.0 |
| 04 | 马卡鲁峰 | 8481 | 1920×1440 | Makalu and Chamlang.jpg | CC BY-SA 2.0 |
| 05 | 卓奥友峰 | 8201 | 1920×1280 | Friendship Highway-222-Lalung La to Shelkar-Cho Oyu-2014-gje.jpg | CC BY-SA 4.0 |
| 06 | 希夏邦马峰 | 8013 | 1920×1275 | SHISHA PANGMA - panoramio.jpg | CC BY 3.0 |
| 07 | 南迦巴瓦峰 | 7782 | 1920×1080 | Namcha Barwa, Tibet.jpg | CC BY-SA 4.0 |
| 08 | 贡嘎山 | 7508 | 1920×1200 | 金色贡嘎 - Golden Mountains - 2012.10 - panoramio.jpg | CC BY 3.0 |
| 09 | 慕士塔格峰 | 7546 | 1920×1440 | Muztagh Ata viewed from Karakoram Highway.jpg | CC BY-SA 4.0 |
| 10 | 托木尔峰 | 7439 | 1920×1280 | Jengish Chokusu ... Golden Hour.jpg | CC BY-SA 4.0 |
| 11 | 公格尔峰 | 7649 | 1920×1080 | 公格尔山 - Kongur Tagh - 2015.04 - panoramio.jpg | CC BY 3.0 |
| 12 | 梅里雪山 | 6740 | 1920×1440 | Meili Snow Mountain at Dusk.jpg | CC BY 2.0 |
| 13 | 冈仁波齐 | 6638 | 1920×1273 | 2005 Chortens and Kailash High reso.jpg | CC BY-SA 4.0 |
| 14 | 宁金抗沙峰 | 7191 | 1920×1276 | Noijin Kangsang from south-west.jpg | CC BY-SA 2.0 |
| 15 | 四姑娘山 | 6250 | 1920×1275 | Yaomei Feng Northface.JPG | CC BY-SA 3.0 de |
| 16 | 格聂神山 | 6204 | 1920×1280 | Mount Genyen 2014.09.16 10-27-17.jpg | CC BY-SA 4.0 |
| 17 | 四姑娘山 | 6250 | 1920×1275 | Yaomei Feng Northface.JPG | CC BY-SA 3.0 de |
| 18 | 雪宝顶 | 5588 | 1920×1275 | On the way to the summit of Mt Xuebaoding.jpg | CC BY 4.0 |
| 19 | 玉龙雪山 | 5596 | 1920×1280 | Jade Dragon Snow Mountain (50830457312).jpg | CC BY-SA 2.0 |
| 20 | 哈巴雪山 | 5396 | 1920×1440 | Haba Mountain.JPG | 公有领域 |

> 注：第 15 与第 17 项为同一拍摄对象（四姑娘山幺妹峰，资料站点未提供第二张达到 1920×1080 的四姑娘山照片），如需更换可参考"替换流程"。
> 宁金抗沙峰（7191 m）用于替换阿尼玛卿：Commons 仅有流媒体画质的阿尼玛卿照片，无法满足 1920×1080。

## 压缩参数（frontend/src/assets）

* 等比中心裁切为 16:9 画幅（不拉伸变形）
* 分辨率阶梯 1920 → 1600 → 1440 宽，取"能在 100 KB 内达到最高 JPEG 质量"的档位
* 全彩 RGB（未转灰度）、渐进式 JPEG、4:2:0 子采样；`subsampling` 更优时使用 4:4:4
* 全部 20 张均 ≤ 100 KB（实测 92.8 KB – 99.4 KB）

> 说明：1920×1080 的相片用 JPEG 压到 100 KB 以内通常只相当于 q≈20 的画质（明显块状），因此多数图片采用 1440×810（仍为 16:9 高清画幅）以保留更多细节与色彩；个别本身平滑的图片保持 1920×1080。

## 替换 / 重做某一张

```powershell
$py = "C:\Users\huarun\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe"
& $py scripts\pick_file.py 15 "File:你的Commons文件名.jpg"   # 抓取指定文件并登记
& $py scripts\build_tmp.py                                  # 校验分辨率并同步到 tmp/
& $py scripts\build_assets.py                               # 重新压缩到 frontend/src/assets
```

`pick_file.py` 只会接受 ≥1920×1080 的文件（`fetch_peaks.py` 则会自动搜索、打分并挑选）。
