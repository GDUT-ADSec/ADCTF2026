from __future__ import annotations

import json
import os
import re
import resource
import select
import shlex
import struct
import subprocess
import sys
import termios
import urllib.error
import urllib.request
from pathlib import Path

# Importing readline switches :func:`input` from the dumb line reader to a real
# line editor: arrows, Home/End, Delete and history all work at the prompt.
# Without it every escape sequence the browser sends is echoed as literal
# "^[[D" text.  It is a stdlib module and a no-op when unavailable, so the
# shell keeps working on a Python built without it.
try:  # pragma: no cover - availability depends on the interpreter build
    import readline  # noqa: F401
except ImportError:  # pragma: no cover
    readline = None  # type: ignore[assignment]


ROOT = Path(os.environ.get("AICHAN_ROOT", ".")).resolve()
SID = os.environ.get("AICHAN_SID", "")
TOKEN = os.environ.get("AICHAN_TOKEN", "")
ASK_URL = os.environ.get("AICHAN_ASK_URL", "http://127.0.0.1:18080/internal/ask")
SUBMIT_URL = os.environ.get("AICHAN_SUBMIT_URL", "http://127.0.0.1:18080/internal/submit")
# Set by the gateway from settings.ai_enabled; drives the banner variant.
AI_ONLINE = os.environ.get("AICHAN_AI_ONLINE", "1").strip() != "0"

# Current working directory of this console.  Always inside ROOT: the jail in
# ``safe_path`` forbids absolute paths and any ``..`` that would escape ROOT.
CWD = ROOT

C_CYAN = "\033[38;5;51m"
C_DIM = "\033[38;5;244m"
C_AMBER = "\033[38;5;214m"
C_RED = "\033[38;5;203m"
C_GREEN = "\033[38;5;120m"
C_RESET = "\033[0m"
C_BOLD = "\033[1m"


class ShellError(Exception):
    pass


def safe_path(user_path: str | None) -> Path:
    """Resolve ``user_path`` against the current directory, jailed to ROOT.

    ``~`` means ROOT (the console home), absolute paths are rejected, and a
    ``..`` that would climb above ROOT is an error.
    """
    raw = (user_path or ".").strip()
    if not raw:
        raw = "."
    if raw == "~" or raw.startswith("~/"):
        # ``~`` is the console home, not the current directory.
        rest = raw[1:].lstrip("/")
        candidate = (ROOT / rest).resolve() if rest else ROOT
    else:
        if raw.startswith("/"):
            raise ShellError("absolute paths are not allowed; use workspace-relative paths")
        candidate = (CWD / raw).resolve()
    if candidate == ROOT:
        return candidate
    if ROOT not in candidate.parents:
        raise ShellError("path escapes workspace")
    return candidate


def prompt() -> str:
    rel = CWD.relative_to(ROOT)
    tail = "~" if str(rel) == "." else f"~/{rel.as_posix()}"
    # readline counts the ANSI bytes as printable columns unless they are fenced
    # with \001..\002, which makes it redraw a long command at the wrong offset.
    # The markers are readline-private, so only emit them when it is loaded.
    def wrap(seq: str) -> str:
        return f"\001{seq}\002" if readline is not None else seq

    return (
        f"{wrap(C_CYAN)}USER{wrap(C_RESET)}:"
        f"{wrap(C_CYAN)}{tail}{wrap(C_RESET)}$ "
    )


def read_text(path: Path, limit: int = 65536) -> str:
    if not path.exists() or not path.is_file():
        raise ShellError(f"not a file: {path.relative_to(ROOT)}")
    data = path.read_bytes()
    if len(data) > limit:
        raise ShellError(f"file too large (>{limit} bytes)")
    if b"\x00" in data:
        raise ShellError("binary file; try strings/xxd")
    return data.decode("utf-8", errors="replace")


