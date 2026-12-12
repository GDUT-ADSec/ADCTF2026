
(function () {
  "use strict";

  const toastLayer = document.getElementById("toasts");

  function toast(message, kind) {
    if (!toastLayer) return;
    const el = document.createElement("div");
    el.className = "toast" + (kind ? " toast--" + kind : "");
    el.textContent = message;
    toastLayer.appendChild(el);
    setTimeout(() => {
      el.style.transition = "opacity .25s ease, transform .25s ease";
      el.style.opacity = "0";
      el.style.transform = "translateX(14px)";
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  async function api(path, options) {
    const response = await fetch(path, {
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    let payload = null;
    try {
      payload = await response.json();
    } catch (err) {
      payload = { code: response.status, message: "响应不是合法的 JSON" };
    }
    if (!response.ok) {
      throw new Error(payload && payload.message ? payload.message : "请求失败");
    }
    return payload;
  }

  
  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    const errorBox = document.getElementById("login-error");
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = loginForm.querySelector("button");
      const data = new FormData(loginForm);
      button.disabled = true;
      if (errorBox) errorBox.hidden = true;
      try {
        await api("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({
            username: (data.get("username") || "").toString().trim(),
            password: (data.get("password") || "").toString(),
          }),
        });
        toast("接入成功，正在同步监测阵列…", "ok");
        setTimeout(() => (window.location.href = "/"), 420);
      } catch (err) {
        if (errorBox) {
          errorBox.textContent = err.message;
          errorBox.hidden = false;
        }
        toast(err.message, "error");
      } finally {
        button.disabled = false;
      }
    });
  }

  
  const panel = document.getElementById("terminal-panel");
  const userbar = document.getElementById("userbar");
  if (panel || userbar) {
    (async () => {
      const set = (slot, value) => {
        const node = document.querySelector('[data-slot="' + slot + '"]');
        if (!node) return;
        node.textContent = value;
      };
      try {
        const selfUid = panel ? panel.dataset.uid : (userbar ? userbar.dataset.uid : "");
        const payload = await api("/api/user/profile?userid=" + encodeURIComponent(selfUid));
        const data = payload.data || {};
        const profile = data.profile || {};
        const uid = data.uid != null ? data.uid : selfUid;
        const nickname = profile.nickname || data.username || "未知个体";
        set("ub-nickname", nickname);
        set("ub-meta", (profile.role || "user").toUpperCase() + " · #" + uid);
        if (panel) {
          set("nickname", nickname);
          set("bio", profile.bio ? profile.bio : "（档案未填写简介）");
          const facts = panel.querySelector('[data-slot="facts"]');
          if (facts) {
            const role = (profile.role || "user").toUpperCase();
            facts.innerHTML =
              '<div class="fact"><dt>账号</dt><dd></dd></div>' +
              '<div class="fact"><dt>个体编号</dt><dd>#' + uid + "</dd></div>" +
              '<div class="fact"><dt>所在位置</dt><dd></dd></div>' +
              '<div class="fact"><dt>通讯地址</dt><dd></dd></div>' +
              '<div class="fact"><dt>权限等级</dt><dd><span class="tag tag--role tag--' +
              (profile.role || "user") + '"></span></dd></div>';
            const dds = facts.querySelectorAll("dd");
            dds[0].textContent = data.username || "—";
            dds[1].textContent = "#" + (uid ?? "—");
            dds[2].textContent = profile.location || "—";
            dds[3].textContent = data.email || "—";
            const tag = facts.querySelector(".tag");
            if (tag) tag.textContent = role;
          }
        }
      } catch (err) {
        set("ub-nickname", "未接入");
        set("ub-meta", "LINK DOWN");
        if (panel) {
          set("nickname", "链路失效");
          set("bio", err.message || "监测数据拉取失败，请重新接入。");
        }
      }
    })();
  }

  function localizeTimes() {
    document.querySelectorAll("time[data-utc]").forEach(function (el) {
      var raw = el.getAttribute("data-utc") || "";
      var m = raw.match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})(Z|[+-]\d{2}:\d{2})?/);
      if (!m) return;
      var tail = m[7] || "Z";
      var d = new Date(m[1] + "-" + m[2] + "-" + m[3] + "T" + m[4] + ":" + m[5] + ":" + m[6] + tail);
      if (isNaN(d.getTime())) return;
      var p = function (n) { return n < 10 ? "0" + n : "" + n; };
      el.textContent =
        d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) +
        " " + p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", localizeTimes);
  } else {
    localizeTimes();
  }

  window.__terminal = { toast, api, localizeTimes };
})();
