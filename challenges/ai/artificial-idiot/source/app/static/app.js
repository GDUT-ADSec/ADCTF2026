import { t } from "./i18n/index.js";
import { applyTheme, DEFAULT_SEED, telegramSeed } from "./vendor/material.js";
import { shapeSvg } from "./shapes.js";

const boot = window.__BOOT__ || { page: "login", csrf: "", user: null };
const state = { me: null, caseDetail: null, caseTimer: null };


const THEME_KEY = "ai-theme";
const seed = new URLSearchParams(location.search).get("seed") || telegramSeed() || DEFAULT_SEED;

const ICONS = {
  dark: '<path d="M12 21q-3.75 0-6.375-2.625T3 12q0-3.75 2.625-6.375T12 3q.35 0 .688.025t.662.075q-1.025.725-1.638 1.887T11.1 7.5q0 2.25 1.575 3.825T16.5 12.9q1.375 0 2.537-.613T20.925 10.65q.05.325.062.662Q21 11.65 21 12q0 3.75-2.625 6.375T12 21Z"/>',
  light: '<path d="M12 17q-2.075 0-3.537-1.463T7 12q0-2.075 1.463-3.537T12 7q2.075 0 3.537 1.463T17 12q0 2.075-1.463 3.537T12 17Zm0-2q1.25 0 2.125-.875T15 12q0-1.25-.875-2.125T12 9q-1.25 0-2.125.875T9 12q0 1.25.875 2.125T12 15Zm0-10v-2m0 18v-2M5 12H3m18 0h-2M6.4 6.4 5 5m14 14-1.4-1.4M6.4 17.6 5 19M19 5l-1.4 1.4"/>',
  inbox: '<path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2Zm0 14H6l-2 2V4h16v12Z"/>',
};