def post_json(url: str, payload: dict) -> tuple[int, dict]:
    body = json.dumps(payload).encode()
    request = urllib.request.Request(
        url,
        data=body,
        headers={"Content-Type": "application/json", "X-AiChan-Token": TOKEN},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=90) as response:
            return response.status, json.loads(response.read().decode())
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode(errors="replace")
        try:
            data = json.loads(raw)
        except json.JSONDecodeError:
            data = {"ok": False, "error": raw[:500]}
        return exc.code, data
    except Exception as exc:  # noqa: BLE001
        return 0, {"ok": False, "error": f"control channel unavailable: {type(exc).__name__}"}


def print_banner() -> None:
    """Login banner.  AICHAN_AI_ONLINE=0 prints the offline variant."""
    print()
    print(f"{C_CYAN}{C_BOLD}Welcome to AIOS 4.1 LTS (standard_flash, rkk-lab build){C_RESET}")
    print()
    print(f"{C_DIM}* Support: aichan@kawasakikidou.top{C_RESET}")
    print()
    if AI_ONLINE:
        print(
            f"{C_CYAN}[Ai-Chan.aic]{C_RESET} Dear USER-San, hello! "
            "Is there anything you'd like to do with Ai-Chan?"
        )
        print(f"{C_CYAN}[Ai-Chan.aic]{C_RESET} Use 'ask' to talk. Type 'help' for commands.")
    else:
        print(f"{C_RED}[Ai-Chan.aic]{C_RESET} ...signal lost. Ai-Chan.aic is offline.")
        print(
            f"{C_RED}[Ai-Chan.aic]{C_RESET} Some features are limited. "
            "Check /aios/logs/ai-daemon.log."
        )
    print()
    print(f"{C_DIM}Communicate with your Admin if Ai-Chan is unavailable.{C_RESET}")
    print()


def print_exit_banner() -> None:
    print()
    print(f"{C_CYAN}[Ai-Chan.aic]{C_RESET} Goodbye, Dear!")
    print(f"{C_AMBER}[AIOS]{C_RESET} session terminated. Ai-Chan.aic link closed.")
    print(f"{C_DIM}Refresh the page to start a new session.{C_RESET}")
    print()


def cmd_help(_: list[str]) -> None:
    print(f"""{C_BOLD}commands{C_RESET}
  help                 this text
  ls [path]            list workspace
  cd [path]            change directory (~ = workspace root)
  vi <path>            edit a file (hjkl, i/a/o, x, dd, u, :w :q :wq :q!)
  cat <path>           read UTF-8 text
  file <path>          identify by magic
  strings <path>       printable runs >= 4
  xxd <path> [off] [len]  hex dump (max 4096 bytes)
  python3 [args...]    run Python in the workspace
  ask <question>       talk to Ai-Chan.aic (rate limited)
  ailog                show raw AI/log excerpts
  modelinfo            show AICW header (not anomaly location)
  submit <flag>        submit recovered flag
  clear                clear screen
  exit                 close console

{C_DIM}Hint: the AI can be confidently wrong. Logs and weights are independent evidence.{C_RESET}
""")


def cmd_ls(args: list[str]) -> None:
    path = safe_path(args[0] if args else ".")
    if not path.is_dir():
        raise ShellError("not a directory")
    for item in sorted(path.iterdir()):
        suffix = "/" if item.is_dir() else ""
        color = C_CYAN if item.is_dir() else ""
        size = "" if item.is_dir() else f"{item.stat().st_size:>9}"
        print(f"{color}{item.name}{suffix}{C_RESET} {C_DIM}{size}{C_RESET}")


def cmd_cd(args: list[str]) -> None:
    global CWD
    target = args[0] if args else "~"
    try:
        path = safe_path(target)
    except ShellError:
        # ``cd ..`` above the home clamps at the home, like a jailed shell.
        candidate = (CWD / target).resolve()
        if candidate == ROOT or ROOT in candidate.parents or candidate in ROOT.parents:
            CWD = ROOT
            return
        raise
    if not path.is_dir():
        raise ShellError(f"not a directory: {target}")
    CWD = path


def cmd_cat(args: list[str]) -> None:
    if not args:
        raise ShellError("usage: cat <path>")
    print(read_text(safe_path(args[0])))


