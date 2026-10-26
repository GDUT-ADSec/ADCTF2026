import { ICON } from "virtual:icons";

import "@material/web/button/filled-button.js";
import "@material/web/button/text-button.js";
import "@material/web/iconbutton/icon-button.js";
import "@material/web/labs/card/elevated-card.js";
import "@material/web/labs/segmentedbutton/outlined-segmented-button.js";
import "@material/web/labs/segmentedbuttonset/outlined-segmented-button-set.js";
import "@material/web/progress/linear-progress.js";
import "@material/web/textfield/filled-text-field.js";

const STORAGE_KEY = "mcp-tester.v1";
const ADDRESS_RE = /^https?:\/\/[^\s]+$/i;

const el = {
  appbar: document.querySelector("#appbar"),
  server: document.querySelector("#server-address"),
  auth: document.querySelector("#server-auth"),
  authReveal: document.querySelector("#auth-reveal"),
  serverSave: document.querySelector("#server-save"),
  serverStatus: document.querySelector("#server-status"),
  serverStatusText: document.querySelector("#server-status-text"),
  serverCurrent: document.querySelector("#server-current"),
  toolList: document.querySelector("#tool-list"),
  toolListCount: document.querySelector("#tool-list-count"),
  toolListItems: document.querySelector("#tool-list-items"),
  toolListStatus: document.querySelector("#tool-list-status"),

  tool: document.querySelector("#tool-name"),
  kwargs: document.querySelector("#tool-kwargs"),
  modeSet: document.querySelector("#kwargs-mode"),
  modeJson: document.querySelector("#mode-json"),
  modeKv: document.querySelector("#mode-kv"),
  kvEditor: document.querySelector("#kv-editor"),
  kvRows: document.querySelector("#kv-rows"),
  kvAdd: document.querySelector("#kv-add"),
  run: document.querySelector("#run"),
  clear: document.querySelector("#clear"),

  respPill: document.querySelector("#resp-pill"),
  respPillText: document.querySelector("#resp-pill-text"),
  meta: document.querySelector("#resp-meta"),
  copy: document.querySelector("#copy"),
  progress: document.querySelector("#progress"),
  console: document.querySelector("#console"),

  toast: document.querySelector("#toast"),
};

const state = {
  server: "",
  running: false,
  lastText: "",
  mode: "json",
  kvRows: [],
  authVisible: false,
};

const iconSvg = (name, size = 20) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" ` +
  `stroke="currentColor" stroke-width="2" stroke-linecap="round" ` +
  `stroke-linejoin="round" aria-hidden="true">${ICON[name] ?? ""}</svg>`;

function hydrateIcons() {
  for (const node of document.querySelectorAll("[data-icon]")) {
    const name = node.dataset.icon;
    if (!ICON[name]) continue;
    node.innerHTML = iconSvg(name, Number(node.dataset.size) || 20);
  }
}

const byteLength = (text) => new TextEncoder().encode(text).length;

function formatBytes(text) {
  const n = byteLength(text);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function recall() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

function remember(patch) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...recall(), ...patch }));
  } catch {
    }
}

function forget(key) {
  try {
    const saved = recall();
    delete saved[key];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    }
}

function fieldError(field, message) {
  field.error = true;
  field.errorText = message;
}

let toastTimer = 0;
function toast(message, kind = "ok") {
  el.toast.textContent = message;
  el.toast.dataset.kind = kind;
  el.toast.dataset.open = "true";
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    el.toast.dataset.open = "false";
  }, 2600);
}

function setServerStatus(kind, text) {
  el.serverStatus.dataset.state = kind;
  el.serverStatusText.textContent = text;
}

function setResponseStatus(kind, text) {
  el.respPill.dataset.state = kind;
  el.respPillText.textContent = text;
}