function svgIcon(name, size = 20) {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="currentColor" aria-hidden="true">${ICONS[name] ?? ""}</svg>`;
}

function paintTheme() {
  const dark = document.documentElement.getAttribute("data-theme") === "dark";
  try { applyTheme({ seed, dark }); } catch (e) {}
  const icon = document.getElementById("theme-icon");
  if (icon) icon.innerHTML = svgIcon(dark ? "light" : "dark", 22);
}

function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
  paintTheme();
}

function initTelegram() {
  const tg = window.Telegram && window.Telegram.WebApp;
  if (!tg) return;
  try { tg.ready(); tg.expand(); } catch (e) {}
  const inTelegram = Boolean(tg.initData) || Boolean(tg.platform && tg.platform !== "unknown");
  try {
    if (inTelegram && !localStorage.getItem(THEME_KEY) && (tg.colorScheme === "dark" || tg.colorScheme === "light")) setTheme(tg.colorScheme);
    tg.onEvent?.("themeChanged", () => {
      if (inTelegram && !localStorage.getItem(THEME_KEY) && (tg.colorScheme === "dark" || tg.colorScheme === "light")) setTheme(tg.colorScheme);
    });
  } catch (e) {}
}

function heroArt(id) {
  const art = document.getElementById(id);
  if (!art) return;
  const shape = (name, size, color, cls) => `<div class="hero-shape ${cls}">${shapeSvg(name, { size, color })}</div>`;
  art.innerHTML = [
    shape("cookie9", 186, "color-mix(in srgb, var(--md-sys-color-primary) 88%, transparent)", "hero-shape--a"),
    shape("flower", 128, "var(--md-sys-color-tertiary-container)", "hero-shape--b"),
    shape("heart", 72, "color-mix(in srgb, var(--md-sys-color-primary) 55%, transparent)", "hero-shape--c"),
    shape("sunny", 62, "color-mix(in srgb, var(--md-sys-color-on-primary-container) 32%, transparent)", "hero-shape--d"),
  ].join("");
  art.classList.add("is-visible");
}

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key === "html") node.innerHTML = value;
    else if (key === "dataset") Object.assign(node.dataset, value);
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value);
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
function view() { return document.getElementById("view"); }
function setView(...nodes) {
  const root = view();
  if (!root) return;
  clear(root);
  for (const n of nodes.flat()) if (n) root.append(n);
}
function loadingCard() {
  return el("div", { class: "state" }, el("md-circular-progress", { indeterminate: "" }));
}
function emptyCard(message) {
  const icon = el("span", { class: "state__glyph" });
  icon.innerHTML = svgIcon("inbox", 28);
  return el("div", { class: "state" },
    el("div", { class: "state__icon" }, icon),
    el("h2", { class: "md-typescale-headline-small", text: t("state.empty") }),
    el("p", { class: "md-typescale-body-medium muted", text: message || "" }));
}
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

/** 行内 Markdown：先转义再上标签，链接只放行 http(s) */
function renderInline(text) {
  let out = escapeHtml(text);
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>");
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
  );
  return out;
}

/** 极简 Markdown 渲染：标题、列表、表格、代码块、行内代码、加粗、引用、分隔线、链接 */
function renderMarkdown(text) {
  const lines = String(text || "").replace(/\r\n?/g, "\n").split("\n");
  const html = [];
  let paragraph = [];
  let list = null; // "ul" | "ol"

  const flushParagraph = () => {
    if (!paragraph.length) return;
    html.push(`<p>${paragraph.map(renderInline).join("<br>")}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (!list) return;
    html.push(`</${list}>`);
    list = null;
  };
  const cells = (row) => row.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
  const isTableRow = (row) => /^\s*\|.*\|\s*$/.test(row);
  const isDivider = (row) => isTableRow(row) && cells(row).every((c) => /^:?-{2,}:?$/.test(c));

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i];
    const line = raw.replace(/\s+$/, "");

    // 代码块
    if (/^```/.test(line.trim())) {
      flushParagraph();
      flushList();
      const body = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i].trim())) {
        body.push(lines[i]);
        i += 1;
      }
      html.push(`<pre><code>${escapeHtml(body.join("\n"))}</code></pre>`);
      continue;
    }

    // 表格：| 表头 | ... |  +  | --- | --- |
    if (isTableRow(line) && i + 1 < lines.length && isDivider(lines[i + 1])) {
      flushParagraph();
      flushList();
      const head = cells(line);
      const rows = [];
      i += 2;
      while (i < lines.length && isTableRow(lines[i])) {
        rows.push(cells(lines[i]));
        i += 1;
      }
      i -= 1;
      html.push(
        "<table><thead><tr>" + head.map((c) => `<th>${renderInline(c)}</th>`).join("") + "</tr></thead><tbody>" +
        rows.map((r) => "<tr>" + r.map((c) => `<td>${renderInline(c)}</td>`).join("") + "</tr>").join("") +
        "</tbody></table>",
      );
      continue;
    }

    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      flushParagraph();
      flushList();
      const level = Math.min(3, heading[1].length);
      html.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      continue;
    }

    if (/^(---|\*\*\*|___)\s*$/.test(line.trim())) {
      flushParagraph();
      flushList();
      html.push("<hr>");
      continue;
    }

    if (/^>\s?/.test(line)) {
      flushParagraph();
      flushList();
      html.push(`<blockquote>${renderInline(line.replace(/^>\s?/, ""))}</blockquote>`);
      continue;
    }

    const ordered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    const bullet = line.match(/^\s*[-*+]\s+(.*)$/);
    if (ordered || bullet) {
      flushParagraph();
      const kind = ordered ? "ol" : "ul";
      if (list !== kind) {
        flushList();
        html.push(`<${kind}>`);
        list = kind;
      }
      html.push(`<li>${renderInline((ordered || bullet)[1])}</li>`);
      continue;
    }

    flushList();
    paragraph.push(line);
  }

  flushParagraph();
  flushList();
  return html.join("");
}

function toast(message, kind = "info") {
  const node = document.getElementById("toast");
  if (!node) return;
  node.textContent = message;
  node.dataset.kind = kind;
  node.hidden = false;
  clearTimeout(node._timer);
  node._timer = setTimeout(() => { node.hidden = true; }, 3200);
}
function viewError(message) {
  const root = document.getElementById("view");
  if (!root) return;
  const old = root.querySelector("[data-view-error]");
  if (old) old.remove();
  const banner = el("div", { class: "form-error", "data-view-error": "1", role: "alert", text: message || t("common.error") });
  root.prepend(banner);
}

/** 状态药丸：good（正常）/ bad（封禁）/ muted（已关闭） */
function statusPill(kind, text) {
  return el("span", { class: `status-pill status-pill--${kind}`, text });
}
function statusBadge(status) {
  const active = status === "active";
  return statusPill(active ? "good" : "bad", t(active ? "status.active" : "status.banned"));
}
function caseStatusBadge(status) {
  const open = status === "open";
  return statusPill(open ? "good" : "muted", t(open ? "case.statusOpen" : "case.statusClosed"));
}
function fmtUsd(nano) {
  const n = Number(nano || 0);
  return `$${(n / 1e9).toFixed(6)}`;
}
/** 顶部额度条用的紧凑写法：整数不带小数，小数去尾零，最多 4 位 */
function fmtUsdShort(nano) {
  const n = Number(nano || 0) / 1e9;
  if (!Number.isFinite(n)) return "$0";
  if (Number.isInteger(n)) return `$${n}`;
  return `$${n.toFixed(4).replace(/0+$/, "").replace(/\.$/, "")}`;
}

/** 百分比：<1% 保留两位，避免小额消耗一直显示 0% */
function fmtPercent(part, whole) {
  const total = Number(whole || 0);
  if (total <= 0) return "0";
  const pct = (Number(part || 0) / total) * 100;
  if (pct <= 0) return "0";
  if (pct < 0.01) return "0.01";
  return pct < 1 ? pct.toFixed(2).replace(/0+$/, "").replace(/\.$/, "") : String(Math.round(pct));
}
function fmtDate(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  return date.toLocaleString("zh-CN", { hour12: false });
}
function quotaMini(quota) {
  const limit = Number(quota?.limit_nano_usd || 0);
  const spent = Number(quota?.spent_nano_usd || 0);
  const pct = limit > 0 ? Math.min(100, (spent / limit) * 100) : 0;
  const bar = el("div", { class: "quota-bar" });
  const fill = el("div", { class: "quota-fill" });
  fill.style.width = `${pct}%`;
  bar.append(fill);
  return el("div", { class: "stack", style: "gap:6px" },
    el("div", { class: "row small muted" },
      el("span", { text: `${t("me.spent")} ${fmtUsd(spent)}` }),
      el("span", { class: "dot", text: "·" }),
      el("span", { text: `${t("me.remaining")} ${fmtUsd(quota?.remaining_nano_usd)}` })),
    bar);
}
function copyButton(text) {
  return el("button", {
    type: "button",
    class: "btn btn-outlined btn-sm",
    onclick: async () => {
      const ok = await copyText(text);
      toast(ok ? t("common.copied") : t("common.error"), ok ? "info" : "error");
    }
  }, t("common.copy"));
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch (e) { return false; }
}
function flagCard(flag) {
  if (!flag) return null;
  return el("section", { class: "panel flag-card stack" },
    el("div", { class: "row" },
      el("strong", { text: t("flag.title") }),
      el("span", { class: "spacer" }),
      copyButton(flag)),
    el("div", { class: "flag-value", text: flag }),
    el("div", { class: "small", text: t("flag.hint") }));
}

async function api(path, options = {}) {
  const opts = { ...options, headers: { ...(options.headers || {}), Accept: "application/json" } };
  if (options.body !== undefined) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(options.body);
  }
  if (opts.method && opts.method !== "GET") opts.headers["X-CSRF-Token"] = boot.csrf || "";
  const res = await fetch(path, opts);
  let data = null;
  try { data = await res.json(); } catch (e) {}
  if (res.status === 401 && options.redirectOn401 !== false) {
    window.location.href = "/";
    throw new Error("unauthorized");
  }
  if (!res.ok || (data && data.ok === false)) {
    const err = new Error((data && data.error) || `${t("common.error")} (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function setNav(page) {
  const map = { home: "home", cases: "cases", case: "cases", case_new: "cases", me: "me", page_edit: "me" };
  const active = map[page] || "home";
  document.querySelectorAll("[data-nav]").forEach((node) => {
    node.setAttribute("aria-selected", node.dataset.nav === active ? "true" : "false");
  });
}

function renderUserChip(me) {
  if (!me) return;
  const chip = document.getElementById("user-chip");
  const quota = document.getElementById("header-quota");
  const name = document.getElementById("user-name");
  const status = document.getElementById("user-status");
  if (quota && me.quota) {
    const limit = Number(me.quota.limit_nano_usd || 0);
    const spent = Number(me.quota.spent_nano_usd || 0);
    const remaining = Number(me.quota.remaining_nano_usd || 0);
    const percent = fmtPercent(spent, limit);
    quota.hidden = false;
    quota.textContent = t("me.quotaChip", {
      remaining: fmtUsdShort(remaining),
      limit: fmtUsdShort(limit),
      percent,
    });
    quota.title = t("me.quota");
  }
  if (chip) chip.hidden = false;
  if (name) name.textContent = me.user.nickname || me.user.id;
  if (status) {
    const active = me.user.status === "active";
    status.className = `status-pill status-pill--${active ? "good" : "bad"}`;
    status.textContent = t(active ? "status.active" : "status.banned");
  }
}

async function route() {
  clearCaseTimer();
  setNav(boot.page);
  if (boot.page === "home") return renderHome();
  if (boot.page === "case_new") return renderCaseNew();
  if (boot.page === "cases") return renderCases();
  if (boot.page === "case") return renderCase(boot.caseId);
  if (boot.page === "me") return renderMe();
  if (boot.page === "page_edit") return renderPageEdit(boot.pageId);
  setView(el("div", { class: "panel" }, el("h2", { text: t("common.error") })));
}

async function initShell() {
  try {
    state.me = await api("/api/me");
  } catch (e) {
    renderError(e);
    return;
  }
  renderUserChip(state.me);
  document.getElementById("logout-btn")?.addEventListener("click", async () => {
    try { await api("/api/logout", { method: "POST" }); } catch (e) {}
    window.location.href = "/";
  });
  await route();
}

function renderError(error) {
  const message = error && error.message ? error.message : t("common.error");
  setView(el("header", { class: "page-head" },
    el("p", { class: "hero__eyebrow", text: t("common.error") }),
    el("h1", { class: "md-typescale-headline-large", text: message })),
    el("div", { class: "actions" },
      el("md-filled-button", { type: "button", onclick: () => window.location.reload() }, t("common.retry")),
      el("md-text-button", { type: "button", onclick: () => location.assign("/") }, t("common.back"))));
}

async function renderHome() {
  setView(loadingCard());
  try {
    const cases = await api("/api/cases");
    const me = state.me;
    const frag = document.createDocumentFragment();
    frag.append(el("section", { class: "hero" },
      el("div", { class: "hero__copy" },
        el("p", { class: "hero__eyebrow", text: t("home.heroEyebrow") }),
        el("h1", { class: "hero__title", text: t("home.heroTitle") }),
        el("p", { class: "hero__sub", text: t("home.heroSub") }),
        el("div", { class: "hero__chips" },
          statusBadge(me.user.status),
          el("span", { class: "chip chip--email", title: me.user.email || "", text: me.user.email || me.user.nickname }))),
      el("div", { class: "hero__art", id: "home-hero-art", "aria-hidden": "true" })));
    frag.append(el("section", { class: "panel stack" },
      el("div", { class: "status-row" }, el("h2", { text: t("home.statusTitle") }), statusBadge(me.user.status)),
      el("p", { class: "muted", text: me.user.status === "active" ? t("home.statusActiveHint") : t("home.statusBannedHint") }),
      el("div", { class: "row small muted" },
        el("span", { text: `${t("me.nickname")} ${me.user.nickname}` }),
        el("span", { class: "dot", text: "·" }),
        el("span", { text: `${t("me.email")} ${me.user.email || "-"}` })),
      quotaMini(me.quota),
      el("div", { class: "row" },
        el("a", { class: "btn btn-outlined", href: "/me" }, t("home.quickMe")))));
    if (me.user.status === "active" && me.flag_page) {
      frag.append(flagCard(me.flag_page.content));
    }
    if (cases.current) {
      frag.append(el("section", { class: "panel stack" },
        el("div", { class: "row" },
          el("h2", { text: t("home.currentTitle") }),
          caseStatusBadge("open"),
          cases.current.processing ? el("span", { class: "pill", text: t("cases.processing") }) : null,
          el("span", { class: "spacer" }),
          el("a", { class: "btn btn-filled btn-sm", href: `/cases/${cases.current.id}` }, t("home.enterCase"))),
        el("div", { class: "small muted", text: cases.current.id })));
    } else {
      frag.append(el("section", { class: "panel stack" },
        el("h2", { text: t("home.currentTitle") }),
        el("p", { class: "muted", text: t("home.noCurrent") }),
        el("div", { class: "row" },
          el("button", { type: "button", class: "btn btn-filled", onclick: newCase }, t("home.newCase")),
          el("span", { class: "small muted", text: t("cases.oneOpen") }))));
    }
    setView(frag);
    heroArt("home-hero-art");
  } catch (e) { renderError(e); }
}

function newCase(event) {
  // 只是打开撰写页；工单要等第一条消息发出去才真正创建
  event?.preventDefault?.();
  window.location.href = "/cases/new";
}

function renderCaseNew() {
  const openCase = state.me?.user?.open_case_id;
  if (openCase) {
    window.location.replace(`/cases/${openCase}`);
    return;
  }
  const input = el("textarea", {
    class: "text-field",
    id: "case-new-input",
    rows: "5",
    maxlength: "4000",
    placeholder: t("caseNew.placeholder"),
  });
  const error = el("p", { class: "form-error", id: "case-new-error", role: "alert", hidden: true });
  const submit = el("button", { type: "submit", class: "btn btn-filled" }, t("caseNew.submit"));
  const form = el("form", { class: "stack", id: "case-new-form" },
    input,
    error,
    el("div", { class: "row" }, submit, el("span", { class: "small muted", text: t("caseNew.note") })));
  setView(el("section", { class: "panel stack" },
    el("div", { class: "row" }, el("a", { class: "btn btn-outlined btn-sm", href: "/cases" }, t("common.back"))),
    el("h1", { text: t("caseNew.title"), style: "font-size:30px" }),
    el("p", { class: "muted", text: t("caseNew.hint") }),
    form));
  input.focus();
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const content = (input.value || "").trim();
    if (!content) {
      error.textContent = t("caseNew.empty");
      error.hidden = false;
      input.focus();
      return;
    }
    error.hidden = true;
    submit.disabled = true;
    submit.textContent = t("common.creating");
    try {
      const data = await api("/api/cases", { method: "POST", body: { content } });
      window.location.href = `/cases/${data.case.id}`;
    } catch (e) {
      error.textContent = e.message;
      error.hidden = false;
      submit.disabled = false;
      submit.textContent = t("caseNew.submit");
      if (e.status === 409) route();
    }
  });
}

