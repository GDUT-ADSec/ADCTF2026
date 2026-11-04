from __future__ import annotations

from pathlib import Path

import pytest

import app.shell as shell
from app.shell import ShellError, ViEditor, cmd_cd, prompt, safe_path


def _type(editor: ViEditor, *keys: str) -> None:
    for key in keys:
        editor.handle(key)


def test_vi_insert_and_write(tmp_path: Path):
    path = tmp_path / "solver.py"
    editor = ViEditor(path)
    _type(editor, "i", *"print(1)", "ESC", ":", "w", "q", "ENTER")
    assert not editor.running
    assert path.read_text(encoding="utf-8") == "print(1)\n"


def test_vi_appends_line_and_write_quit(tmp_path: Path):
    path = tmp_path / "notes.txt"
    path.write_text("one\ntwo\n", encoding="utf-8")
    editor = ViEditor(path)
    _type(editor, "G", "o", *"three", "ESC", ":", "w", "q", "ENTER")
    assert not editor.running
    assert path.read_text(encoding="utf-8") == "one\ntwo\nthree\n"


def test_vi_quit_refuses_unsaved_changes(tmp_path: Path):
    path = tmp_path / "notes.txt"
    path.write_text("one\n", encoding="utf-8")
    editor = ViEditor(path)
    _type(editor, "A", *"x", "ESC", ":", "q", "ENTER")
    assert editor.running
    assert "No write" in editor.message
    _type(editor, ":", "q", "!", "ENTER")
    assert not editor.running
    assert path.read_text(encoding="utf-8") == "one\n"


def test_vi_delete_line_and_undo(tmp_path: Path):
    path = tmp_path / "f.txt"
    path.write_text("a\nb\nc\n", encoding="utf-8")
    editor = ViEditor(path)
    _type(editor, "d", "d")
    assert editor.lines == ["b", "c"]
    _type(editor, "u")
    assert editor.lines == ["a", "b", "c"]


def test_vi_x_and_backspace(tmp_path: Path):
    path = tmp_path / "f.txt"
    path.write_text("abc\n", encoding="utf-8")
    editor = ViEditor(path)
    _type(editor, "l", "x")
    assert editor.lines == ["ac"]
    _type(editor, "A", "d", "BACKSPACE", "ESC", ":", "w", "q", "ENTER")
    assert path.read_text(encoding="utf-8") == "ac\n"


def test_vi_unknown_command_reports_error(tmp_path: Path):
    editor = ViEditor(tmp_path / "f.txt")
    _type(editor, ":", "z", "z", "ENTER")
    assert "Not an editor command" in editor.message
    assert editor.running


def test_cd_is_jailed_to_root(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    root = tmp_path / "root"
    (root / "sub").mkdir(parents=True)
    monkeypatch.setattr(shell, "ROOT", root)
    monkeypatch.setattr(shell, "CWD", root)

    cmd_cd(["sub"])
    assert shell.CWD == root / "sub"
    cmd_cd([".."])
    assert shell.CWD == root
    cmd_cd([".."] * 1)  # already at root: clamps instead of escaping
    assert shell.CWD == root
    cmd_cd(["~"])
    assert shell.CWD == root

    with pytest.raises(ShellError):
        cmd_cd(["nope"])


def test_safe_path_rejects_absolute_and_escape(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    root = tmp_path / "root"
    root.mkdir()
    monkeypatch.setattr(shell, "ROOT", root)
    monkeypatch.setattr(shell, "CWD", root)
    with pytest.raises(ShellError):
        safe_path("/etc/passwd")
    assert safe_path("~") == root
    assert safe_path(".") == root
    monkeypatch.setattr(shell, "CWD", root / "deep")
    (root / "deep").mkdir()
    assert safe_path("~") == root
    assert safe_path("~/sub") == root / "sub"


def test_prompt_shows_relative_cwd(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    root = tmp_path / "root"
    (root / "model").mkdir(parents=True)
    monkeypatch.setattr(shell, "ROOT", root)
    monkeypatch.setattr(shell, "CWD", root / "model")
    assert "~/model" in prompt()