function renderToolList(tools, message = "") {
  const entries = (Array.isArray(tools) ? tools : []).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    return Object.entries(item).map(([name, description]) => ({
      name,
      description: String(description ?? ""),
    }));
  });

  el.toolList.hidden = false;
  el.toolListCount.textContent = `${entries.length} 个`;
  el.toolListItems.replaceChildren();
  el.toolListStatus.textContent = message;

  if (entries.length === 0) {
    const empty = document.createElement("p");
    empty.className = "tool-list__empty";
    empty.textContent = message || "当前 MCP Server 没有暴露工具。";
    el.toolListItems.append(empty);
    return;
  }

  for (const entry of entries) {
    const button = document.createElement("button");
    button.className = "tool-list__item";
    button.type = "button";

    const name = document.createElement("span");
    name.className = "tool-list__name";
    name.textContent = entry.name;

    const description = document.createElement("span");
    description.className = "tool-list__description";
    description.textContent = entry.description || "无描述";

    button.append(name, description);
    button.addEventListener("click", () => {
      el.tool.value = entry.name;
      el.tool.error = false;
      el.tool.focus();
    });
    el.toolListItems.append(button);
  }
}

function clearToolList() {
  el.toolList.hidden = true;
  el.toolListCount.textContent = "";
  el.toolListItems.replaceChildren();
  el.toolListStatus.textContent = "";
}

async function listServerTools({ silent = false } = {}) {
  el.toolList.hidden = false;
  el.toolListCount.textContent = "检测中";
  el.toolListItems.replaceChildren();
  el.toolListStatus.textContent = "正在列出工具…";

  try {
    const response = await fetch("/api/list");
    const data = await response.json().catch(() => null);
    if (response.ok && data?.success) {
      renderToolList(data.tools || []);
      setServerStatus("ok", "已连接");
      if (!silent) toast(`已列出 ${Array.isArray(data.tools) ? data.tools.length : 0} 个工具`);
      return true;
    }

    renderToolList([], data?.msg || "无法列出工具。");
    setServerStatus("err", "连接失败");
    if (!silent) toast(data?.msg || `工具列表请求失败（HTTP ${response.status}）`, "err");
    return false;
  } catch (error) {
    renderToolList([], `工具列表请求失败：${error.message}`);
    setServerStatus("err", "连接失败");
    if (!silent) toast(`无法检测 MCP Server：${error.message}`, "err");
    return false;
  }
}

function parseKwargs(raw) {
  const text = (raw ?? "").trim();
  if (!text) return { ok: true, value: {} };

  let value;
  try {
    value = JSON.parse(text);
  } catch (err) {
    return { ok: false, message: `JSON 解析失败：${err.message}` };
  }
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, message: "参数必须是一个 JSON 对象" };
  }
  return { ok: true, value };
}