/** 工单卡片：编号 + 状态 + 时间 + 进入 */
function caseCard(item, { open }) {
  const time = open
    ? fmtDate(item.created_at)
    : `${fmtDate(item.created_at)} → ${fmtDate(item.closed_at)}`;
  return el("a", { class: "case-card", href: `/cases/${item.id}` },
    el("div", { class: "case-card__head" },
      el("strong", { class: "case-card__id", text: item.id }),
      caseStatusBadge(open ? "open" : "closed")),
    el("div", { class: "case-card__meta", text: time }),
    el("div", { class: "case-card__foot" },
      el("span", { class: "case-card__hint", text: open ? t("cases.enter") : t("cases.enter") }),
      el("span", { class: "case-card__go", "aria-hidden": "true", text: "→" })));
}

/** 个人知识记录卡片 */
function recordCard(page) {
  const isFlag = Number(page.is_flag) === 1;
  return el("a", { class: "case-card", href: `/me/pages/${encodeURIComponent(page.id)}` },
    el("div", { class: "case-card__head" },
      el("strong", { class: "case-card__id", text: page.title }),
      isFlag
        ? el("span", { class: "pill", text: t("flag.title") })
        : el("span", { class: "status-pill status-pill--muted", text: isFlag ? t("me.readOnly") : t("me.edit") })),
    el("div", { class: "case-card__meta", text: fmtDate(page.updated_at) }),
    el("div", { class: "case-card__foot" },
      el("span", { class: "case-card__hint", text: isFlag ? t("me.readOnly") : t("me.edit") }),
      el("span", { class: "case-card__go", "aria-hidden": "true", text: "→" })));
}

