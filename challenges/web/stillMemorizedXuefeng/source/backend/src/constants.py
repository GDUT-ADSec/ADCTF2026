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

# 用户上传图片的路径
UPLOAD_DIR = Path(_REPO_ROOT / "backend" / "gallery")

TOTAL_FRAGMENTS = 18 # 碎片总数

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