function parseKvValue(text) {
  const raw = (text ?? "").trim();
  if (!raw) return "";
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

function valueToText(value) {
  if (typeof value === "string") {
    try {
      if (typeof JSON.parse(value) !== "string") return JSON.stringify(value);
    } catch {
      }
    return value;
  }
  return JSON.stringify(value);
}

function kvToObject() {
  const result = {};
  for (const row of state.kvRows) {
    const key = (row.key ?? "").trim();
    if (!key) continue;
    result[key] = parseKvValue(row.value);
  }
  return result;
}

function syncJsonFromKv() {
  el.kwargs.value = JSON.stringify(kvToObject(), null, 2);
  remember({ kwargs: el.kwargs.value });
}

function makeKvRow(row) {
  const wrap = document.createElement("div");
  wrap.className = "kv__row";

  const key = document.createElement("md-filled-text-field");
  key.className = "mono kv__field";
  key.setAttribute("label", "键");
  key.setAttribute("placeholder", "city");
  key.setAttribute("spellcheck", "false");
  key.setAttribute("autocomplete", "off");
  key.value = row.key ?? "";
  key.addEventListener("input", () => {
    row.key = key.value;
    syncJsonFromKv();
  });

  const val = document.createElement("md-filled-text-field");
  val.className = "mono kv__field";
  val.setAttribute("label", "值");
  val.setAttribute("placeholder", "Beijing");
  val.setAttribute("spellcheck", "false");
  val.setAttribute("autocomplete", "off");
  val.value = row.value ?? "";
  val.addEventListener("input", () => {
    row.value = val.value;
    syncJsonFromKv();
  });

  const remove = document.createElement("md-icon-button");
  remove.className = "kv__remove";
  remove.setAttribute("aria-label", "删除该参数");
  remove.innerHTML = iconSvg("trash-2", 20);
  remove.addEventListener("click", () => {
    state.kvRows = state.kvRows.filter((item) => item !== row);
    if (state.kvRows.length === 0) state.kvRows.push({ key: "", value: "" });
    renderKv();
    syncJsonFromKv();
  });

  wrap.append(key, val, remove);
  return wrap;
}

function renderKv() {
  el.kvRows.replaceChildren(...state.kvRows.map(makeKvRow));
}

let applyingMode = false;

function applyModeUI() {
  applyingMode = true;
  el.modeJson.selected = state.mode === "json";
  el.modeKv.selected = state.mode === "kv";
  applyingMode = false;

  el.kwargs.hidden = state.mode !== "json";
  el.kvEditor.hidden = state.mode !== "kv";
}

function switchMode(next) {
  if (next === state.mode) return true;

  if (next === "kv") {
    const parsed = parseKwargs(el.kwargs.value);
    if (!parsed.ok) {
      fieldError(el.kwargs, parsed.message);
      toast("先修正 JSON 再切到键值模式", "err");
      return false;
    }
    state.kvRows = Object.entries(parsed.value).map(([key, value]) => ({
      key,
      value: valueToText(value),
    }));
    if (state.kvRows.length === 0) state.kvRows.push({ key: "", value: "" });
    renderKv();
  } else {
    el.kwargs.value = JSON.stringify(kvToObject(), null, 2);
    remember({ kwargs: el.kwargs.value });
  }

  state.mode = next;
  applyModeUI();
  remember({ mode: next });
  return true;
}

function collectKwargs() {
  if (state.mode === "kv") return { ok: true, value: kvToObject() };
  return parseKwargs(el.kwargs.value);
}

function renderEmpty() {
  state.lastText = "";
  el.copy.disabled = true;
  el.meta.textContent = "";
  setResponseStatus("idle", "待调用");
  el.console.dataset.state = "empty";
  el.console.replaceChildren();

  const box = document.createElement("div");
  box.className = "console__placeholder";

  const glyph = document.createElement("span");
  glyph.className = "console__glyph";
  glyph.innerHTML = iconSvg("inbox", 28);

  const title = document.createElement("p");
  title.className = "console__title";
  title.textContent = "还没有调用记录";

  const hint = document.createElement("p");
  hint.className = "console__hint";
  hint.textContent = "填好上面的服务地址与工具名，点「执行调用」。";

  box.append(glyph, title, hint);
  el.console.append(box);
}

function renderPending() {
  state.lastText = "";
  el.copy.disabled = true;
  el.meta.textContent = "";
  setResponseStatus("busy", "调用中");
  el.console.dataset.state = "busy";
  el.console.replaceChildren();

  const box = document.createElement("div");
  box.className = "console__placeholder";
  const spinner = document.createElement("span");
  spinner.className = "spinner";
  const title = document.createElement("p");
  title.className = "console__title";
  title.textContent = "正在连接并调用工具…";
  box.append(spinner, title);
  el.console.append(box);
}

function renderResult(data, elapsedMs, tool) {
  const ok = Boolean(data?.success);
  const body = (data?.content ?? "").toString().trim();
  const msg = (data?.msg ?? "").toString().trim();
  state.lastText = body || msg;
  el.copy.disabled = !state.lastText;

  setResponseStatus(ok ? "ok" : "err", ok ? "调用成功" : "调用失败");

  const meta = [];
  if (tool) meta.push(tool);
  if (Number.isFinite(elapsedMs)) meta.push(`${Math.round(elapsedMs)} ms`);
  if (state.lastText) meta.push(formatBytes(state.lastText));
  el.meta.textContent = meta.join(" · ");

  el.console.dataset.state = ok ? "ok" : "err";
  el.console.replaceChildren();

  if (body) {
    const pre = document.createElement("pre");
    pre.className = "console__text";
    pre.textContent = body;
    el.console.append(pre);
  }

  if (!ok && msg) {
    const callout = document.createElement("div");
    callout.className = "callout";
    const icon = document.createElement("span");
    icon.className = "callout__icon";
    icon.innerHTML = iconSvg("triangle-alert", 18);
    const text = document.createElement("p");
    text.textContent = msg;
    callout.append(icon, text);
    el.console.append(callout);
  } else if (msg) {
    const note = document.createElement("p");
    note.className = "console__note";
    note.textContent = msg;
    el.console.append(note);
  }

  if (!body && !msg) {
    const note = document.createElement("p");
    note.className = "console__note";
    note.textContent = "工具返回了空内容。";
    el.console.append(note);
  }
}

function setRunning(running) {
  state.running = running;
  el.run.disabled = running;
  el.progress.hidden = !running;
  const slot = el.run.querySelector('[slot="icon"]');
  if (slot) {
    slot.innerHTML = running
      ? `<span class="spinner spinner--sm"></span>`
      : iconSvg("play", 18);
  }
}

async function saveServer({ silent = false, address } = {}) {
  const value = (address ?? el.server.value ?? "").trim();
  const token = (el.auth.value ?? "").trim();

  if (!value) {
    fieldError(el.server, "请填写 MCP 服务地址");
    el.server.focus();
    return false;
  }
  if (!ADDRESS_RE.test(value)) {
    fieldError(el.server, "地址需要以 http:// 或 https:// 开头");
    el.server.focus();
    return false;
  }

  el.serverSave.disabled = true;
  clearToolList();
  try {
    const res = await fetch("/api/server", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ address: value, authorization: token || null }),
    });
    const data = await res.json().catch(() => null);

    if (res.ok && data?.success) {
      state.server = value;
      el.server.value = value;
      el.server.error = false;
      setServerStatus("busy", "检测中");
      el.serverCurrent.dataset.state = "busy";
      el.serverCurrent.textContent = "正在列出工具…";
      remember({ server: value });
      forget("authorization");

      const connected = await listServerTools({ silent });
      if (connected) {
        el.serverCurrent.dataset.state = "ok";
        el.serverCurrent.textContent = token
          ? `当前服务：${value} · Bearer 已配置`
          : `当前服务：${value}`;
      } else {
        el.serverCurrent.dataset.state = "err";
        el.serverCurrent.textContent = "地址已保存，但无法列出工具。";
      }
      return connected;
    }

    setServerStatus("err", "配置失败");
    el.serverCurrent.dataset.state = "err";
    el.serverCurrent.textContent = "服务地址未生效，请检查后重试。";
    if (!silent) toast(data?.msg || `保存失败（HTTP ${res.status}）`, "err");
    return false;
  } catch (err) {
    setServerStatus("err", "配置失败");
    if (!silent) toast(`无法访问平台接口：${err.message}`, "err");
    return false;
  } finally {
    el.serverSave.disabled = false;
  }
}