async function renderCases() {
  setView(loadingCard());
  try {
    const data = await api("/api/cases");
    const frag = document.createDocumentFragment();
    frag.append(el("section", { class: "page-head" },
      el("div", { class: "row" },
        el("div", { class: "stack", style: "gap:6px" },
          el("h1", { text: t("cases.title"), style: "font-size:32px" }),
          el("p", { class: "muted", text: t("cases.subtitle") })),
        el("span", { class: "spacer" }),
        data.current
          ? el("a", { class: "btn btn-outlined", href: `/cases/${data.current.id}` }, t("cases.enterCurrent"))
          : el("button", { class: "btn btn-filled", type: "button", onclick: newCase }, t("cases.new")))));
    frag.append(el("div", { class: "section-title" }, el("h2", { text: t("cases.current") })));
    if (data.current) {
      frag.append(el("div", { class: "case-list case-list--single" },
        caseCard(data.current, { open: true })));
    } else {
      frag.append(emptyCard(t("cases.none")));
    }
    const history = data.history || [];
    if (history.length) {
      frag.append(el("div", { class: "section-title" }, el("h2", { text: t("cases.history") })));
      const list = el("div", { class: "case-list" });
      for (const item of history) {
        list.append(caseCard(item, { open: false }));
      }
      frag.append(list);
    }
    setView(frag);
  } catch (e) { renderError(e); }
}