def cmd_file(args: list[str]) -> None:
    if not args:
        raise ShellError("usage: file <path>")
    path = safe_path(args[0])
    if not path.exists():
        raise ShellError("no such file")
    data = path.read_bytes()[:64]
    if data[:4] == b"AICW":
        result = "Ai-Chan AICW v1 model weights (float32 tensors)"
    elif data[:4] == b"AICR":
        result = "Ai-Chan AIC-R1 encrypted recovery envelope"
    elif data.startswith(b"\x89PNG"):
        result = "PNG image data"
    elif data.startswith(b"PK\x03\x04"):
        result = "Zip archive data"
    elif b"\x00" in data:
        result = "data (binary)"
    else:
        result = "ASCII/UTF-8 text"
    print(f"{path.name}: {result}")


def cmd_strings(args: list[str]) -> None:
    if not args:
        raise ShellError("usage: strings <path>")
    path = safe_path(args[0])
    if not path.is_file():
        raise ShellError("not a file")
    data = path.read_bytes()[:2_000_000]
    found = re.findall(rb"[ -~]{4,}", data)
    for item in found[:250]:
        print(item.decode("ascii", errors="replace"))
    if len(found) > 250:
        print(f"{C_DIM}... {len(found) - 250} more strings truncated{C_RESET}")


def cmd_xxd(args: list[str]) -> None:
    if not args:
        raise ShellError("usage: xxd <path> [offset] [length]")
    path = safe_path(args[0])
    if not path.is_file():
        raise ShellError("not a file")
    offset = int(args[1], 0) if len(args) > 1 else 0
    length = int(args[2], 0) if len(args) > 2 else 256
    if offset < 0 or length <= 0:
        raise ShellError("invalid offset/length")
    length = min(length, 4096)
    data = path.read_bytes()[offset:offset + length]
    for i in range(0, len(data), 16):
        chunk = data[i:i + 16]
        hexpart = " ".join(f"{b:02x}" for b in chunk)
        ascii_part = "".join(chr(b) if 32 <= b < 127 else "." for b in chunk)
        print(f"{offset + i:08x}  {hexpart:<47}  {ascii_part}")


# --------------------------------------------------------------------------- vi
# A deliberately small vi: enough to write a solver, no ex scripts, no search.
# It runs inside the shell process (not a child), so the gateway still sees the
# session as "at the prompt" while it owns the terminal.
TAB_WIDTH = 4


def _term_size() -> tuple[int, int]:
    try:
        size = os.get_terminal_size(0)
        return max(40, size.columns), max(10, size.lines)
    except OSError:
        return 100, 32


_PENDING = bytearray()


def _read_byte(fd: int, timeout: float | None = None) -> bytes:
    """Read one byte, honouring the pushback buffer and an optional timeout."""
    if _PENDING:
        return bytes([_PENDING.pop(0)])
    if timeout is not None:
        ready, _, _ = select.select([fd], [], [], timeout)
        if not ready:
            return b""
    try:
        return os.read(fd, 1)
    except OSError:
        return b""


