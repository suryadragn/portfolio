"use strict";

(function () {
  var root = document.documentElement;

  function safeGet(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function safeSet(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* storage dimatikan: abaikan */ } }

  // ============================== Bahasa (ID / EN) ==============================
  var EN = (window.I18N && window.I18N.en) || {};
  var TG_URL = "https://t.me/suryaisme";
  var lang = "id";

  var isBot = /bot|crawl|spider|slurp|lighthouse|facebookexternalhit|preview/i.test(navigator.userAgent || "");

  function detectLang() {
    var param = new URLSearchParams(window.location.search).get("lang");
    if (param === "id" || param === "en") { return param; }
    var saved = safeGet("lang");
    if (saved === "id" || saved === "en") { return saved; }
    if (isBot) { return "id"; }
    var list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || "id"];
    return String(list[0] || "id").toLowerCase().indexOf("id") === 0 ? "id" : "en";
  }

  function tr(key, fallback) { return lang === "en" && EN[key] ? EN[key] : fallback; }

  function setMeta(selector, attr, value) {
    var el = document.querySelector(selector);
    if (el) { el.setAttribute(attr, value); }
  }

  function applyLang(next) {
    lang = next;
    root.setAttribute("lang", lang);

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      if (el.dataset.orig === undefined) { el.dataset.orig = el.innerHTML; }
      var en = EN[el.getAttribute("data-i18n")];
      el.innerHTML = lang === "en" && en ? en : el.dataset.orig;
    });
    [["data-i18n-ph", "placeholder"], ["data-i18n-aria", "aria-label"], ["data-i18n-alt", "alt"]].forEach(function (pair) {
      document.querySelectorAll("[" + pair[0] + "]").forEach(function (el) {
        var store = "data-orig-" + pair[1];
        if (!el.hasAttribute(store)) { el.setAttribute(store, el.getAttribute(pair[1]) || ""); }
        var en = EN[el.getAttribute(pair[0])];
        el.setAttribute(pair[1], lang === "en" && en ? en : el.getAttribute(store));
      });
    });

    if (!applyLang.base) {
      applyLang.base = {
        title: document.title,
        desc: (document.querySelector('meta[name="description"]') || {}).content || "",
        ogTitle: (document.querySelector('meta[property="og:title"]') || {}).content || "",
        ogDesc: (document.querySelector('meta[property="og:description"]') || {}).content || ""
      };
    }
    var meta = applyLang.base;
    document.title = tr("meta_title", meta.title);
    setMeta('meta[name="description"]', "content", tr("meta_desc", meta.desc));
    setMeta('meta[property="og:title"]', "content", tr("og_title", meta.ogTitle));
    setMeta('meta[property="og:description"]', "content", tr("og_desc", meta.ogDesc));
    setMeta('meta[property="og:locale"]', "content", lang === "en" ? "en_US" : "id_ID");

    var sw = document.querySelector("[data-lang-toggle]");
    if (sw) {
      sw.setAttribute("aria-checked", String(lang === "en"));
      sw.setAttribute("aria-label", lang === "en" ? "Language: English (switch to Indonesian)" : "Bahasa: Indonesia (ganti ke Inggris)");
      sw.classList.toggle("is-en", lang === "en");
    }
    updateToggleLabel();
  }

  var langSwitch = document.querySelector("[data-lang-toggle]");
  if (langSwitch) {
    langSwitch.addEventListener("click", function () {
      var next = lang === "en" ? "id" : "en";
      applyLang(next);
      safeSet("lang", next);
    });
  }

  // ============================== Tema (default: Editorial Warm Light) ==============================
  var savedTheme = safeGet("theme");
  applyTheme(savedTheme || "light");

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) { meta.setAttribute("content", theme === "dark" ? "#111214" : "#faf9f6"); }
  }

  var themeBtn = document.querySelector("[data-theme-toggle]");
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      safeSet("theme", next);
    });
  }

  // ============================== Navigasi + Progress Bar + Active Link ==============================
  var nav = document.querySelector("[data-nav]");
  var progressBar = document.querySelector("[data-progress]");
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.menu a[href^="#"]'));
  var trackedSections = navLinks
    .map(function (a) { return document.querySelector(a.getAttribute("href")); })
    .filter(Boolean);

  function onScroll() {
    var y = window.scrollY || 0;
    if (nav) { nav.classList.toggle("is-scrolled", y > 8); }
    if (progressBar) {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? Math.min(Math.max(y / max, 0), 1) : 0;
      progressBar.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
    }
    var currentId = "";
    if (y >= 120) {
      var offset = y + 140;
      trackedSections.forEach(function (sec) {
        if (sec.offsetTop <= offset) { currentId = sec.id; }
      });
    }
    navLinks.forEach(function (a) {
      a.classList.toggle("is-current", a.getAttribute("href") === "#" + currentId);
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  var menu = document.getElementById("menu");
  var menuBtn = document.querySelector("[data-menu-toggle]");
  if (menu && menuBtn) {
    menuBtn.addEventListener("click", function () {
      var open = menu.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });
    menu.addEventListener("click", function (e) {
      if (e.target.tagName === "A") { menu.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); }
    });
  }

  // ============================== Filter Proyek & Toggle Semua ==============================
  var chips = document.querySelectorAll("[data-filter]");
  var projects = Array.prototype.slice.call(document.querySelectorAll("[data-projects] .project"));
  var moreWrap = document.querySelector("[data-projects-more]");
  var toggleAllBtn = document.querySelector("[data-toggle-all]");
  var toggleLabel = document.querySelector("[data-toggle-label]");
  var activeFilter = "all";
  var showAll = false;

  function updateToggleLabel() {
    if (!toggleLabel || !toggleAllBtn) { return; }
    toggleAllBtn.setAttribute("aria-expanded", String(showAll));
    if (showAll) {
      toggleLabel.textContent = tr("k190", "Tampilkan proyek unggulan saja");
    } else {
      toggleLabel.textContent = tr("k189", "Lihat semua proyek (" + projects.length + ")");
    }
  }

  function renderProjects(animate) {
    var visibleIndex = 0;
    projects.forEach(function (p) {
      var matchesCat = activeFilter === "all" || p.getAttribute("data-cat") === activeFilter;
      var isFeatured = p.getAttribute("data-featured") === "true";
      var shouldShow = activeFilter === "all" ? (showAll || isFeatured) : matchesCat;
      p.hidden = !shouldShow;
      if (shouldShow && animate) {
        p.classList.add("in");
        p.classList.remove("is-entering");
        void p.offsetWidth;
        p.style.animationDelay = Math.min(visibleIndex * 40, 240) + "ms";
        p.classList.add("is-entering");
        visibleIndex += 1;
      }
    });
    if (moreWrap) {
      moreWrap.hidden = activeFilter !== "all";
    }
    updateToggleLabel();
  }

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      activeFilter = chip.getAttribute("data-filter") || "all";
      chips.forEach(function (c) { c.classList.toggle("is-active", c === chip); });
      renderProjects(true);
    });
  });

  if (toggleAllBtn) {
    toggleAllBtn.addEventListener("click", function () {
      showAll = !showAll;
      renderProjects(true);
    });
  }
  renderProjects(false);

  // ============================== Quiet-Luxury Staggered Reveal ==============================
  var revealEls = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      var batch = entries.filter(function (entry) { return entry.isIntersecting; });
      batch.forEach(function (entry, idx) {
        entry.target.style.setProperty("--delay", Math.min(idx * 55, 220) + "ms");
        entry.target.classList.add("in");
        io.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }

  var counters = document.querySelectorAll("[data-count]");
  function runCount(el) {
    var target = parseInt(el.getAttribute("data-count"), 10);
    var suffix = el.getAttribute("data-suffix") || "";
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || target > 1900) { el.textContent = target + suffix; return; }
    var start = null;
    function step(ts) {
      if (start === null) { start = ts; }
      var progress = Math.min((ts - start) / 1000, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - progress, 3))) + suffix;
      if (progress < 1) { requestAnimationFrame(step); }
    }
    requestAnimationFrame(step);
  }
  if ("IntersectionObserver" in window) {
    var co = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { runCount(entry.target); co.unobserve(entry.target); }
      });
    }, { threshold: 0.4 });
    counters.forEach(function (el) { co.observe(el); });
  } else {
    counters.forEach(runCount);
  }

  // ============================== Form → Telegram ==============================
  var form = document.querySelector("[data-tg-form]");
  if (form) {
    var status = form.querySelector("[data-form-status]");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var nama = form.elements.nama.value.trim();
      var pesan = form.elements.pesan.value.trim();
      var select = form.elements.jenis;
      var jenis = select.options[select.selectedIndex].textContent.trim();
      form.elements.nama.classList.toggle("invalid", !nama);
      form.elements.pesan.classList.toggle("invalid", !pesan);
      if (!nama || !pesan) { return; }
      var template = lang === "en" ? EN.tg_form : "Halo Surya, saya {nama}.\nJenis proyek: {jenis}\n\n{pesan}";
      var text = template.replace("{nama}", nama).replace("{jenis}", jenis).replace("{pesan}", pesan);
      var done = function (copied) {
        if (status) {
          status.textContent = copied
            ? (lang === "en" ? EN.tg_copied : "Pesan disalin. Tempel di chat Telegram yang baru terbuka.")
            : (lang === "en" ? EN.tg_manual : "Buka Telegram lalu kirim pesan Anda di sana. (Pesan tidak bisa disalin otomatis.)");
        }
        window.open(TG_URL, "_blank", "noopener");
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      } else {
        done(false);
      }
    });
  }

  var year = document.querySelector("[data-year]");
  if (year) { year.textContent = String(new Date().getFullYear()); }

  applyLang(detectLang());
})();