async function runTool() {
  if (state.running) return;

  if (!state.server) {
    toast("请先保存一个 MCP Server 地址", "err");
    el.server.focus();
    return;
  }

  const tool = (el.tool.value ?? "").trim();
  if (!tool) {
    fieldError(el.tool, "请填写工具名");
    el.tool.focus();
    return;
  }

  const parsed = collectKwargs();
  if (!parsed.ok) {
    fieldError(el.kwargs, parsed.message);
    if (state.mode === "json") el.kwargs.focus();
    return;
  }

  remember({ tool, kwargs: el.kwargs.value });

  setRunning(true);
  renderPending();

  const started = performance.now();
  try {
    const res = await fetch("/api/execute", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ tool, kwargs: parsed.value }),
    });
    const elapsed = performance.now() - started;
    const data = await res.json().catch(() => null);

    if (!data) {
      renderResult(
        {
          success: false,
          content: null,
          msg: `平台返回了无法解析的响应（HTTP ${res.status}）`,
        },
        elapsed,
        tool,
      );
      return;
    }
    renderResult(data, elapsed, tool);
  } catch (err) {
    renderResult(
      { success: false, content: null, msg: `调用失败：${err.message}` },
      performance.now() - started,
      tool,
    );
  } finally {
    setRunning(false);
  }
}