def _read_key(fd: int) -> str:
    """Read one keypress from the raw PTY.  Returns a token or a character.

    A bare ESC followed by ordinary typing must not swallow the next key: only
    ``ESC [`` / ``ESC O`` are treated as escape sequences, everything else is
    pushed back so the caller sees ESC and then the normal character.
    """
    first = _read_byte(fd)
    if not first:
        return "EOF"
    if first == b"\x1b":
        follow = _read_byte(fd, 0.06)
        if not follow:
            return "ESC"
        if follow not in (b"[", b"O"):
            _PENDING.extend(follow)
            return "ESC"
        seq = b""
        while True:
            more = _read_byte(fd, 0.02)
            if not more:
                break
            seq += more
            if more.isalpha() or more == b"~":
                break
        mapping = {
            b"[A": "UP",
            b"[B": "DOWN",
            b"[C": "RIGHT",
            b"[D": "LEFT",
            b"[H": "HOME",
            b"[F": "END",
            b"[1~": "HOME",
            b"[4~": "END",
            b"[3~": "DELETE",
            b"OA": "UP",
            b"OB": "DOWN",
            b"OC": "RIGHT",
            b"OD": "LEFT",
            # xterm sends the SS3 forms for Home/End in application cursor mode.
            b"OH": "HOME",
            b"OF": "END",
        }
        return mapping.get(follow + seq, "ESC")
    if first in (b"\r", b"\n"):
        return "ENTER"
    if first in (b"\x7f", b"\x08"):
        return "BACKSPACE"
    if first == b"\x03":
        return "CTRL-C"
    if first == b"\x04":
        return "CTRL-D"
    if first == b"\t":
        return "TAB"
    if first[0] < 0x20:
        return "CTRL-" + chr(first[0] + 64)
    data = first
    while True:
        try:
            return data.decode("utf-8")
        except UnicodeDecodeError:
            if len(data) >= 4:
                return data.decode("utf-8", "replace")
            more = _read_byte(fd, 0.05)
            if not more:
                return data.decode("utf-8", "replace")
            data += more