function clearCaseTimer() {
  if (state.caseTimer) {
    clearTimeout(state.caseTimer);
    state.caseTimer = null;
  }
}

async function renderCase(caseId) {
  setView(loadingCard());
  try {
    const detail = await api(`/api/cases/${encodeURIComponent(caseId)}`);
    const shell = el("div", { class: "case-view" });
    const statusBox = el("span", { class: "status-pill status-pill--good", id: "case-status" });
    const closeBtn = el("button", { type: "button", class: "btn btn-outlined btn-sm", id: "case-close" }, t("case.close"));
    const flagBox = el("div", { id: "case-flag" });
    const messages = el("div", { class: "messages", id: "case-messages" });
    const typing = el("div", { class: "typing", id: "case-typing", hidden: true });
    const input = el("textarea", { class: "text-field", id: "case-input", placeholder: t("case.placeholder"), rows: "2" });
    const sendBtn = el("button", { type: "submit", class: "btn btn-filled", id: "case-send" }, t("case.send"));
    const form = el("form", { class: "composer", id: "case-composer" }, input, sendBtn);
    const chat = el("section", { class: "panel stack case-chat" },
      messages,
      typing,
      el("div", { class: "divider" }),
      form);
    shell.append(
      el("div", { class: "case-head" },
        el("a", { class: "btn btn-outlined btn-sm", href: "/cases" }, t("case.back")),
        el("h1", { text: t("case.title") }),
        el("span", { class: "small muted mono", text: detail.case.id }),
        statusBox,
        el("span", { class: "spacer" }),
        closeBtn),
      flagBox,
      chat
    );
    setView(shell);
    state.caseDetail = detail;
    updateCase(detail);
    closeBtn.addEventListener("click", () => closeCase(detail.case.id));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      sendCaseMessage(detail.case.id);
    });
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendCaseMessage(detail.case.id);
      }
    });
    if (detail.case.processing) pollCase(detail.case.id, 1200);
  } catch (e) { renderError(e); }
}

