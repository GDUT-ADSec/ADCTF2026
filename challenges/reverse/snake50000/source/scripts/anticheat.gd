extends Node
## Snake50000 anti-cheat (anti-Cheat-Engine) hardening layer. Autoloaded as "Anticheat".
##
## Defense layers. All failures are SILENT: the game never crashes and never
## warns, it simply serves the decoy flag when the player "wins".
##
##  1. SecureInt ....... score / food counters are kept as three differently
##                       encoded 32-bit copies with per-run random keys; every
##                       read verifies that all three copies agree.
##  2. Honeypots ....... the plain `_score` / `_food_count` in main.gd are
##                       deliberately kept as bait. Any drift between them and
##                       the secure copies (scan / freeze / edit) trips the
##                       tamper latch.
##  3. Dual clock ...... CE's speedhook hooks the performance-counter-based
##                       timers but not the wall clock. Sustained drift between
##                       Time.get_ticks_msec() and Time.get_unix_time_from_system()
##                       means a speedhack is active.
##  4. Tool scanner .... a background thread enumerates process names and
##                       window titles looking for cheat / debug tooling.
##  5. Tamper latch .... stored as an encoded value, so it cannot be found as
##                       a boolean and frozen or nopped.

const _SCAN_INTERVAL: float = 2.5
const _CLK_WINDOW: float = 2.0
const _CLK_MAX_RATIO: float = 1.25

const _BLACKLIST: PackedStringArray = [
	"cheatengine",
	"cheat engine",
	"ceserver",
	"cetrainer",
	"ce-trainer",
	"cheat",
	"speedhack",
	"speeder",
	"wemod",
	"plitch",
	"gtrainer",
	"x64dbg",
	"x32dbg",
	"x96dbg",
	"ollydbg",
	"windbg",
	"ida64",
	"ida32",
	"ghidra",
	"radare2",
	"dnspy",
	"processhacker",
	"httpdebugger",
]


## Score / counter storage that never keeps the real value in memory as a
## plain, scannable integer.
class SecureInt:
	extends RefCounted

	var _e: PackedInt64Array = PackedInt64Array([0, 0, 0])
	var _k: PackedInt64Array = PackedInt64Array([0, 0, 0, 0, 0, 0, 0])

	func _init() -> void:
		_rekey()

	func _rekey() -> void:
		for i in 7:
			_k[i] = randi()
		_k[5] = _k[5] & 31

	func set_value(v: int) -> void:
		_e[0] = ((v + _k[0]) & 0xFFFFFFFF) ^ _k[1]
		_e[1] = ((v ^ _k[2]) + _k[3]) & 0xFFFFFFFF
		_e[2] = _rotl32((v + _k[4]) & 0xFFFFFFFF, _k[5]) ^ _k[6]

	## Returns [all_copies_agree: bool, value: int].
	func decode() -> Array:
		var d0: int = ((_e[0] ^ _k[1]) - _k[0]) & 0xFFFFFFFF
		var d1: int = ((_e[1] - _k[3]) & 0xFFFFFFFF) ^ _k[2]
		var d2: int = (_rotr32(_e[2] ^ _k[6], _k[5]) - _k[4]) & 0xFFFFFFFF
		if d0 == d1 and d1 == d2:
			return [true, d0]
		if d0 == d1 or d0 == d2:
			return [false, d0]
		if d1 == d2:
			return [false, d1]
		return [false, 0]

	static func _rotl32(v: int, r: int) -> int:
		v &= 0xFFFFFFFF
		r &= 31
		if r == 0:
			return v
		return ((v << r) | (v >> (32 - r))) & 0xFFFFFFFF

	static func _rotr32(v: int, r: int) -> int:
		v &= 0xFFFFFFFF
		r &= 31
		if r == 0:
			return v
		return ((v >> r) | (v << (32 - r))) & 0xFFFFFFFF


var _score_s: SecureInt = SecureInt.new()
var _foods_s: SecureInt = SecureInt.new()

# Encoded tamper latch: "_t == _ok_tok + 0x9E3779B1 (mod 2^31)" means clean.
var _ok_tok: int = 0
var _t: int = -1

