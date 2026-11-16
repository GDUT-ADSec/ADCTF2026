"""全局常量"""
import os
from pathlib import Path
from threading import Lock
from collections import deque

# backend/src/app.py -> backend/src -> backend -> 仓库根
_REPO_ROOT = Path(__file__).resolve().parents[2]

# 静态资源目录
DIST_DIR = Path(
    os.environ.get("CHALLENGE_WEB_ROOT", _REPO_ROOT / "frontend" / "dist")
).resolve()

# 题目自带的受限原图目录（不入前端产物，只由 Flask 的 /static/00_雪峰.jpg 提供）
ASSETS_DIR = Path(
    os.environ.get("CHALLENGE_ASSETS_DIR", _REPO_ROOT / "backend" / "assets")
).resolve()

# 用户上传图片的路径
UPLOAD_DIR = Path(_REPO_ROOT / "backend" / "gallery")

# ---- Flag 与碎片 ----

TOTAL_FRAGMENTS = 18  # 碎片总数

# 本地开发用的假 flag（生产由平台通过 CHALLENGE_FLAG 注入）
_DEV_FLAG = "flag{dev_" + "0" * 32 + "}"


_FLAG_PREFIX = "flag{"
_FLAG_SUFFIX = "}"


def _splitFlag(flag: str, total: int) -> dict[int, str]:
    """把完整 flag 切开，保证第 1 份带完整 ``flag{``、最后一份带 ``}``。

    中间部分均分给 total 份（余数分给前面几份），前缀挂到第 1 份、后缀挂到最后一份，
    这样按序号拼接能无损还原，且任意一份单独看都不会是「半截花括号」。

    要求中间部分至少 total 个字符，否则中间会出现空碎片 —— 而
    `ProgressStore.addSeq` 会跳过空碎片，导致该序号永远拿不到内容。
    """
    if not (flag.startswith(_FLAG_PREFIX) and flag.endswith(_FLAG_SUFFIX)):
        raise ValueError(f"CHALLENGE_FLAG 必须以 {_FLAG_PREFIX} 开头、以 {_FLAG_SUFFIX} 结尾")

    inner = flag[len(_FLAG_PREFIX) : -len(_FLAG_SUFFIX)]
    if len(inner) < total:
        raise ValueError(
            f"CHALLENGE_FLAG 中间部分长度 {len(inner)} 小于碎片数 {total}，无法切分"
        )

    base, extra = divmod(len(inner), total)
    fragments: dict[int, str] = {}
    pos = 0
    for seq in range(1, total + 1):
        size = base + (1 if seq <= extra else 0)
        fragments[seq] = inner[pos : pos + size]
        pos += size

    fragments[1] = _FLAG_PREFIX + fragments[1]
    fragments[total] = fragments[total] + _FLAG_SUFFIX
    return fragments


CHALLENGE_FLAG = os.environ.get("CHALLENGE_FLAG", _DEV_FLAG)

if "CHALLENGE_FLAG" not in os.environ:
    print(f"[warn] CHALLENGE_FLAG 未设置，使用开发用假 flag：{CHALLENGE_FLAG}")

FRAGMENTS: dict[int, str] = _splitFlag(CHALLENGE_FLAG, TOTAL_FRAGMENTS)

MAX_UPLOAD_BYTES = 1024 * 1024 # 图片上传大小限制
MAX_UPLOADS = 10 # 图片上传数量限制

# 1s 内上传图片数量不超过 5
UPLOAD_WINDOW = 1.0
UPLOAD_LIMIT = 5
UPLOAD_COOLDOWN = 10.0

# 多线程相关
_LOCK = Lock()
_HITS: deque[float] = deque() # 滑动窗口里面放时间戳，用于记录最近 10s 的图片上传时间
_BLOCKED_UNTIL: float = 0.0

# 上传格子的序号从 21 开始（1~18 是状态码，19 是入口格）。
UPLOAD_SEQ_START = 20



from store import ProgressStore, Gallery

STORE = ProgressStore(
    seqs=set(), 
    fragments={}, 
    maxSeq=TOTAL_FRAGMENTS
    )

GALLERY = Gallery(
    gallery=dict(),
    maxSeq=UPLOAD_SEQ_START
)