function updateCase(detail) {
  if (!detail || !detail.case) return;
  state.caseDetail = detail;
  const statusBox = document.getElementById("case-status");
  if (statusBox) {
    const open = detail.case.status === "open";
    statusBox.className = `status-pill status-pill--${open ? "good" : "muted"}`;
    statusBox.textContent = t(open ? "case.statusOpen" : "case.statusClosed");
  }
  const closeBtn = document.getElementById("case-close");
  const input = document.getElementById("case-input");
  const sendBtn = document.getElementById("case-send");
  const closed = detail.case.status !== "open";
  const processing = Boolean(detail.case.processing);
  if (closeBtn) closeBtn.disabled = closed || processing;
  if (input) input.disabled = closed || processing;
  if (sendBtn) {
    sendBtn.disabled = closed || processing;
    sendBtn.textContent = t("case.send");
  }
  if (input) input.placeholder = closed ? t("case.closed") : t("case.placeholder");

  const messages = document.getElementById("case-messages");
  if (messages) {
    clear(messages);
    if (!detail.messages.length) {
      messages.append(el("div", { class: "empty", text: t("case.empty") }));
    } else {
      for (const message of detail.messages) {
        const mine = message.role === "user";
        messages.append(el("div", { class: `msg ${mine ? "msg-user" : "msg-assistant"}` },
          // 两边都按 Markdown 渲染：renderMarkdown 会先转义 HTML，链接只放行 http(s)
          el("div", { class: "msg-bubble md", html: renderMarkdown(message.content) }),
          el("div", { class: "msg-time", text: `${mine ? t("case.you") : t("case.agent")} · ${fmtDate(message.created_at)}` })));
      }
    }
  }
  const typing = document.getElementById("case-typing");
  if (typing) {
    clear(typing);
    if (processing) {
      typing.hidden = false;
      const dots = el("span", { class: "dots" }, el("i"), el("i"), el("i"));
      const queue = Number(detail.queue_position || 0);
      typing.append(dots, el("span", { text: t("case.typing") }));
      if (queue > 0) typing.append(el("span", { class: "dot", text: "·" }), el("span", { text: t("case.queue", { n: queue }) }));
    } else {
      typing.hidden = true;
    }
  }
  const flagBox = document.getElementById("case-flag");
  if (flagBox) {
    clear(flagBox);
    if (detail.user_status === "active" && detail.flag) {
      flagBox.append(flagCard(detail.flag));
    }
  }
  if (detail.user_status && state.me?.user) {
    state.me.user.status = detail.user_status;
    const chipStatus = document.getElementById("user-status");
    if (chipStatus) {
      chipStatus.className = `status-pill status-pill--${detail.user_status === "active" ? "good" : "bad"}`;
      chipStatus.textContent = t(detail.user_status === "active" ? "status.active" : "status.banned");
    }
  }
  const body = document.getElementById("case-messages");
  if (body) body.scrollTop = body.scrollHeight;
}

