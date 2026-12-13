import zh from "./zh-CN.js";

/**
 * 玩家端唯一的一本文案：`zh-CN.js`。
 * 这里只负责按 key 取字符串，没有语言切换。
 * 服务端（Jinja）也读同一个文件，见 app/player_text.py。
 */
export function t(key, vars) {
  const text = zh[key] ?? key;
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? ""));
}