function clearAll() {
  el.tool.value = "";
  el.kwargs.value = "";
  el.tool.error = false;
  el.kwargs.error = false;
  state.kvRows = [{ key: "", value: "" }];
  renderKv();
  remember({ tool: "", kwargs: "" });
  renderEmpty();
}

async function copyResult() {
  if (!state.lastText) return;

  try {
    await navigator.clipboard.writeText(state.lastText);
    toast("已复制到剪贴板");
    return;
  } catch {
    }

  const scratch = document.createElement("textarea");
  scratch.value = state.lastText;
  scratch.setAttribute("readonly", "");
  scratch.style.position = "fixed";
  scratch.style.opacity = "0";
  document.body.append(scratch);
  scratch.select();
  try {
    document.execCommand("copy");
    toast("已复制到剪贴板");
  } catch {
    toast("复制失败，请手动选中文本", "err");
  } finally {
    scratch.remove();
  }
}

function toggleAuthVisible() {
  state.authVisible = !state.authVisible;
  el.auth.type = state.authVisible ? "text" : "password";
  el.authReveal.innerHTML = iconSvg(state.authVisible ? "eye-off" : "eye", 20);
  el.authReveal.setAttribute(
    "aria-label",
    state.authVisible ? "隐藏 Token" : "显示 Token",
  );
}

function init() {
  hydrateIcons();
  renderEmpty();
  setServerStatus("idle", "未配置");
  el.serverCurrent.textContent = "尚未设置服务地址";
  el.serverCurrent.dataset.state = "idle";

  const saved = recall();
  forget("authorization");
  if (saved.server) el.server.value = saved.server;
  if (saved.tool) el.tool.value = saved.tool;
  if (saved.kwargs) el.kwargs.value = saved.kwargs;

  state.mode = saved.mode === "kv" ? "kv" : "json";
  const restored = parseKwargs(el.kwargs.value);
  state.kvRows = restored.ok
    ? Object.entries(restored.value).map(([key, value]) => ({
        key,
        value: valueToText(value),
      }))
    : [];
  if (state.kvRows.length === 0) state.kvRows.push({ key: "", value: "" });
  renderKv();
  applyModeUI();

  el.server.addEventListener("input", () => {
    el.server.error = false;
  });
  el.tool.addEventListener("input", () => {
    el.tool.error = false;
  });
  el.kwargs.addEventListener("input", () => {
    el.kwargs.error = false;
  });

  el.authReveal.addEventListener("click", toggleAuthVisible);
  el.authReveal.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggleAuthVisible();
    }
  });

  el.modeSet.addEventListener("segmented-button-set-selection", (event) => {
    if (applyingMode) return;
    const detail = event.detail ?? {};
    const next = detail.index === 1 ? "kv" : "json";
    if (!detail.selected) {
      applyModeUI();
      return;
    }
    if (!switchMode(next)) {
      setTimeout(applyModeUI, 0);
    }
  });

  el.kvAdd.addEventListener("click", () => {
    state.kvRows.push({ key: "", value: "" });
    renderKv();
    const last = el.kvRows.lastElementChild?.querySelector("md-filled-text-field");
    last?.focus();
  });

  el.serverSave.addEventListener("click", () => saveServer());
  el.run.addEventListener("click", runTool);
  el.clear.addEventListener("click", clearAll);
  el.copy.addEventListener("click", copyResult);

  const syncAppbar = () => {
    el.appbar.dataset.scrolled = String(window.scrollY > 2);
  };
  window.addEventListener("scroll", syncAppbar, { passive: true });
  syncAppbar();

  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      runTool();
    }
  });

  if (saved.server) {
    saveServer({ silent: true, address: saved.server });
  }
}

init();
