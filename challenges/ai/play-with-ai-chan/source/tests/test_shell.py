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


def test_vi_insert_mode_arrows_move_between_characters(tmp_path: Path):
    path = tmp_path / "f.txt"
    path.write_text("abcd\n", encoding="utf-8")
    editor = ViEditor(path)
    _type(editor, "i", "END")
    # Insert mode sits between characters: one past the last one is legal.
    assert (editor.row, editor.col) == (0, 4)
    _type(editor, "LEFT", "LEFT")
    assert (editor.row, editor.col) == (0, 2)
    _type(editor, "RIGHT")
    assert (editor.row, editor.col) == (0, 3)
    _type(editor, "X")
    assert editor.lines[0] == "abcXd"


def test_vi_insert_mode_arrows_clamp_at_edges(tmp_path: Path):
    path = tmp_path / "f.txt"
    path.write_text("abcdef\nxy\n", encoding="utf-8")
    editor = ViEditor(path)
    _type(editor, "i", "HOME")
    _type(editor, "LEFT", "UP")
    assert (editor.row, editor.col) == (0, 0)
    _type(editor, "END", "DOWN")
    # The column is kept but clamped to the shorter target line.
    assert (editor.row, editor.col) == (1, 2)


def test_vi_insert_mode_home_end_and_delete(tmp_path: Path):
    path = tmp_path / "f.txt"
    path.write_text("abcd\n", encoding="utf-8")
    editor = ViEditor(path)
    _type(editor, "i", "HOME", "DELETE")
    assert editor.lines[0] == "bcd"
    _type(editor, "END", "DELETE")  # at the end: pull the next line up (none here)
    assert editor.lines == ["bcd"]


def test_vi_normal_mode_arrows_and_delete(tmp_path: Path):
    path = tmp_path / "f.txt"
    path.write_text("abcd\nefgh\n", encoding="utf-8")
    editor = ViEditor(path)
    _type(editor, "RIGHT", "DOWN")
    assert (editor.row, editor.col) == (1, 1)
    _type(editor, "UP", "END", "HOME", "RIGHT", "DELETE")
    assert editor.lines[0] == "acd"
    _type(editor, "u")  # DELETE behaves like x and must be undoable
    assert editor.lines[0] == "abcd"


def test_read_key_maps_the_emitted_cursor_sequences(monkeypatch: pytest.MonkeyPatch):
    """Every encoding the browser sends must reach the editor as a token."""
    cases = {
        b"\x1b[A": "UP",
        b"\x1b[B": "DOWN",
        b"\x1b[C": "RIGHT",
        b"\x1b[D": "LEFT",
        b"\x1b[H": "HOME",
        b"\x1b[F": "END",
        b"\x1b[3~": "DELETE",
        b"\x1bOA": "UP",
        b"\x1bOB": "DOWN",
        b"\x1bOC": "RIGHT",
        b"\x1bOD": "LEFT",
        b"\x1bOH": "HOME",
        b"\x1bOF": "END",
    }
    for raw, expected in cases.items():
        feed = list(raw)

        def fake_read_byte(_fd, _timeout=None, _feed=feed):
            return bytes([_feed.pop(0)]) if _feed else b""

        monkeypatch.setattr(shell, "_PENDING", bytearray())
        monkeypatch.setattr(shell, "_read_byte", fake_read_byte)
        assert shell._read_key(0) == expected, raw


def test_prompt_fences_colour_codes_for_readline(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """readline must not count ANSI bytes as columns when redrawing a line."""
    root = tmp_path / "root"
    (root / "model").mkdir(parents=True)
    monkeypatch.setattr(shell, "ROOT", root)
    monkeypatch.setattr(shell, "CWD", root / "model")
    monkeypatch.setattr(shell, "readline", object())  # pretend it is imported

    text = prompt()
    assert "~/model" in text
    assert text.count("\x01") == text.count("\x02")
    assert text.count("\x01") == 4
    # Every escape sequence sits between a \001 and a \002.
    for chunk in text.split("\x01")[1:]:
        assert "\x02" in chunk


def test_prompt_omits_markers_without_readline(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Without readline the private markers would leak as control characters."""
    root = tmp_path / "root"
    root.mkdir()
    monkeypatch.setattr(shell, "ROOT", root)
    monkeypatch.setattr(shell, "CWD", root)
    monkeypatch.setattr(shell, "readline", None)

    text = prompt()
    assert "\x01" not in text and "\x02" not in text
    assert "USER" in text and "$" in text


def test_readline_redisplay_is_safe_without_readline(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(shell, "readline", None)
    shell._readline_redisplay()  # must not raise

    class Broken:
        def rl_on_new_line(self):  # pragma: no cover - always raises
            raise RuntimeError("boom")

    monkeypatch.setattr(shell, "readline", Broken())
    shell._readline_redisplay()  # must swallow the failure


def test_python3_subprocess_keeps_line_editing(monkeypatch):
    """-I is -E -s -P; the -P half disables the readline interactive hook."""
    seen = {}

    def fake_run(cmd, **_kwargs):
        seen["cmd"] = cmd

    monkeypatch.setattr(shell.subprocess, "run", fake_run)
    shell.cmd_python3(["script.py"])
    flags = seen["cmd"][1:-1]
    assert "-I" not in flags
    assert flags == ["-E", "-s"]
