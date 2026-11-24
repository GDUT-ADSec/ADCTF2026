extends Node












const POINTS_PER_FOOD: = 10



const MIN_FOOD_GAP_MS: = 30


const DECOY: = "flag{Y0u_W1sh_It_W4s_Th1s_E4sy}"

const ALPHABET: = "5n4k3G0dTc7f9"
const FLAG_LEN: = 24

var _food_times: Array[int] = []
var _chain: int = 2166136261



func _key() -> String:
	return "sn4k3" + "-50000" + "-g0d0t" + "-2026"


func reset() -> void :
	_food_times.clear()
	_chain = 2166136261


func register_food() -> void :
	var t: int = Time.get_ticks_msec()
	_food_times.append(t)
	_chain = _step_chain(_chain, t)


func reveal(score: int, body_len: int, food_count: int, antic: Node) -> String:
	if not _check(score, body_len, food_count, antic):
		return DECOY
	return _mint()


func _check(score: int, body_len: int, food_count: int, antic: Node) -> bool:
	if antic == null or not antic.is_clean():
		return false
	var n: int = _food_times.size()
	if n == 0:
		return false
	if score != n * POINTS_PER_FOOD:
		return false
	if food_count != n or antic.get_food_count() != n:
		return false
	if body_len != n + 3:
		return false
	# Every food must be at least MIN_FOOD_GAP_MS after the previous one.
	for i in range(1, n):
		if _food_times[i] - _food_times[i - 1] < MIN_FOOD_GAP_MS:
			return false
	# The hash chain over all timestamps must still be intact.
	var c: int = 2166136261
	for t in _food_times:
		c = _step_chain(c, t)
	if c != _chain:
		return false
	return true


func _step_chain(c: int, t: int) -> int :
	c = ((c ^ (t & 0xFFFFFFFF)) * 16777619) & 4294967295
	c = ((c ^ ((t >> 32) & 0xFFFFFFFF)) * 16777619) & 4294967295
	return c


func _mint() -> String:
	var s: = _fnv1a(_key())
	var out: = ""
	for _i in FLAG_LEN:
		s = _xs(s)
		out += ALPHABET[s % ALPHABET.length()]
	return "flag{" + out + "}"


func _fnv1a(text: String) -> int:
	var h: = 2166136261
	for b in text.to_utf8_buffer():
		h = ((h ^ b) * 16777619) & 4294967295
	return h


func _xs(s: int) -> int:
	s = (s ^ ((s << 13) & 4294967295)) & 4294967295
	s = s ^ (s >> 17)
	s = (s ^ ((s << 5) & 4294967295)) & 4294967295
	return s
