(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  // Must match app/sessions.py PROTOCOL; a stale cached bundle shows a clear
  // message instead of failing silently.
  const PROTOCOL = 3;
  const S = {
    ws: null,
    sid: null,
    layout: null,
    phrase: "",
    entry: true,
    entryProgress: 0,
    token: null,
    shift: false,
    ctrl: false,
    challenge: null,
    budget: 80,
    trust: 90,
    aiCount: 0,
    challengeEvery: 5,
    term: null,
    fit: null,
    keyEls: {},
    decoder: new TextDecoder(),
    gotHello: false,
    demo: false,
    retryTimer: null,
    connectTimer: null,
    pingTimer: null,
    lastPointer: 0,
    lastSize: null,
    ended: false,
    solved: false,
    aiOnline: true,
    avatar: "idle",
    avatarUntil: 0,
    pendingEnter: false,
  };

  function setText(id, text) {
    const el = $(id);
    if (el) el.textContent = text;
  }

  function stripAnsi(text) {
    return String(text)
      .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "")
      .replace(/\x1b\][^\x07]*\x07/g, "");
  }

  function write(text) {
    if (!text) return;
    if (S.term) {
      S.term.write(text);
      return;
    }
    const fb = $("fallback");
    if (!fb) return;
    fb.hidden = false;
    // Honour the shell's clear sequence in the fallback renderer too.
    if (String(text).includes("\x1b[2J")) fb.textContent = "";
    fb.textContent += stripAnsi(text);
    fb.scrollTop = fb.scrollHeight;
  }

  function initTerminal() {
    const host = $("terminal");
    if (!host) return;
    const TerminalCtor = window.Terminal || (window.xterm && window.xterm.Terminal);
    if (!TerminalCtor) {
      $("fallback").hidden = false;
      write("[AIOS] xterm.js unavailable; using fallback renderer.\n");
      return;
    }
    const term = new TerminalCtor({
      disableStdin: true,
      cursorBlink: true,
      convertEol: true,
      scrollback: 4000,
      fontFamily: '"JetBrains Mono", "Cascadia Code", Consolas, monospace',
      fontSize: 13,
      lineHeight: 1.35,
      theme: {
        background: "#070d11",
        foreground: "#c8d8d8",
        cursor: "#54e6d6",
        selectionBackground: "#1e4a4d",
        black: "#0a1117",
        red: "#ff6b7a",
        green: "#8df59a",
        yellow: "#ffbd59",
        blue: "#58a6ff",
        magenta: "#d08cff",
        cyan: "#54e6d6",
        white: "#d7e6e4",
        brightBlack: "#6f8588",
        brightRed: "#ff8e99",
        brightGreen: "#b4ffbd",
        brightYellow: "#ffd28a",
        brightBlue: "#8ec7ff",
        brightMagenta: "#e0b0ff",
        brightCyan: "#9bfff1",
        brightWhite: "#ffffff",
      },
    });
    const FitCtor = (window.FitAddon && (window.FitAddon.FitAddon || window.FitAddon)) || null;
    if (FitCtor) {
      try {
        const fit = new FitCtor();
        term.loadAddon(fit);
        S.fit = fit;
      } catch (err) {
        S.fit = null;
      }
    }
    term.open(host);
    // Exposed for end-to-end tests (scrollback checks) and debugging.
    window.__aiosTerm = term;
    if (S.fit) {
      try { S.fit.fit(); } catch (err) { /* ignore */ }
    }
    S.term = term;
    syncSize();
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => {
        if (S.fit) {
          try { S.fit.fit(); } catch (err) { /* ignore */ }
        }
        syncSize();
      });
      ro.observe(host);
    }
    window.addEventListener("resize", () => {
      if (S.fit) {
        try { S.fit.fit(); } catch (err) { /* ignore */ }
      }
      syncSize();
    });
    write("\x1b[38;5;51m[AIOS]\x1b[0m link established; awaiting neural handshake.\r\n");
  }

  // The PTY starts at a fixed 100x32; the browser knows the real geometry.
  // Without this vi draws more rows than the terminal has and the screen
  // scrolls, which shifts the whole editor.
  function syncSize() {
    if (!S.term || !S.ws || S.ws.readyState !== WebSocket.OPEN) return;
    const cols = S.term.cols || 100;
    const rows = S.term.rows || 32;
    if (S.lastSize && S.lastSize[0] === cols && S.lastSize[1] === rows) return;
    S.lastSize = [cols, rows];
    send({ type: "resize", cols, rows });
  }

  function setConn(on, text, offline) {
    const dot = $("conn-dot");
    if (dot) {
      dot.classList.toggle("on", !!on && !offline);
      dot.classList.toggle("off", !!offline);
    }
    setText("conn-text", text);
  }

  function envReport() {
    let webgl = "";
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
      if (gl) {
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        webgl = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "webgl";
      }
    } catch (err) {
      webgl = "unavailable";
    }
    return {
      webdriver: !!navigator.webdriver,
      ua: navigator.userAgent,
      plugins: navigator.plugins ? navigator.plugins.length : 0,
      webgl,
      screen: [screen.width, screen.height],
      outerWidth: window.outerWidth,
      outerHeight: window.outerHeight,
    };
  }

  function send(obj) {
    if (!S.ws || S.ws.readyState !== WebSocket.OPEN) return false;
    try {
      S.ws.send(JSON.stringify(obj));
      return true;
    } catch (err) {
      return false;
    }
  }

  function requestSync() {
    send({ type: "sync" });
  }

  // Keepalive: reverse tunnels drop idle sockets, and the pong doubles as a
  // budget tick so a reading player still sees the counter age.
  function startHeartbeat() {
    stopHeartbeat();
    S.pingTimer = setInterval(() => {
      if (S.ws && S.ws.readyState === WebSocket.OPEN) {
        S.ws.send(JSON.stringify({ type: "ping", ts: Date.now() }));
      }
    }, 20000);
  }

  function stopHeartbeat() {
    if (S.pingTimer) {
      clearInterval(S.pingTimer);
      S.pingTimer = null;
    }
  }

  function connect() {
    if (location.protocol === "file:") {
      demoMode("file preview: backend not running");
      return;
    }
    const proto = location.protocol === "https:" ? "wss" : "ws";
    let ws;
    try {
      ws = new WebSocket(`${proto}://${location.host}/ws`);
    } catch (err) {
      demoMode("websocket unavailable");
      return;
    }
    S.ws = ws;
    setConn(false, "linking...");

    ws.onopen = () => {
      setConn(true, "link up");
      send({ type: "env", env: envReport() });
      send({ type: "focus", focused: document.hasFocus(), visibility: document.visibilityState });
      startHeartbeat();
      if (S.retryTimer) {
        clearTimeout(S.retryTimer);
        S.retryTimer = null;
      }
    };

    ws.onmessage = (event) => {
      let msg;
      try { msg = JSON.parse(event.data); } catch (err) { return; }
      handle(msg);
    };

    ws.onclose = () => {
      stopHeartbeat();
      setConn(false, "link down");
      if (!S.gotHello) {
        demoMode("backend offline; showing UI preview");
      }
      if (!S.retryTimer) {
        S.retryTimer = setTimeout(() => {
          S.retryTimer = null;
          connect();
        }, 3500);
      }
    };

    ws.onerror = () => {
      setConn(false, "link error");
    };
  }

  function handle(msg) {
    switch (msg.type) {
      case "hello":
        if (Number(msg.protocol ?? -1) !== PROTOCOL) {
          write("\r\n\x1b[38;5;203m[AIOS] client assets out of date; hard refresh (Ctrl+Shift+R).\x1b[0m\r\n");
          setConn(false, "client outdated", true);
          return;
        }
        S.gotHello = true;
        S.demo = false;
        S.sid = msg.sid;
        S.layout = msg.layout;
        S.phrase = msg.phrase || "";
        S.entry = !!msg.entry;
        S.entryProgress = 0;
        // A reconnect gets a fresh behaviour token.
        S.token = null;
        S.budget = Number(msg.budget ?? 80);
        S.trust = Number(msg.trust ?? 90);
        S.challengeEvery = Number(msg.challenge_every ?? 5);
        setText("sid-text", S.sid ? S.sid.slice(0, 10) + "…" : "");
        renderKeyboard();
        updateOverlay();
        if (!S.entry) {
          hideOverlay();
          setText("tty-state", "ready");
        } else {
          showOverlay();
          setText("tty-state", "handshake");
        }
        if (msg.ai_online === false) {
          // Gateway has no usable LLM backend: show the red indicator.
          setConn(false, "ai offline", true);
          S.aiOnline = false;
          setAvatar("disconnected");
        } else {
          setConn(true, "link up");
          S.aiOnline = true;
          syncAvatar();
        }
        updateStatus();
        syncSize();
        break;
      case "session_end":
        S.ended = true;
        setAvatar("disconnected");
        setConn(false, "session closed", true);
        setText("tty-state", "closed");
        write("\r\n\x1b[38;5;203m[AIOS] session ended. Refresh to start a new session.\x1b[0m\r\n");
        break;
      case "output":
        if (msg.data) {
          try {
            const bin = atob(msg.data);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            write(S.decoder.decode(bytes, { stream: true }));
          } catch (err) {
            write("[decode error]\r\n");
          }
        }
        break;
      case "behavior_token":
        S.token = msg.token || null;
        if (S.token && S.pendingEnter) {
          S.pendingEnter = false;
          sendSubmit();
          sendKey("Enter", "\r", "physical", null, null, true);
        }
        break;
      case "entry_ok":
        S.entry = false;
        setAvatar("happy", 4000);
        hideOverlay();
        updateOverlay();
        clearHot();
        setText("tty-state", "ready");
        write("\r\n\x1b[38;5;120m[AIOS] handshake accepted.\x1b[0m\r\n");
        break;
      case "gate":
        if (msg.kind === "entry") {
          S.entry = true;
          S.phrase = msg.phrase || S.phrase;
          S.entryProgress = Number(msg.progress ?? S.entryProgress);
          updateOverlay(!!msg.error);
          showOverlay();
        } else if (msg.kind === "tap") {
          S.challenge = { key: msg.key, deadline: msg.deadline };
          highlight(msg.key, true, true);
          const gate = $("gate-msg");
          if (gate) {
            gate.textContent = `认知抽查：点击高亮键 ${String(msg.key).toUpperCase()}（10 秒）`;
            gate.classList.remove("error");
          }
          setText("tty-state", "verify");
        }
        break;
      case "gate_ok":
        S.challenge = null;
        clearHot();
        setText("tty-state", "ready");
        {
          const gate = $("gate-msg");
          if (gate) {
            gate.textContent = msg.reason === "ok" ? "认知链路已确认。" : "已进入慢速模式；可以继续。";
            gate.classList.remove("error");
          }
        }
        break;
      case "status":
        S.budget = Number(msg.budget ?? S.budget);
        S.trust = Number(msg.trust ?? S.trust);
        S.aiCount = Number(msg.ai_count ?? S.aiCount);
        updateStatus();
        syncAvatar();
        break;
      case "avatar":
        if (S.solved) break;  // the recovered face is final
        if (msg.state === "thinking") setAvatar("thinking", 30000);
        else if (msg.state === "confused") setAvatar("confused", 8000);
        else if (msg.state === "happy") setAvatar("happy", 5000);
        else if (msg.state === "corrupted") setAvatar("corrupted", 9000);
        else {
          S.avatarUntil = 0;
          syncAvatar();
        }
        break;
      case "error":
        if (msg.code === "verification_expired") {
          // Transparent retry: ask for a fresh token and replay the Enter.
          S.pendingEnter = true;
          requestSync();
        } else if (msg.code !== "bad_click") {
          write(`\r\n\x1b[38;5;203m[AIOS] ${msg.message || msg.code}\x1b[0m\r\n`);
        }
        break;
      case "pong":
        break;
      case "solved":
        celebrate();
        break;
      default:
        break;
    }
  }

  const AVATAR_LABEL = {
    idle: "IDLE",
    thinking: "THINKING",
    confused: "CONFUSED",
    happy: "HAPPY",
    alert: "ALERT",
    corrupted: "CORRUPTED",
    disconnected: "LINK LOST",
  };

  function setAvatar(state, holdMs = 0) {
    const img = $("avatar");
    if (!img) return;
    const name = AVATAR_LABEL[state] ? state : "idle";
    if (name !== S.avatar) {
      S.avatar = name;
      img.src = `/static/avatars/${name}.webp`;
      img.classList.toggle("alert", name === "alert");
      img.classList.toggle("corrupted", name === "corrupted");
      img.classList.toggle("offline", name === "disconnected");
      setText("avatar-tag", `AI-CHAN.AIC / ${AVATAR_LABEL[name]}`);
    }
    S.avatarUntil = holdMs ? performance.now() + holdMs : 0;
  }

  function syncAvatar() {
    // Recovery is final: the warm face must survive disconnect/trust logic.
    if (S.solved) return;
    // Transient expressions (thinking / confused / happy) win until they expire.
    if (S.avatarUntil && performance.now() < S.avatarUntil) return;
    if (S.ended || !S.aiOnline) {
      setAvatar("disconnected");
      return;
    }
    if (S.trust < 40) {
      setAvatar("alert");
      return;
    }
    setAvatar("idle");
  }

  // The researcher recovered the flag: her weights are reset, the [static] is
  // gone and the link runs warm.  Sticky - nothing may overwrite it.
  function celebrate() {
    S.solved = true;
    S.avatarUntil = 0;
    S.demo = false;
    const img = $("avatar");
    if (img) {
      if (S.avatar !== "happy") {
        S.avatar = "happy";
        img.src = "/static/avatars/happy.webp";
      }
      img.classList.remove("alert", "corrupted", "offline");
      img.classList.add("warm");
    }
    const frame = $("avatar-frame");
    if (frame) frame.classList.add("warm");
    const tag = $("avatar-tag");
    if (tag) {
      tag.classList.add("warm");
      tag.textContent = "AI-CHAN.AIC / RECOVERED";
    }
    setText("tty-state", "recovered");
  }

  function updateStatus() {
    setText("budget", String(S.budget));
    setText("ai-count", String(S.aiCount));
    const left = S.challengeEvery ? (S.challengeEvery - (S.aiCount % S.challengeEvery)) : S.challengeEvery;
    setText("challenge-in", String(left));
    const badge = $("trust-badge");
    if (badge) {
      badge.textContent = `trust ${S.trust}`;
      badge.style.color = S.trust >= 70 ? "var(--cyan)" : S.trust >= 40 ? "var(--amber)" : "var(--red)";
    }
  }

  function showOverlay() {
    const el = $("overlay");
    if (el) el.classList.remove("hidden");
  }

  function hideOverlay() {
    const el = $("overlay");
    if (el) el.classList.add("hidden");
  }

  function updateOverlay(error) {
    const phrase = $("phrase");
    if (phrase) phrase.textContent = S.phrase || "............";
    const label = $("handshake-label");
    if (label) label.textContent = S.entry ? "TYPE THE PHRASE" : "HANDSHAKE COMPLETE";
    const op = $("overlay-phrase");
    if (op) op.textContent = S.phrase || "............";
    const pct = S.phrase ? Math.min(100, (S.entryProgress / S.phrase.length) * 100) : 0;
    const bar = $("progress");
    if (bar) bar.style.width = `${pct}%`;
    const obar = $("overlay-bar");
    if (obar) obar.style.width = `${pct}%`;
    const gate = $("gate-msg");
    if (gate) {
      if (error) {
        gate.textContent = "握手失配：退格修正，或继续输入。";
        gate.classList.add("error");
      } else {
        gate.textContent = S.entry ? "AIOS 要求完成一次认知握手。" : "握手完成。";
        gate.classList.remove("error");
      }
    }
    const text = $("overlay-text");
    if (text) {
      text.textContent = S.entry
        ? "键入屏幕上的短语。输入会被逐键校验。"
        : "握手已完成。";
    }
  }

  function demoLayout() {
    const rowsDef = [
      [["`", "~"], ["1", "!"], ["2", "@"], ["3", "#"], ["4", "$"], ["5", "%"], ["6", "^"], ["7", "&"], ["8", "*"], ["9", "("], ["0", ")"], ["-", "_"], ["=", "+"]],
      [["q", "Q"], ["w", "W"], ["e", "E"], ["r", "R"], ["t", "T"], ["y", "Y"], ["u", "U"], ["i", "I"], ["o", "O"], ["p", "P"], ["[", "{"], ["]", "}"]],
      [["a", "A"], ["s", "S"], ["d", "D"], ["f", "F"], ["g", "G"], ["h", "H"], ["j", "J"], ["k", "K"], ["l", "L"], [";", ":"], ["'", "\""]],
      [["z", "Z"], ["x", "X"], ["c", "C"], ["v", "V"], ["b", "B"], ["n", "N"], ["m", "M"], [",", "<"], [".", ">"], ["/", "?"]],
    ];
    const canvas = { w: 1000, h: 430 };
    const rows = [];
    const top = 22, rowH = 62, gapY = 10, keyW = 58, gapX = 8;
    rowsDef.forEach((row, ri) => {
      const total = row.length * keyW + (row.length - 1) * gapX;
      let x = (canvas.w - total) / 2;
      const y = top + ri * (rowH + gapY);
      const out = [];
      row.forEach(([key, shift]) => {
        out.push({ key, shift, label: key, shift_label: shift, x, y, w: keyW, h: rowH, special: false });
        x += keyW + gapX;
      });
      rows.push(out);
    });
    const specials = [["Ctrl", 118], ["Shift", 130], ["Space", 300], ["Backspace", 150], ["Enter", 150]];
    const bottomY = top + rowsDef.length * (rowH + gapY);
    let total = specials.reduce((acc, item) => acc + item[1], 0) + 10 * (specials.length - 1);
    let x = (canvas.w - total) / 2;
    const bottom = specials.map(([key, width]) => {
      const item = { key, shift: null, label: key, shift_label: key, x, y: bottomY, w: width, h: rowH, special: true };
      x += width + 10;
      return item;
    });
    rows.push(bottom);
    return { canvas, rows };
  }

  function demoMode(reason) {
    if (S.demo) return;
    S.demo = true;
    S.layout = demoLayout();
    S.entry = false;
    S.phrase = "preview-only";
    hideOverlay();
    renderKeyboard();
    setText("tty-state", "preview");
    setConn(false, reason);
    write(`\r\n\x1b[38;5;214m[AIOS] ${reason}\x1b[0m\r\n`);
    write("This is the visual preview. Start the FastAPI gateway and reload for the live terminal.\r\n");
    write("Try `help`, `ls`, `ask \"Ai-Chan, 模型正常吗？\"` once the backend is up.\r\n");
  }

  function renderKeyboard() {
    const kb = $("keyboard");
    if (!kb || !S.layout) return;
    kb.innerHTML = "";
    S.keyEls = {};
    const canvas = S.layout.canvas || { w: 1000, h: 430 };
    for (const row of S.layout.rows || []) {
      for (const key of row) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "key" + (key.special ? " special" : "");
        button.dataset.key = key.key;
        button.dataset.shift = key.shift || "";
        button.style.left = `${(key.x / canvas.w) * 100}%`;
        button.style.top = `${(key.y / canvas.h) * 100}%`;
        button.style.width = `${(key.w / canvas.w) * 100}%`;
        button.style.height = `${(key.h / canvas.h) * 100}%`;
        button.textContent = keyLabel(key);
        button.setAttribute("aria-label", key.key);
        button.addEventListener("pointerdown", (event) => onVirtualKey(event, key));
        button.addEventListener("contextmenu", (event) => event.preventDefault());
        kb.appendChild(button);
        S.keyEls[key.key] = button;
      }
    }
  }

  function keyLabel(key) {
    if (key.special) return key.label;
    return S.shift && key.shift_label ? key.shift_label : key.label;
  }

  function refreshKeyLabels() {
    if (!S.layout) return;
    for (const row of S.layout.rows || []) {
      for (const key of row) {
        const el = S.keyEls[key.key];
        if (el) el.textContent = keyLabel(key);
      }
    }
  }

  function highlight(key, on, hot) {
    const el = S.keyEls[key];
    if (!el) return;
    el.classList.toggle("active", !!on && !hot);
    if (hot !== undefined) el.classList.toggle("hot", !!hot);
  }

  function clearHot() {
    document.querySelectorAll(".key.hot").forEach((el) => el.classList.remove("hot"));
  }

  function findKeyForEvent(event) {
    if (!S.layout) return null;
    // Esc is not on the virtual layout but vi / the Python REPL need it.
    if (event.key === "Escape") return { key: "Escape", text: "\x1b", special: true };
    if (event.key === " " || event.key === "Spacebar") {
      return S.keyEls["Space"] ? { key: "Space", text: " ", special: true } : null;
    }
    const specials = { Backspace: "Backspace", Enter: "Enter" };
    if (specials[event.key]) {
      const keyName = specials[event.key];
      return { key: keyName, text: keyName === "Enter" ? "\r" : "\b", special: true };
    }
    // Navigation keys are not on the virtual layout; forward their exact ANSI
    // sequence so vi and the Python REPL can use them.
    const ansiKeys = {
      ArrowUp: "\x1b[A", ArrowDown: "\x1b[B", ArrowRight: "\x1b[C", ArrowLeft: "\x1b[D",
      Home: "\x1b[H", End: "\x1b[F", Delete: "\x1b[3~", Tab: "\t",
    };
    if (ansiKeys[event.key]) return { key: event.key, text: ansiKeys[event.key], special: true };
    if (event.key.length !== 1) return null;
    for (const row of S.layout.rows || []) {
      for (const key of row) {
        if (key.special) continue;
        if (event.key === key.key || event.key === key.shift) {
          return { key: key.key, text: event.key, special: false };
        }
      }
    }
    return null;
  }

  function physicalKey(event) {
    if (S.ended) return;
    if (event.metaKey || event.altKey) return;
    if (event.ctrlKey) {
      // Ctrl+<letter> reaches the PTY as its control byte; Ctrl+[ is Esc.
      const ch = event.key || "";
      if (ch.length !== 1) return;
      let letter = null;
      if (/[a-zA-Z]/.test(ch)) letter = ch.toUpperCase();
      else if (ch === "[") letter = "@";
      if (!letter) return;
      event.preventDefault();
      const code = letter === "@" ? 0x1b : letter.charCodeAt(0) - 64;
      const keyName = letter === "@" ? "Escape" : "Ctrl-" + letter;
      sendKey(keyName, String.fromCharCode(code), "physical", null, null, event.isTrusted);
      return;
    }
    if (event.key === "Shift") {
      highlight("Shift", true);
      return;
    }
    const target = findKeyForEvent(event);
    if (!target) return;
    event.preventDefault();
    if (target.key === "Enter" && !S.entry) {
      if (!submitLine()) return;
    }
    sendKey(target.key, target.text, "physical", null, null, event.isTrusted);
    highlight(target.key, true, false);
    setTimeout(() => highlight(target.key, false, false), 80);
  }

  function physicalKeyUp(event) {
    if (!S.layout) return;
    if (event.key === "Shift") {
      highlight("Shift", false, false);
      return;
    }
    const target = findKeyForEvent(event);
    if (target) highlight(target.key, false, false);
  }

  function onVirtualKey(event, key) {
    event.preventDefault();
    event.stopPropagation();
    if (S.ended) return;
    if (key.key === "Shift") {
      S.shift = !S.shift;
      refreshKeyLabels();
      highlight("Shift", S.shift, false);
      return;
    }
    if (key.key === "Ctrl") {
      S.ctrl = !S.ctrl;
      highlight("Ctrl", S.ctrl, false);
      return;
    }
    if (key.key === "Enter" && !S.entry) {
      if (!submitLine()) return;
    }
    let text;
    if (key.special) {
      text = key.key === "Space" ? " " : key.key === "Backspace" ? "\b" : key.key === "Enter" ? "\r" : "\t";
    } else {
      text = S.shift && key.shift ? key.shift : key.key;
    }
    const kb = $("keyboard");
    const rect = kb.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1000;
    const y = ((event.clientY - rect.top) / rect.height) * 430;
    if (S.ctrl && !key.special) {
      // Ctrl + letter on the on-screen keyboard: send the control byte so
      // Ctrl+C works on touch devices too.
      const upper = (text || "").toUpperCase();
      if (/^[A-Z]$/.test(upper)) {
        sendKey("Ctrl-" + upper, String.fromCharCode(upper.charCodeAt(0) - 64), "virtual", x, y, event.isTrusted);
      }
      S.ctrl = false;
      highlight("Ctrl", false, false);
      if (S.shift) {
        S.shift = false;
        refreshKeyLabels();
        highlight("Shift", false, false);
      }
      return;
    }
    sendKey(key.key, text, "virtual", x, y, event.isTrusted);
    highlight(key.key, true, false);
    setTimeout(() => highlight(key.key, false, false), 90);
    if (S.shift && !key.special) {
      S.shift = false;
      refreshKeyLabels();
      highlight("Shift", false, false);
    }
  }

  function submitLine() {
    if (S.entry) return true;
    if (!S.token) {
      // No valid token yet (stale or not synced): remember the Enter and
      // replay it automatically as soon as a fresh token arrives.
      S.pendingEnter = true;
      requestSync();
      return false;
    }
    sendSubmit();
    return true;
  }

  function sendSubmit() {
    send({ type: "submit", token: S.token });
    S.token = null;
  }

  async function pasteFromClipboard() {
    if (S.ended || S.entry) return;
    let text = "";
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        text = await navigator.clipboard.readText();
      }
    } catch (err) {
      text = "";
    }
    if (!text) {
      text = window.prompt("粘贴到终端 / paste into terminal", "");
      if (!text) return;
    }
    for (let i = 0; i < text.length; i += 4096) {
      send({ type: "paste", text: text.slice(i, i + 4096) });
    }
    write("\r\n\x1b[38;5;244m[AIOS] paste: " + text.length + " bytes\x1b[0m\r\n");
  }

  function sendKey(key, text, kind, x, y, trusted) {
    if (!S.ws || S.ws.readyState !== WebSocket.OPEN) {
      if (S.demo) write(`\r\n[preview] key ${key}\r\n`);
      return;
    }
    const payload = {
      type: "key",
      key,
      text,
      kind,
      ts: performance.now(),
      trusted: !!trusted,
      focus: document.hasFocus(),
    };
    if (kind === "virtual") {
      payload.x = x;
      payload.y = y;
    }
    send(payload);
  }

  function pointer(event) {
    const now = performance.now();
    if (now - S.lastPointer < 50) return;
    S.lastPointer = now;
    if (!S.ws || S.ws.readyState !== WebSocket.OPEN) return;
    send({ type: "pointer", x: event.clientX, y: event.clientY, ts: now, buttons: event.buttons });
  }

  function focusChange() {
    if (!S.ws || S.ws.readyState !== WebSocket.OPEN) return;
    send({ type: "focus", focused: document.hasFocus(), visibility: document.visibilityState, ts: performance.now() });
  }

  function initEvents() {
    window.addEventListener("keydown", physicalKey, { capture: true });
    window.addEventListener("keyup", physicalKeyUp, { capture: true });
    window.addEventListener("pointermove", pointer, { passive: true });
    window.addEventListener("focus", focusChange);
    window.addEventListener("blur", focusChange);
    document.addEventListener("visibilitychange", focusChange);
    document.addEventListener(
      "paste",
      (event) => {
        // Clipboard input is allowed (writing a solver by hand is not
        // realistic).  It is sent as plain text and written to the PTY
        // server-side; the handshake gate and a finished session ignore it.
        event.preventDefault();
        if (S.ended || S.entry) return;
        const data = event.clipboardData || window.clipboardData;
        const text = data ? data.getData("text") : "";
        if (!text) return;
        for (let i = 0; i < text.length; i += 4096) {
          send({ type: "paste", text: text.slice(i, i + 4096) });
        }
      },
      { capture: true }
    );
    document.addEventListener("contextmenu", (event) => {
      if (event.target && event.target.closest && event.target.closest("#keyboard")) {
        event.preventDefault();
      }
    });
    const pasteBtn = $("paste-btn");
    if (pasteBtn) {
      pasteBtn.addEventListener("click", (event) => {
        event.preventDefault();
        pasteFromClipboard();
      });
    }
    const btn = $("overlay-btn");
    if (btn) {
      btn.addEventListener("click", () => {
        send({ type: "new_phrase" });
        const gate = $("gate-msg");
        if (gate) {
          gate.textContent = "正在请求新的握手短语…";
          gate.classList.remove("error");
        }
      });
    }
    window.addEventListener("beforeunload", () => {
      if (S.ws) S.ws.close();
    });
  }

  function main() {
    try {
      initTerminal();
    } catch (err) {
      const fb = $("fallback");
      if (fb) fb.hidden = false;
      try {
        write(`[AIOS] terminal renderer fallback: ${err && err.name ? err.name : "error"}\r\n`);
      } catch (writeErr) {
        /* the WebSocket path below is still usable */
      }
    }
    try {
      initEvents();
    } catch (err) {
      /* event wiring failure must not block the WebSocket handshake */
    }
    connect();
    startClock();
    // Transient expressions must expire on their own.  Before this tick they
    // only cleared on the next server message, so a "happy" or "thinking" face
    // could stay on screen long after the moment had passed.
    setInterval(() => {
      if (!S.demo) syncAvatar();
    }, 1000);
  }

  // Footer clock: always UTC+8, regardless of the visitor's timezone.
  function utc8Stamp() {
    const d = new Date(Date.now() + 8 * 3600 * 1000);
    const p = (n) => String(n).padStart(2, "0");
    return (
      `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ` +
      `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} UTC+8`
    );
  }

  function startClock() {
    const tick = () => setText("clock", utc8Stamp());
    tick();
    setInterval(tick, 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", main);
  } else {
    main();
  }
})();
