
(function () {
  "use strict";

  const { toast, api } = window.__terminal || {};
  if (!api) return;

  const pageForm = document.getElementById("page-form");
  if (pageForm) {
    pageForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = new FormData(pageForm);
      const button = pageForm.querySelector("button[type=submit]");
      button.disabled = true;
      try {
        const payload = await api("/api/system/pages", {
          method: "POST",
          body: JSON.stringify({
            slug: (data.get("slug") || "").toString().trim(),
            title: (data.get("title") || "").toString().trim(),
            body: (data.get("body") || "").toString(),
          }),
        });
        toast(payload.message || "已挂载", "ok");
        setTimeout(() => window.location.reload(), 500);
      } catch (err) {
        toast(err.message, "error");
      } finally {
        button.disabled = false;
      }
    });
  }

  document.querySelectorAll("[data-edit]").forEach((button) => {
    button.addEventListener("click", async () => {
      const slug = button.dataset.edit;
      try {
        const payload = await api("/api/system/pages/" + encodeURIComponent(slug));
        const page = payload.data || {};
        pageForm.querySelector("[name=slug]").value = page.slug || slug;
        pageForm.querySelector("[name=title]").value = page.title || "";
        pageForm.querySelector("[name=body]").value = page.body || "";
        const submit = pageForm.querySelector("button[type=submit] span");
        if (submit) submit.textContent = "保存修改";
        pageForm.scrollIntoView({ behavior: "smooth", block: "center" });
        pageForm.querySelector("[name=body]").focus();
        toast("已载入 /page/" + slug + " 的页面模板", "ok");
      } catch (err) {
        toast(err.message, "error");
      }
    });
  });

  document.querySelectorAll("[data-delete]").forEach((button) => {
    button.addEventListener("click", async () => {
      const slug = button.dataset.delete;
      if (!window.confirm("确认卸载 /page/" + slug + " ？")) return;
      try {
        const payload = await api("/api/system/pages/" + encodeURIComponent(slug), {
          method: "DELETE",
        });
        toast(payload.message || "已卸载", "ok");
        setTimeout(() => window.location.reload(), 450);
      } catch (err) {
        toast(err.message, "error");
      }
    });
  });
})();
