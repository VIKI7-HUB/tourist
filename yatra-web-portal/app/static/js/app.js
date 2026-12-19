document.addEventListener("DOMContentLoaded", () => {
  const navToggle = document.getElementById("nav-toggle");
  const navLinks = document.getElementById("nav-links");
  if (navToggle && navLinks) {
    navToggle.addEventListener("click", () => navLinks.classList.toggle("open"));
  }

  document.querySelectorAll("[data-toggle-pw]").forEach(btn => {
    btn.addEventListener("click", () => {
      const target = document.querySelector(btn.dataset.togglePw);
      if (!target) return;
      const hidden = target.type === "password";
      target.type = hidden ? "text" : "password";
      btn.textContent = hidden ? "Hide" : "Show";
    });
  });

  document.querySelectorAll("[data-admin-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.adminTab;
      document.querySelectorAll("[data-admin-tab]").forEach(b => b.classList.toggle("active", b === btn));
      document.querySelectorAll("[data-admin-panel]").forEach(p => {
        p.hidden = p.dataset.adminPanel !== tab;
      });
    });
  });
});