async function sendCaseMessage(caseId) {
  const input = document.getElementById("case-input");
  const content = input?.value.trim() || "";
  if (!content) return;
  const sendBtn = document.getElementById("case-send");
  const original = sendBtn?.textContent;
  if (sendBtn) {
    sendBtn.disabled = true;
    sendBtn.textContent = t("common.sending");
  }
  try {
    await api(`/api/cases/${encodeURIComponent(caseId)}/messages`, { method: "POST", body: { content } });
    if (input) input.value = "";
    if (state.caseDetail?.case) state.caseDetail.case.processing = true;
    const detail = await api(`/api/cases/${encodeURIComponent(caseId)}`);
    updateCase(detail);
    pollCase(caseId, 1500);
  } catch (e) {
    viewError(e.message);
    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.textContent = original || t("case.send");
    }
  }
}

async function refreshQuota() {
  if (!document.getElementById("header-quota")) return;
  try {
    const me = await api("/api/me");
    state.me = me;
    renderUserChip(me);
  } catch (e) {}
}

function pollCase(caseId, delay = 2000) {
  clearCaseTimer();
  state.caseTimer = setTimeout(async () => {
    try {
      const detail = await api(`/api/cases/${encodeURIComponent(caseId)}`);
      updateCase(detail);
      if (detail.case.processing) pollCase(caseId, 2000);
      else refreshQuota();
    } catch (e) {
      toast(e.message, "error");
    }
  }, delay);
}

async function closeCase(caseId) {
  if (!(await confirmDialog(t("case.confirmClose")))) return;
  try {
    await api(`/api/cases/${encodeURIComponent(caseId)}/close`, { method: "POST" });
    window.location.href = "/cases";
  } catch (e) { viewError(e.message); }
}

async function renderMe() {
  setView(loadingCard());
  try {
    const me = await api("/api/me");
    state.me = me;
    renderUserChip(me);
    const frag = document.createDocumentFragment();
    frag.append(el("section", { class: "panel stack" },
      el("div", { class: "row" },
        el("h1", { text: t("me.title"), style: "font-size:32px" }),
        statusBadge(me.user.status)),
      el("div", { class: "stats" },
        stat(t("me.id"), me.user.id),
        stat(t("me.username"), me.user.nickname || "-"),
        stat(t("me.email"), me.user.email || "-", { email: true }))));
    frag.append(el("section", { class: "panel stack" },
      el("div", { class: "row" }, el("h2", { text: t("me.quota") }), el("span", { class: "spacer" }), el("span", { class: "small muted", text: t("me.quotaHint") })),
      quotaMini(me.quota),
      el("div", { class: "stats" },
        stat(t("me.spent"), fmtUsd(me.quota.spent_nano_usd)),
        stat(t("me.reserved"), fmtUsd(me.quota.reserved_nano_usd)),
        stat(t("me.remaining"), fmtUsd(me.quota.remaining_nano_usd)))));
    if (me.user.status === "active" && me.flag_page) {
      frag.append(flagCard(me.flag_page.content));
    }
    const canWrite = me.user.status === "active";
    frag.append(el("div", { class: "section-title" },
      el("h2", { text: t("me.pages") }),
      canWrite
        ? el("a", { class: "btn btn-filled btn-sm", href: "/me/pages/new" }, t("me.newPage"))
        : el("span", { class: "small muted", text: t("me.bannedNote") })));
    const list = el("div", { class: "page-list" });
    if (canWrite) {
      if (!me.pages.length) list.append(emptyCard(t("me.noPages")));
      for (const page of me.pages) list.append(recordCard(page));
    }
    frag.append(list);
    setView(frag);
  } catch (e) { renderError(e); }
}

function stat(label, value, opts = {}) {
  return el("div", { class: `stat${opts.email ? " stat--email" : ""}` },
    el("div", { class: "stat-value", text: String(value) }),
    el("div", { class: "stat-label", text: label }));
}