var _thread: Thread = null
var _scan_cd: float = 1.0

var _clk_base_tick: int = 0
var _clk_base_wall: float = 0.0
var _clk_acc: float = 0.0


func _ready() -> void:
	_ok_tok = randi()
	_set_ok()


func _exit_tree() -> void:
	if _thread != null:
		_thread.wait_to_finish()
		_thread = null


func _process(delta: float) -> void:
	# --- dual-clock speedhack monitor -------------------------------------
	if _clk_base_tick == 0:
		_clk_base_tick = Time.get_ticks_msec()
		_clk_base_wall = Time.get_unix_time_from_system()
	_clk_acc += delta
	if _clk_acc >= _CLK_WINDOW:
		var dt: float = (Time.get_ticks_msec() - _clk_base_tick) / 1000.0
		var dw: float = Time.get_unix_time_from_system() - _clk_base_wall
		if dw > 0.5 and dt > dw * _CLK_MAX_RATIO:
			mark_tampered()
		_clk_acc = 0.0
		_clk_base_tick = Time.get_ticks_msec()
		_clk_base_wall = Time.get_unix_time_from_system()

	# --- tool scanner -----------------------------------------------------
	_scan_cd -= delta
	if _scan_cd <= 0.0:
		_scan_cd = _SCAN_INTERVAL
		_start_scan()


# --- public API -------------------------------------------------------------


func reset_counters() -> void:
	_score_s.set_value(0)
	_foods_s.set_value(0)


func register_food(points: int) -> void:
	var s: Array = _score_s.decode()
	var f: Array = _foods_s.decode()
	if not s[0] or not f[0]:
		mark_tampered()
		return
	_score_s.set_value(s[1] + points)
	_foods_s.set_value(f[1] + 1)


func get_score() -> int:
	var d: Array = _score_s.decode()
	if not d[0]:
		mark_tampered()
		return -1
	return d[1]


func get_food_count() -> int:
	var d: Array = _foods_s.decode()
	if not d[0]:
		mark_tampered()
		return -1
	return d[1]


## Compare the plain (honeypot) values against the secure copies.
func check_honeypot(plain_score: int, plain_foods: int) -> void:
	var s: Array = _score_s.decode()
	var f: Array = _foods_s.decode()
	if not s[0] or not f[0] or s[1] != plain_score or f[1] != plain_foods:
		mark_tampered()


func is_clean() -> bool:
	return _t == ((_ok_tok + 2654435761) & 0x7FFFFFFF)


func mark_tampered() -> void:
	if is_clean():
		_t = randi()


# --- internals ----------------------------------------------------------------


func _set_ok() -> void:
	_t = (_ok_tok + 2654435761) & 0x7FFFFFFF


func _start_scan() -> void:
	if _thread != null:
		if not _thread.is_alive():
			_thread.wait_to_finish()
			_thread = null
		else:
			return
	_thread = Thread.new()
	if _thread.start(_scan_worker) != OK:
		_thread = null


func _scan_worker() -> void:
	var blob: String = _process_list_blob()
	if blob.is_empty():
		return
	var low: String = blob.to_lower()
	for needle in _BLACKLIST:
		if low.contains(needle):
			call_deferred("_on_scan_hit")
			return


func _on_scan_hit() -> void:
	mark_tampered()


func _process_list_blob() -> String:
	var out: Array = []
	var args: PackedStringArray = PackedStringArray(["/FO", "CSV", "/NH"])
	if OS.execute("tasklist", args, out) == 0 and not out.is_empty():
		return String(out[0]).replace('"', "")
	out.clear()
	var ps: String = "Get-Process | Where-Object { $_.MainWindowTitle } | ForEach-Object { $_.ProcessName + '=' + $_.MainWindowTitle }"
	var ps_args: PackedStringArray = PackedStringArray(
		["-NoProfile", "-NonInteractive", "-Command", ps]
	)
	if OS.execute("powershell.exe", ps_args, out) == 0 and not out.is_empty():
		return String(out[0])
	return ""
