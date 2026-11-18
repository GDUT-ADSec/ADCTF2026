"""
进度数据的内存存储
"""

from __future__ import annotations

import hashlib
import os
import time
from datetime import datetime, timezone
from threading import Lock
from typing import TypeAlias

from flask import Request
from pathlib import Path

from constants import MAX_UPLOAD_BYTES, MAX_UPLOADS, UPLOAD_DIR

# 相册的读写锁：ETag 校验与删除必须原子，否则并发删除会重复执行
_GALLERY_LOCK = Lock()


# 当前进度的数据结构 (已触发的状态码, fragments)
ProgressSnapshot: TypeAlias = tuple[list[int], dict[str, str]]



class ProgressStore:
    """
    一个容器有且仅有一个 ProgressStore 实例
    """

    def __init__(self, *, seqs: set[int], fragments: dict[str, str], maxSeq: int = 18) -> None:
        self.seqs: set[int] = seqs
        self.fragments: dict[str, str] = fragments
        self.maxSeq: int = maxSeq
        self.updated_at: float = 0.0

    def read(self) -> ProgressSnapshot:
        """读进度；返回拷贝，调用方改返回值不会污染存储。"""
        return sorted(self.seqs), dict(self.fragments)

    def addSeq(self, seq: int, fragment: str | None = None) -> bool:
        """新增已触发的状态码"""
        if not 1 <= seq <= self.maxSeq:
            raise ValueError(f"seq 必须在 1..{self.maxSeq} 之间")

        # 幂等
        if seq in self.seqs:
            return False

        self.seqs.add(seq)
        if fragment:
            self.fragments[str(seq)] = fragment
        self.updated_at = time.time()
        return True

    def clear(self, sid: str) -> bool:
        """清空当前进度"""
        self.seqs.clear()
        self.fragments.clear()
        self.updated_at = time.time()
        return True


class UploadedPhoto:
    """上传的照片"""

    def __init__(self, file, seq: int, data: bytes) -> None:
        self.seq: int = seq
        # 展示用的原始文件名，只进 JSON，不参与磁盘路径
        self.name: str = file.filename or ""
        # 磁盘上的文件名，同时用作 URL 末段
        self.filename: str = "upload-" + str(seq) + _suffixOf(file.filename, file.mimetype)
        self.mime: str = file.mimetype
        self.uploadTime: float = time.time()
        self.size: int = len(data)
        # ETag 由内容派生：同一张图永远同一个标签，用于 If-Match 强比较
        self.etag: str = '"' + hashlib.sha1(data).hexdigest()[:16] + '"'

    def toDict(self) -> dict:
        """`POST /api/gallery` 的 201 响应体，也是列表里的一条记录。"""
        return {
            "seq": self.seq,
            "code": 201,
            "name": self.name,
            "imageUrl": "/api/gallery/" + self.filename,
            "mime": self.mime,
            "size": self.size,
            "uploadedAt": datetime.fromtimestamp(
                self.uploadTime, tz=timezone.utc
            ).isoformat().replace("+00:00", "Z"),
            "fileName": self.filename,
            "etag": self.etag,
        }


# 后缀白名单：未知类型一律存成 .bin，避免把用户输入拼进路径
_SUFFIX_BY_MIME = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/gif": ".gif",
    "image/webp": ".webp",
    "image/bmp": ".bmp",
}
_ALLOWED_SUFFIXES = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp"}


def _suffixOf(filename: str | None, mimetype: str | None) -> str:
    suffix = Path(filename or "").suffix.lower()
    if suffix in _ALLOWED_SUFFIXES:
        return suffix
    return _SUFFIX_BY_MIME.get(mimetype or "", ".bin")


# (提示信息, HTTP 状态码, 成功时的记录)
UploadStatus: TypeAlias = tuple[str, int, UploadedPhoto | None]


class Gallery:
    """相册：内存记录 + 磁盘文件，容器级共享（不分 session）"""

    def __init__(self, gallery, maxSeq, maxUploads: int = MAX_UPLOADS) -> None:
        self.gallery: dict[int, UploadedPhoto] = gallery
        self.UPLOAD_DIR: Path = UPLOAD_DIR
        self.maxSeq: int = maxSeq
        self.maxUploads: int = maxUploads

    def upload(self, req: Request) -> UploadStatus:
        # 表单字段名与前端 galleryApi.ts 一致（image），兼容 file
        file = req.files.get("image") or req.files.get("file")
        if file is None:
            return ("未选择文件", 400, None)
        if not file.filename:
            return ("文件名为空", 400, None)
        if not (file.mimetype or "").startswith("image/"):
            return ("只支持图片", 415, None)
        if len(self.gallery) >= self.maxUploads:
            return (f"最多上传 {self.maxUploads} 张", 409, None)

        data = file.read()
        if len(data) > MAX_UPLOAD_BYTES:
            return (f"图片超过 {MAX_UPLOAD_BYTES} 字节上限", 400, None)

        # 确保上传目录存在
        os.makedirs(self.UPLOAD_DIR, exist_ok=True)

        with _GALLERY_LOCK:
            # 全局递增的序号（容器重启后重新从 UPLOAD_SEQ_START 开始）
            self.maxSeq += 1
            photo = UploadedPhoto(file, self.maxSeq, data)

            # 先落盘再登记，避免记录指向不存在的文件
            (self.UPLOAD_DIR / photo.filename).write_bytes(data)
            self.gallery[photo.seq] = photo

        return ("OK", 201, photo)

    def listing(self) -> list[dict]:
        """按序号升序返回全部上传记录。"""
        return [self.gallery[seq].toDict() for seq in sorted(self.gallery)]

    def get(self, filename: str) -> UploadedPhoto | None:
        """按磁盘文件名查找一张照片。"""
        return next((p for p in self.gallery.values() if p.filename == filename), None)

    def delete(self, filename: str, ifMatch: str | None) -> tuple[int, UploadedPhoto | None]:
        """删除一张照片，返回 (HTTP 状态码, 被删的照片)。

        404 表示资源不存在（优先判定），412 表示 `If-Match` 缺失或不匹配。
        """
        with _GALLERY_LOCK:
            photo = self.get(filename)
            if photo is None:
                return 404, None
            # If-Match 用强比较：W/"x" 不等于 "x"；* 表示任意现存表示
            tokens = [t.strip() for t in (ifMatch or "").split(",")]
            if "*" not in tokens and photo.etag not in tokens:
                return 412, None
            (self.UPLOAD_DIR / photo.filename).unlink(missing_ok=True)
            del self.gallery[photo.seq]
            return 200, photo