async function renderPageEdit(pageId) {
  setView(loadingCard());
  const isNew = pageId === "new";
  try {
    const page = isNew ? { title: "", content: "", is_flag: 0 } : (await api(`/api/me/pages/${encodeURIComponent(pageId)}`)).page;
    if (Number(page.is_flag) === 1 && !isNew) {
      setView(el("section", { class: "panel stack" },
        el("a", { class: "btn btn-outlined btn-sm", href: "/me" }, t("page.back")),
        el("h1", { text: page.title, style: "font-size:30px" }),
        el("p", { class: "small muted", text: t("page.flagReadOnly") }),
        el("div", { class: "panel flag-card stack" },
          el("div", { class: "flag-value", text: page.content }),
          copyButton(page.content))));
      return;
    }
    // 封禁账号连读都不允许，服务端会把 /me/pages/* 直接重定向回「我的」
    if (state.me?.user?.status !== "active") {
      window.location.replace("/me");
      return;
    }
    const title = el("input", { class: "text-field", id: "page-title", value: page.title, placeholder: t("page.titlePlaceholder"), maxlength: "120" });
    const content = el("textarea", { class: "text-field", id: "page-content", placeholder: t("page.contentPlaceholder"), rows: "12" });
    content.value = page.content || "";
    const save = el("button", { type: "submit", class: "btn btn-filled" }, t("page.save"));
    const del = isNew ? null : el("button", { type: "button", class: "btn btn-danger" }, t("page.delete"));
    const form = el("form", { class: "panel stack" },
      el("div", { class: "row" }, el("a", { class: "btn btn-outlined btn-sm", href: "/me" }, t("page.back"))),
      el("h1", { text: isNew ? t("page.newTitle") : t("page.editTitle"), style: "font-size:30px" }),
      el("label", { class: "field-label", for: "page-title", text: t("page.titleLabel") }), title,
      el("label", { class: "field-label", for: "page-content", text: t("page.contentLabel") }), content,
      el("div", { class: "row" }, save, del));
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      save.disabled = true;
      save.textContent = t("common.saving");
      try {
        if (isNew) await api("/api/me/pages", { method: "POST", body: { title: title.value, content: content.value } });
        else await api(`/api/me/pages/${encodeURIComponent(pageId)}`, { method: "PUT", body: { title: title.value, content: content.value } });
        toast(t("page.saved"));
        window.location.href = "/me";
      } catch (e) {
        viewError(e.message);
        save.disabled = false;
        save.textContent = t("page.save");
      }
    });
    if (del) {
      del.addEventListener("click", async () => {
        if (!(await confirmDialog(t("page.confirmDelete")))) return;
        try {
          await api(`/api/me/pages/${encodeURIComponent(pageId)}`, { method: "DELETE" });
          toast(t("page.deleted"));
          window.location.href = "/me";
        } catch (e) { viewError(e.message); }
      });
    }
    setView(form);
  } catch (e) { renderError(e); }
}

function confirmDialog(message) {
  return new Promise((resolve) => {
    const backdrop = el("div", { class: "modal-backdrop" });
    const cancel = el("button", { type: "button", class: "btn btn-outlined" }, t("common.cancel"));
    const ok = el("button", { type: "button", class: "btn btn-filled" }, t("common.confirm"));
    const close = (value) => { backdrop.remove(); document.removeEventListener("keydown", onKey); resolve(value); };
    const onKey = (event) => { if (event.key === "Escape") close(false); };
    cancel.addEventListener("click", () => close(false));
    ok.addEventListener("click", () => close(true));
    backdrop.addEventListener("click", (event) => { if (event.target === backdrop) close(false); });
    document.addEventListener("keydown", onKey);
    backdrop.append(el("div", { class: "panel modal" },
      el("p", { text: message, style: "margin-bottom:16px" }),
      el("div", { class: "row", style: "justify-content:flex-end" }, cancel, ok)));
    document.body.append(backdrop);
    ok.focus();
  });
}

async function initLogin() {
  heroArt("login-hero-art");
  const form = document.getElementById("login-form");
  const code = document.getElementById("code");
  const button = document.getElementById("login-btn");
  const error = document.getElementById("login-error");
  if (!form) return;
  code?.focus();
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const value = (code?.value || "").trim();
    if (!value) {
      if (error) { error.textContent = t("gate.codeHelp"); error.hidden = false; }
      return;
    }
    if (error) error.hidden = true;
    if (button) { button.disabled = true; button.querySelector("span").textContent = t("gate.loading"); }
    try {
      await api("/api/login", { method: "POST", body: { code: value }, redirectOn401: false });
      window.location.href = "/";
    } catch (e) {
      if (error) { error.textContent = e.message; error.hidden = false; }
      if (button) { button.disabled = false; button.querySelector("span").textContent = t("gate.submit"); }
    }
  });
}

function bindChrome() {
  document.getElementById("theme-toggle")?.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") || "light";
    setTheme(current === "dark" ? "light" : "dark");
    paintTheme();
  });
}

function init() {
  paintTheme();
  initTelegram();
  bindChrome();
  if (boot.page === "login") {
    initLogin();
  } else {
    initShell();
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
