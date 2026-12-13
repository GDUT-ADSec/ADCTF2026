# 中国雪山图片素材说明

全部图片来自 [Wikimedia Commons](https://commons.wikimedia.org/)（自由许可：CC0 / CC BY / CC BY-SA / 公有领域），可商用、可再分发，但 **CC BY / CC BY-SA 需要署名并注明许可**，署名信息见下表。

## 目录

| 目录 | 内容 |
| --- | --- |
| `frontend/public/static/thumbnails/` | 构建产物里的低清图，每张 ≤ 10 KB |

命名规则：`<序号>_<英文名>_<海拔高度>.jpg`（**只用 ASCII 字符**，见 `CONTRIBUTING.md`），按海拔从高到低排列。
序号 `00` 固定是雪峰老师的照片（`00_xuefeng.jpg`），只作为 19 号入口格的缩略图；受限原图在 `backend/assets/`。

## 名单（按海拔降序）

| # | 文件名 | 山峰 | 海拔(m) | Commons 文件 | 许可 |
|---|--------|------|--------|--------------|------|
| 01 | `01_everest_8848.jpg` | 珠穆朗玛峰 | 8848 | Everest base camp (EBC).jpg | CC BY-SA 4.0 |
| 02 | `02_k2_8611.jpg` | 乔戈里峰 | 8611 | K2 day.jpg | CC BY-SA 3.0 |
| 03 | `03_lhotse_8516.jpg` | 洛子峰 | 8516 | Nuptse and Lhotse reflection.jpg | CC BY-SA 4.0 |
| 04 | `04_makalu_8481.jpg` | 马卡鲁峰 | 8481 | Makalu and Chamlang.jpg | CC BY-SA 2.0 |
| 05 | `05_cho_oyu_8201.jpg` | 卓奥友峰 | 8201 | Friendship Highway-222-Lalung La to Shelkar-Cho Oyu-2014-gje.jpg | CC BY-SA 4.0 |
| 06 | `06_shishapangma_8013.jpg` | 希夏邦马峰 | 8013 | SHISHA PANGMA - panoramio.jpg | CC BY 3.0 |
| 07 | `07_namcha_barwa_7782.jpg` | 南迦巴瓦峰 | 7782 | Namcha Barwa, Tibet.jpg | CC BY-SA 4.0 |
| 08 | `08_gongga_7508.jpg` | 贡嘎山 | 7508 | 金色贡嘎 - Golden Mountains - 2012.10 - panoramio.jpg | CC BY 3.0 |
| 09 | `09_muztagh_ata_7546.jpg` | 慕士塔格峰 | 7546 | Muztagh Ata viewed from Karakoram Highway.jpg | CC BY-SA 4.0 |
| 10 | `10_tomur_7439.jpg` | 托木尔峰 | 7439 | Jengish Chokusu ... Golden Hour.jpg | CC BY-SA 4.0 |
| 11 | `11_kongur_7649.jpg` | 公格尔峰 | 7649 | 公格尔山 - Kongur Tagh - 2015.04 - panoramio.jpg | CC BY 3.0 |
| 12 | `12_meili_6740.jpg` | 梅里雪山 | 6740 | Meili Snow Mountain at Dusk.jpg | CC BY 2.0 |
| 13 | `13_kailash_6638.jpg` | 冈仁波齐 | 6638 | 2005 Chortens and Kailash High reso.jpg | CC BY-SA 4.0 |
| 14 | `14_noijin_kangsang_7191.jpg` | 宁金抗沙峰 | 7191 | Noijin Kangsang from south-west.jpg | CC BY-SA 2.0 |
| 15 | `15_siguniang_6250.jpg` | 四姑娘山 | 6250 | Yaomei Feng Northface.JPG | CC BY-SA 3.0 de |
| 16 | `16_genyen_6204.jpg` | 格聂神山 | 6204 | Mount Genyen 2014.09.16 10-27-17.jpg | CC BY-SA 4.0 |
| 17 | `17_siguniang_6250.jpg` | 四姑娘山 | 6250 | Yaomei Feng Northface.JPG | CC BY-SA 3.0 de |
| 18 | `18_xuebaoding_5588.jpg` | 雪宝顶 | 5588 | On the way to the summit of Mt Xuebaoding.jpg | CC BY 4.0 |
| 19 | `19_jade_dragon_5596.jpg` | 玉龙雪山 | 5596 | Jade Dragon Snow Mountain (50830457312).jpg | CC BY-SA 2.0 |
| 20 | `20_haba_5396.jpg` | 哈巴雪山 | 5396 | Haba Mountain.JPG | 公有领域 |

> 注：第 15 与第 17 项为同一拍摄对象（四姑娘山幺妹峰，资料站点未提供第二张达到 1920×1080 的四姑娘山照片）。
> 宁金抗沙峰（7191 m）用于替换阿尼玛卿：Commons 仅有流媒体画质的阿尼玛卿照片，无法满足 1920×1080。
> 19 / 20 号图当前未被格子引用（18 个状态码只用 01~18），保留在 `thumbnails/` 里备用。

## 压缩参数

* 等比中心裁切为 16:9 画幅（不拉伸变形）
* 全彩 RGB（未转灰度）、渐进式 JPEG、4:2:0 子采样
* 产物全部 ≤ 10 KB（`frontend/public/static/thumbnails/` 合计约 190 KB）

## 替换 / 重做某一张

用任意图片工具裁切为 16:9、压到 10 KB 以内，按上表文件名替换 `frontend/public/static/thumbnails/` 下的文件；
若是 19 号入口格那张受限原图，还需同步替换 `backend/assets/00_xuefeng.jpg`。