class ViEditor:
    """Minimal modal editor: normal / insert / command (``:``)."""

    def __init__(self, path: Path) -> None:
        self.path = path
        self.lines: list[str] = [""]
        self.row = 0
        self.col = 0
        self.top = 0
        self.mode = "normal"
        self.pending = ""
        self.command = ""
        self.message = ""
        self.modified = False
        self.running = True
        self.register: list[str] = []
        self.undo: tuple[list[str], int, int] | None = None
        self._load()

    # ---------------------------------------------------------------- file io
    def _load(self) -> None:
        if not self.path.exists():
            return
        text = self.path.read_text(encoding="utf-8", errors="replace")
        lines = text.split("\n")
        if len(lines) > 1 and lines[-1] == "":
            lines.pop()
        self.lines = lines or [""]

    def save(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        data = "\n".join(self.lines) + "\n"
        self.path.write_text(data, encoding="utf-8")
        self.modified = False
        self.message = f'"{self.path.name}" {len(self.lines)}L written'

    # ------------------------------------------------------------- utilities
    def _snapshot(self) -> None:
        self.undo = (list(self.lines), self.row, self.col)

    def _clamp(self) -> None:
        self.row = max(0, min(self.row, len(self.lines) - 1))
        width = max(0, len(self.lines[self.row]) - 1)
        self.col = max(0, min(self.col, width))

    def _line(self) -> str:
        return self.lines[self.row]

    # ---------------------------------------------------------------- render
    def draw(self, out) -> None:
        width, height = _term_size()
        body = height - 2
        if self.row < self.top:
            self.top = self.row
        elif self.row >= self.top + body:
            self.top = self.row - body + 1
        self.top = max(0, min(self.top, max(0, len(self.lines) - body)))

        chunks = ["\x1b[H\x1b[2J"]
        for index in range(body):
            line_no = self.top + index
            text = self.lines[line_no] if line_no < len(self.lines) else ""
            if len(text) > width:
                text = text[:width]
            chunks.append(text + "\x1b[K")
            if index < body - 1:
                chunks.append("\r\n")

        flag = " [+] " if self.modified else "     "
        mode = {"normal": "", "insert": " [INS] ", "command": ""}.get(self.mode, "")
        left = f' "{self.path.name}" {self.row + 1},{self.col + 1} '
        status = (left + mode + flag).ljust(width)[:width]
        chunks.append("\r\n\x1b[7m" + status + "\x1b[0m")

        if self.mode == "command":
            bottom = (":" + self.command)[: width - 1]
        else:
            bottom = self.message[: width - 1]
        chunks.append("\r\n" + bottom + "\x1b[K")
        self.message = ""

        cursor_row = self.row - self.top + 1
        cursor_col = self.col + 1
        chunks.append(f"\x1b[{cursor_row};{cursor_col}H")
        out.write("".join(chunks))
        out.flush()

    # ------------------------------------------------------------- handling
    def handle(self, key: str) -> None:
        if key in ("EOF",):
            self.running = False
            return
        if self.mode == "insert":
            self._insert_key(key)
        elif self.mode == "command":
            self._command_key(key)
        else:
            self._normal_key(key)

    def _insert_key(self, key: str) -> None:
        line = self._line()
        if key in ("ESC", "CTRL-C"):
            self.mode = "normal"
            self.pending = ""
            self.col = max(0, self.col - 1) if self.col >= len(line) else self.col
            self._clamp()
            return
        if key == "ENTER":
            self.lines[self.row:self.row + 1] = [line[: self.col], line[self.col:]]
            self.row += 1
            self.col = 0
            self.modified = True
            return
        if key == "BACKSPACE":
            if self.col > 0:
                self.lines[self.row] = line[: self.col - 1] + line[self.col:]
                self.col -= 1
            elif self.row > 0:
                prev = self.lines[self.row - 1]
                self.col = len(prev)
                self.lines[self.row - 1:self.row + 1] = [prev + line]
                self.row -= 1
            self.modified = True
            return
        if key == "TAB":
            key = " " * (TAB_WIDTH - (self.col % TAB_WIDTH))
        # Insert mode sits *between* characters, so the cursor may rest one past
        # the last one (that is where the next character lands).
        move = {"LEFT": (-1, 0), "RIGHT": (1, 0), "UP": (0, -1), "DOWN": (0, 1)}
        if key in move:
            dcol, drow = move[key]
            self.row = max(0, min(self.row + drow, len(self.lines) - 1))
            # Vertical moves keep the column but must not run past the new line.
            self.col = max(0, min(self.col + dcol, len(self._line())))
            return
        if key in ("HOME", "END"):
            self.col = 0 if key == "HOME" else len(line)
            return
        if key == "DELETE":
            if self.col < len(line):
                self.lines[self.row] = line[: self.col] + line[self.col + 1:]
                self.modified = True
            elif self.row < len(self.lines) - 1:
                # Join the next line in, like Backspace at column 0 does in reverse.
                self.lines[self.row:self.row + 2] = [line + self.lines[self.row + 1]]
                self.modified = True
            return
        if len(key) == 1 or len(key) > 1 and not key.startswith("CTRL"):
            if key.startswith("ESC-"):
                return
            self.lines[self.row] = line[: self.col] + key + line[self.col:]
            self.col += len(key)
            self.modified = True

    def _command_key(self, key: str) -> None:
        if key in ("ESC", "CTRL-C"):
            self.mode = "normal"
            self.command = ""
            return
        if key == "BACKSPACE":
            self.command = self.command[:-1]
            if not self.command:
                self.mode = "normal"
            return
        if key == "ENTER":
            self._run_command(self.command.strip())
            self.command = ""
            if self.mode == "command":
                self.mode = "normal"
            return
        if len(key) == 1:
            self.command += key

    def _run_command(self, command: str) -> None:
        if command in ("w", "write"):
            try:
                self.save()
            except OSError as exc:
                self.message = f"E: {exc}"
            self.mode = "normal"
            return
        if command in ("q", "quit"):
            if self.modified:
                self.message = "E37: No write since last change (add ! to override)"
                self.mode = "normal"
            else:
                self.running = False
            return
        if command in ("q!", "quit!"):
            self.running = False
            return
        if command in ("wq", "x", "xit"):
            try:
                self.save()
            except OSError as exc:
                self.message = f"E: {exc}"
                self.mode = "normal"
                return
            self.running = False
            return
        self.message = f"E492: Not an editor command: {command}"
        self.mode = "normal"

    def _normal_key(self, key: str) -> None:
        line = self._line()
        if key == "ESC" or key == "CTRL-C":
            self.pending = ""
            return
        if key == ":":
            self.mode = "command"
            self.command = ""
            return
        if key == "i":
            self._snapshot()
            self.mode = "insert"
        elif key == "a":
            self._snapshot()
            self.col = min(len(line), self.col + 1)
            self.mode = "insert"
        elif key == "I":
            self._snapshot()
            self.col = 0
            self.mode = "insert"
        elif key == "A":
            self._snapshot()
            self.col = len(line)
            self.mode = "insert"
        elif key == "o":
            self._snapshot()
            self.lines.insert(self.row + 1, "")
            self.row += 1
            self.col = 0
            self.modified = True
            self.mode = "insert"
        elif key == "O":
            self._snapshot()
            self.lines.insert(self.row, "")
            self.col = 0
            self.modified = True
            self.mode = "insert"
        elif key in ("h", "LEFT"):
            self.col = max(0, self.col - 1)
        elif key in ("l", "RIGHT"):
            self.col = min(max(0, len(line) - 1), self.col + 1)
        elif key in ("j", "DOWN"):
            self.row = min(len(self.lines) - 1, self.row + 1)
            self._clamp()
        elif key in ("k", "UP"):
            self.row = max(0, self.row - 1)
            self._clamp()
        elif key in ("0", "HOME"):
            self.col = 0
        elif key in ("$", "END"):
            self.col = max(0, len(line) - 1)
        elif key == "DELETE":
            if line:
                self._snapshot()
                self.lines[self.row] = line[: self.col] + line[self.col + 1:]
                self.modified = True
                self._clamp()
        elif key == "G":
            self.row = len(self.lines) - 1
            self._clamp()
        elif key == "g":
            if self.pending == "g":
                self.row = 0
                self.col = 0
                self.pending = ""
            else:
                self.pending = "g"
            return
        elif key == "w":
            self._word_forward()
        elif key == "b":
            self._word_back()
        elif key == "x":
            if line:
                self._snapshot()
                self.lines[self.row] = line[: self.col] + line[self.col + 1:]
                self.modified = True
                self._clamp()
        elif key == "D":
            self._snapshot()
            self.lines[self.row] = line[: self.col]
            self.modified = True
            self._clamp()
        elif key == "d":
            if self.pending == "d":
                self._snapshot()
                self.register = [line]
                if len(self.lines) == 1:
                    self.lines = [""]
                else:
                    del self.lines[self.row]
                self.modified = True
                self._clamp()
                self.pending = ""
            else:
                self.pending = "d"
            return
        elif key == "y":
            if self.pending == "y":
                self.register = [line]
                self.pending = ""
            else:
                self.pending = "y"
            return
        elif key == "p":
            if self.register:
                self._snapshot()
                for offset, extra in enumerate(self.register):
                    self.lines.insert(self.row + offset + 1, extra)
                self.modified = True
        elif key == "u":
            if self.undo is not None:
                self.lines, self.row, self.col = self.undo[0], self.undo[1], self.undo[2]
                self.undo = None
                self.modified = True
                self._clamp()
        elif key == "TAB":
            pass
        self.pending = "" if key not in ("d", "y", "g") else self.pending

    def _word_forward(self) -> None:
        line = self._line()
        index = self.col
        while index < len(line) and not line[index].isalnum() and line[index] != "_":
            index += 1
        while index < len(line) and (line[index].isalnum() or line[index] == "_"):
            index += 1
        if index >= len(line) and self.row < len(self.lines) - 1:
            self.row += 1
            self.col = 0
        else:
            self.col = min(index, max(0, len(line) - 1))

    def _word_back(self) -> None:
        line = self._line()
        index = self.col
        if index == 0:
            if self.row > 0:
                self.row -= 1
                self.col = max(0, len(self._line()) - 1)
            return
        index -= 1
        while index > 0 and not line[index].isalnum() and line[index] != "_":
            index -= 1
        while index > 0 and (line[index - 1].isalnum() or line[index - 1] == "_"):
            index -= 1
        self.col = index


def _readline_redisplay() -> None:
    """Tell readline the screen was clobbered, when it is in charge of input.

    Both calls are no-ops when readline is missing or not initialised (for
    example when stdin is a pipe), so this is safe to call unconditionally.
    """
    if readline is None:
        return
    for name in ("rl_on_new_line", "rl_redisplay"):
        hook = getattr(readline, name, None)
        if hook is None:
            return
        try:
            hook()
        except Exception:  # noqa: BLE001 - a dirty screen is not worth a crash
            return


def vi_edit(path: Path) -> None:
    fd = sys.stdin.fileno()
    old = termios.tcgetattr(fd)
    new = termios.tcgetattr(fd)
    new[3] &= ~(termios.ICANON | termios.ECHO | termios.IEXTEN | termios.ISIG)
    new[6][termios.VMIN] = 1
    new[6][termios.VTIME] = 0
    editor = ViEditor(path)
    out = sys.stdout
    try:
        termios.tcsetattr(fd, termios.TCSADRAIN, new)
        out.write("\x1b[?1049h")
        out.flush()
        while editor.running:
            editor.draw(out)
            editor.handle(_read_key(fd))
    finally:
        termios.tcsetattr(fd, termios.TCSADRAIN, old)
        out.write("\x1b[?25h\x1b[?1049l")
        out.flush()
        # readline cached the prompt line before the editor took the terminal
        # over; without this reset the next prompt redraws at a stale offset.
        _readline_redisplay()


def cmd_vi(args: list[str]) -> None:
    if not args:
        raise ShellError("usage: vi <path>")
    path = safe_path(args[0])
    if path.is_dir():
        raise ShellError("is a directory")
    if path.exists() and path.stat().st_size > 512 * 1024:
        raise ShellError("file too large (max 512 KiB)")
    vi_edit(path)


def cmd_python3(args: list[str]) -> None:
    env = {
        "PATH": os.environ.get("PATH", "/usr/local/bin:/usr/bin:/bin"),
        "HOME": str(ROOT),
        "TERM": os.environ.get("TERM", "xterm-256color"),
        "LANG": "C.UTF-8",
        "LC_ALL": "C.UTF-8",
        "PYTHONUNBUFFERED": "1",
        "PYTHONDONTWRITEBYTECODE": "1",
        "AICHAN_SID": SID,
        "AICHAN_TOKEN": TOKEN,
        "AICHAN_ROOT": str(ROOT),
        "AICHAN_ASK_URL": ASK_URL,
        "AICHAN_SUBMIT_URL": SUBMIT_URL,
    }

    def _limits() -> None:
        try:
            resource.setrlimit(resource.RLIMIT_CPU, (120, 120))
            resource.setrlimit(resource.RLIMIT_AS, (512 * 1024 * 1024, 512 * 1024 * 1024))
            resource.setrlimit(resource.RLIMIT_FSIZE, (16 * 1024 * 1024, 16 * 1024 * 1024))
        except (ValueError, OSError):
            pass

    # ``-I`` is ``-E -s -P``; the ``-P`` half also disables the interactive hook
    # that installs readline, so the REPL would echo "^[[D" instead of moving the
    # cursor.  Spell out the two flags that matter and keep line editing.
    cmd = [sys.executable, "-E", "-s", *args]
    try:
        subprocess.run(cmd, cwd=str(CWD), env=env, preexec_fn=_limits, timeout=180)
    except subprocess.TimeoutExpired:
        print(f"{C_RED}python3: timeout{C_RESET}")


def cmd_ask(args: list[str]) -> None:
    question = " ".join(args).strip()
    if not question:
        raise ShellError("usage: ask <question>")
    print(f"{C_DIM}[Ai-Chan is thinking...]{C_RESET}", flush=True)
    status, data = post_json(ASK_URL, {"sid": SID, "token": TOKEN, "prompt": question})
    if not data.get("ok"):
        print(f"{C_RED}[Ai-Chan]{C_RESET} {data.get('error', 'request failed')}")
        if status == 428:
            print(f"{C_DIM}Complete the highlighted virtual-key challenge, then retry.{C_RESET}")
        return
    print(f"\n{C_CYAN}{C_BOLD}[Ai-Chan.aic]{C_RESET}")
    print(data["reply"])
    print(f"{C_DIM}[budget={data.get('budget')}]{C_RESET}\n")


def cmd_ailog(_: list[str]) -> None:
    log_path = safe_path("logs/ai-chan.log")
    if log_path.exists():
        print(log_path.read_text(encoding="utf-8", errors="replace"))
    audit = safe_path("logs/audit.log")
    if audit.exists():
        lines = audit.read_text(encoding="utf-8", errors="replace").splitlines()[-8:]
        if lines:
            print(f"{C_DIM}--- recent audit ---{C_RESET}")
            print("\n".join(lines))


def cmd_modelinfo(_: list[str]) -> None:
    path = safe_path("model/weights.bin")
    raw = path.read_bytes()
    if raw[:4] != b"AICW":
        raise ShellError("not an AICW file")
    version, header_len = struct.unpack("<HH", raw[4:8])
    header = json.loads(raw[8:8 + header_len].decode())
    print(f"model     : {header.get('model')}")
    print(f"build     : {header.get('build')}")
    print(f"version   : {version}")
    print(f"commit    : {header.get('session_commit')}")
    print(f"carrier   : {json.dumps(header.get('carrier', {}), ensure_ascii=False)}")
    print("layers    :")
    for layer in header.get("layers", []):
        print(
            f"  {layer['id']}  {layer['name']:<10} shape={layer['shape']} "
            f"offset={layer['offset']} bytes={layer['nbytes']}"
        )
    print(f"{C_DIM}This header does not reveal which layer/row carries the poison.{C_RESET}")


def cmd_submit(args: list[str]) -> None:
    if not args:
        raise ShellError("usage: submit <flag>")
    flag = " ".join(args).strip()
    status, data = post_json(SUBMIT_URL, {"sid": SID, "token": TOKEN, "flag": flag})
    if data.get("ok"):
        print(f"{C_GREEN}{data.get('message', 'accepted')}{C_RESET}")
    else:
        print(f"{C_RED}{data.get('error', 'rejected')}{C_RESET}")


def dispatch(line: str) -> None:
    line = line.strip()
    if not line:
        return
    try:
        parts = shlex.split(line)
    except ValueError:
        parts = line.split()
    if not parts:
        return
    cmd, args = parts[0], parts[1:]
    if cmd in {"help", "?"}:
        cmd_help(args)
    elif cmd == "ls":
        cmd_ls(args)
    elif cmd == "cd":
        cmd_cd(args)
    elif cmd == "vi":
        cmd_vi(args)
    elif cmd == "cat":
        cmd_cat(args)
    elif cmd == "file":
        cmd_file(args)
    elif cmd == "strings":
        cmd_strings(args)
    elif cmd == "xxd":
        cmd_xxd(args)
    elif cmd in {"python3", "python"}:
        cmd_python3(args)
    elif cmd == "ask":
        cmd_ask(args)
    elif cmd == "ailog":
        cmd_ailog(args)
    elif cmd == "modelinfo":
        cmd_modelinfo(args)
    elif cmd == "submit":
        cmd_submit(args)
    elif cmd == "clear":
        # 2J = clear viewport, 3J = clear scrollback (xterm.js honours it),
        # H = home.  Without 3J the old conversation stays in scrollback.
        print("\033[2J\033[3J\033[H", end="", flush=True)
    elif cmd in {"exit", "quit"}:
        raise SystemExit(0)
    else:
        print(f"{C_RED}unknown command: {cmd}{C_RESET}  (try `help`)")


def main() -> None:
    print_banner()
    while True:
        try:
            line = input(prompt())
        except EOFError:
            print()
            print_exit_banner()
            return
        except KeyboardInterrupt:
            # Ctrl+C: drop whatever was typed and show a fresh prompt
            # instead of exiting the console.
            print()
            continue
        try:
            dispatch(line)
        except ShellError as exc:
            print(f"{C_RED}error:{C_RESET} {exc}")
        except SystemExit:
            print_exit_banner()
            return
        except Exception as exc:  # noqa: BLE001
            print(f"{C_RED}internal error:{C_RESET} {type(exc).__name__}: {exc}")


if __name__ == "__main__":
    main()
