/* Vaultify UI. Vanilla JS, no dependencies. */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const root = document.documentElement;

  const csrf = () => {
    const m = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : ($("[name=csrfmiddlewaretoken]") || {}).value || "";
  };

  async function post(url, body) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "X-CSRFToken": csrf(), "Content-Type": "application/json", "X-Requested-With": "fetch" },
      body: body ? JSON.stringify(body) : null,
      credentials: "same-origin",
    });
    if (res.status === 403 || res.redirected) { window.location.reload(); throw new Error("auth"); }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (window.vaultResetLock) window.vaultResetLock();
    return res.json();
  }

  const icon = (name, cls = "icon") => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ------------------------------------------------------------ scramble ("decrypt") effect
  const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
  const rand = (set = GLYPHS) => set[Math.floor(Math.random() * set.length)];
  function scramble(el, text, { duration = 650, html = null } = {}) {
    if (el._scramble) cancelAnimationFrame(el._scramble);
    if (reduceMotion || !text) { html ? (el.innerHTML = html(text)) : (el.textContent = text); return Promise.resolve(); }
    return new Promise((resolve) => {
      const start = performance.now();
      const frame = (now) => {
        const p = Math.min(1, (now - start) / duration);
        const settled = Math.floor(p * text.length);
        let out = text.slice(0, settled);
        for (let i = settled; i < text.length; i++) out += text[i] === " " ? " " : rand();
        if (p < 1) { el.textContent = out; el._scramble = requestAnimationFrame(frame); }
        else { html ? (el.innerHTML = html(text)) : (el.textContent = text); el._scramble = null; resolve(); }
      };
      el._scramble = requestAnimationFrame(frame);
    });
  }
  const fakeCipher = (len = 44) => "gAAAAAB" + Array.from({ length: len }, () => rand()).join("");

  // ------------------------------------------------------------ toasts
  const toastRoot = () => $(".toasts") || document.body.appendChild(Object.assign(document.createElement("div"), { className: "toasts" }));
  const toastIcons = { success: "check-circle", error: "alert", warning: "alert", info: "info" };
  function dismissLater(el, ms = 3600) {
    setTimeout(() => { el.classList.add("is-leaving"); setTimeout(() => el.remove(), 320); }, ms);
  }
  function toast(message, level = "success") {
    const el = document.createElement("div");
    el.className = `toast toast-${level}`;
    el.setAttribute("role", "status");
    el.innerHTML = `${icon(toastIcons[level] || "info")}<span></span>`;
    el.querySelector("span").textContent = message;
    const r = toastRoot();
    while (r.children.length > 2) r.firstElementChild.remove();
    r.appendChild(el);
    dismissLater(el);
  }
  $$(".toast").forEach((t) => dismissLater(t, 4800));

  // ------------------------------------------------------------ theme
  const syncThemeIcons = () => $$("[data-theme-toggle] use").forEach((u) => u.setAttribute("href", root.dataset.theme === "dark" ? "#i-sun" : "#i-moon"));
  function toggleTheme() {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    const apply = () => { root.dataset.theme = next; syncThemeIcons(); };
    document.startViewTransition && !reduceMotion ? document.startViewTransition(apply) : apply();
    try { localStorage.setItem("vaultify-theme", next); } catch (e) { /* private mode */ }
  }
  $$("[data-theme-toggle]").forEach((b) => b.addEventListener("click", toggleTheme));
  syncThemeIcons();
  $$("[data-mod-key]").forEach((k) => { k.textContent = isMac ? "⌘K" : "Ctrl K"; });

  // ------------------------------------------------------------ layout helpers
  const sidebar = $(".sidebar");
  $$("[data-sidebar-toggle]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); sidebar && sidebar.classList.toggle("is-open"); }));
  document.addEventListener("click", (e) => {
    if (sidebar && sidebar.classList.contains("is-open") && !sidebar.contains(e.target)) sidebar.classList.remove("is-open");
  });

  const nav = $("[data-scroll-nav]");
  if (nav) {
    const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 8);
    onScroll(); window.addEventListener("scroll", onScroll, { passive: true });
  }

  // Scroll-in reveals
  const scrollEls = $$(".on-scroll");
  if ("IntersectionObserver" in window && scrollEls.length) {
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
    }), { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    scrollEls.forEach((el) => io.observe(el));
  } else scrollEls.forEach((el) => el.classList.add("is-in"));

  // Count-up figures
  $$("[data-count]").forEach((el) => {
    const target = parseInt(el.dataset.count, 10);
    if (!target || reduceMotion) return;
    const start = performance.now(), dur = 900;
    el.textContent = "0";
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  // Score rings
  $$("[data-ring]").forEach((ring) => {
    const bar = $(".bar", ring), circ = 2 * Math.PI * 46;
    bar.style.strokeDasharray = circ;
    bar.style.strokeDashoffset = circ;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      bar.style.strokeDashoffset = circ * (1 - Math.max(0, Math.min(100, +ring.dataset.ring)) / 100);
    }));
  });

  // ------------------------------------------------------------ keyboard
  document.addEventListener("keydown", (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openPalette(); return; }
    if (typing || e.metaKey || e.ctrlKey || e.altKey) { if (e.key === "Escape" && typing) document.activeElement.blur(); return; }
    if (e.key === "/") { e.preventDefault(); openPalette(); }
    else if (e.key === "n") { const n = $("[data-shortcut-new]"); if (n) window.location.href = n.href; }
    else if (e.key === "r" && $("#gen-refresh")) $("#gen-refresh").click();
  });

  // ------------------------------------------------------------ clipboard
  async function copyText(text, label = "Copied") {
    try { await navigator.clipboard.writeText(text); }
    catch (e) {
      const ta = Object.assign(document.createElement("textarea"), { value: text });
      ta.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
    }
    toast(label);
  }
  function flashDone(btn) {
    const prev = btn.innerHTML;
    btn.innerHTML = icon("check"); btn.classList.add("is-done");
    setTimeout(() => { btn.innerHTML = prev; btn.classList.remove("is-done"); }, 1400);
  }
  $$("[data-copy-text]").forEach((btn) => btn.addEventListener("click", () => { copyText(btn.dataset.copyText, btn.dataset.copyLabel || "Copied"); flashDone(btn); }));

  // ------------------------------------------------------------ reveal / copy secrets
  const HIDE_AFTER = 20000;
  $$("[data-copy-secret]").forEach((btn) => btn.addEventListener("click", async (e) => {
    e.preventDefault();
    try {
      const data = await post(`${btn.dataset.copySecret}?action=copy`);
      if (!data.secret) return toast("Nothing to copy", "info");
      await copyText(data.secret, "Copied. Clipboard clears in 30s");
      flashDone(btn);
      setTimeout(() => navigator.clipboard && navigator.clipboard.writeText("").catch(() => {}), 30000);
    } catch (err) { if (err.message !== "auth") toast("Couldn't copy", "error"); }
  }));

  $$("[data-reveal]").forEach((btn) => {
    const target = $(btn.dataset.target);
    const notesTarget = btn.dataset.notesTarget ? $(btn.dataset.notesTarget) : null;
    const masked = target.textContent, notesMasked = notesTarget ? notesTarget.textContent : "";
    let timer;
    const hide = () => {
      target.textContent = masked; target.classList.add("is-masked");
      if (notesTarget) notesTarget.textContent = notesMasked;
      btn.innerHTML = icon("eye"); btn.dataset.shown = ""; btn.setAttribute("aria-label", "Reveal");
    };
    btn.addEventListener("click", async () => {
      if (btn.dataset.shown) { clearTimeout(timer); return hide(); }
      try {
        const data = await post(btn.dataset.reveal);
        target.classList.remove("is-masked");
        btn.innerHTML = icon("eye-off"); btn.dataset.shown = "1"; btn.setAttribute("aria-label", "Hide");
        scramble(target, data.secret || "—", { duration: 700 });
        if (notesTarget) scramble(notesTarget, data.notes || "—", { duration: 900 });
        timer = setTimeout(hide, HIDE_AFTER);
      } catch (err) { if (err.message !== "auth") toast("Couldn't reveal", "error"); }
    });
  });

  // ------------------------------------------------------------ favourites
  $$("form.fav-form").forEach((form) => form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("button", form);
    try {
      const res = await fetch(form.action, { method: "POST", body: new FormData(form), headers: { "X-Requested-With": "fetch" }, credentials: "same-origin" });
      const data = await res.json();
      btn.classList.toggle("is-active", data.favorite);
      if (!reduceMotion) btn.animate([{ transform: "scale(1)" }, { transform: "scale(1.3)" }, { transform: "scale(1)" }], { duration: 320, easing: "cubic-bezier(.2,.7,.2,1)" });
      toast(data.favorite ? "Added to favourites" : "Removed from favourites", "info");
    } catch (err) { form.submit(); }
  }));

  // ------------------------------------------------------------ public demo sign-in
  $$("[data-fill-demo]").forEach((btn) => {
    const fill = () => {
      const form = btn.closest("form");
      $("#id_username", form).value = btn.dataset.username;
      $("#id_password", form).value = btn.dataset.password;
      form.submit();
    };
    btn.addEventListener("click", fill);
    // ?demo=1 signs in straight away, once: never after an error, never in a loop.
    const form = btn.closest("form");
    if (new URLSearchParams(location.search).get("demo") === "1") {
      history.replaceState(null, "", location.pathname);
      form.action = location.pathname;
      if (!$(".alert-danger, .alert-warning", form)) fill();
    }
  });

  // ------------------------------------------------------------ password fields
  $$("[data-toggle-visibility]").forEach((btn) => btn.addEventListener("click", () => {
    const input = $(btn.dataset.toggleVisibility);
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    btn.innerHTML = icon(show ? "eye-off" : "eye");
  }));

  const strengthUrl = document.body.dataset.strengthUrl;
  $$("input[data-strength]").forEach((input) => {
    const meter = $(`[data-meter-for="${input.id}"]`);
    if (!meter || !strengthUrl) return;
    const bar = $(".meter", meter), label = $("[data-meter-label]", meter), hint = $("[data-meter-hint]", meter);
    let t;
    const update = () => {
      clearTimeout(t);
      t = setTimeout(async () => {
        if (!input.value) { bar.dataset.score = ""; label.textContent = "Strength"; hint.textContent = ""; return; }
        try {
          const s = await post(strengthUrl, { password: input.value });
          bar.dataset.score = s.score;
          label.textContent = `${s.label} · ${s.entropy} bits`;
          hint.textContent = s.feedback[0] || "Looks good.";
        } catch (e) { /* offline: ignore */ }
      }, 160);
    };
    input.addEventListener("input", update);
    update();
  });

  const generateUrl = document.body.dataset.generateUrl;
  $$("[data-generate-into]").forEach((btn) => btn.addEventListener("click", async () => {
    const input = $(btn.dataset.generateInto);
    try {
      const data = await post(generateUrl, { length: 22 });
      input.type = "text";
      const start = performance.now(), text = data.password;
      const frame = (now) => {
        const p = Math.min(1, (now - start) / 500), n = Math.floor(p * text.length);
        input.value = text.slice(0, n) + Array.from({ length: text.length - n }, () => rand()).join("");
        if (p < 1 && !reduceMotion) requestAnimationFrame(frame);
        else { input.value = text; input.dispatchEvent(new Event("input")); }
      };
      requestAnimationFrame(frame);
    } catch (e) { toast("Couldn't generate a password", "error"); }
  }));

  // ------------------------------------------------------------ confirm modal
  const modal = $("#confirm-modal");
  $$("[data-confirm]").forEach((btn) => btn.addEventListener("click", (e) => {
    if (!modal || typeof modal.showModal !== "function") { if (!confirm(btn.dataset.confirm)) e.preventDefault(); return; }
    e.preventDefault();
    $("[data-modal-text]", modal).textContent = btn.dataset.confirm;
    $("[data-modal-title]", modal).textContent = btn.dataset.confirmTitle || "Are you sure?";
    $("[data-modal-ok]", modal).onclick = () => { modal.close(); btn.closest("form").submit(); };
    modal.showModal();
  }));
  $$("[data-modal-cancel]").forEach((b) => b.addEventListener("click", () => b.closest("dialog").close()));

  // ------------------------------------------------------------ command palette
  const palette = $("#palette");
  let openPalette = () => {};
  if (palette) {
    const input = $("input", palette), list = $(".palette-list", palette);
    const commands = JSON.parse(($("#palette-commands") || {}).textContent || "[]");
    const searchUrl = document.body.dataset.searchUrl;
    let results = [], selected = 0, reqId = 0;

    const render = (items) => {
      results = items; selected = Math.min(selected, Math.max(0, items.length - 1));
      if (!items.length) { list.innerHTML = `<div class="palette-group muted" style="font-size:14px">No matches. Press <kbd>↵</kbd> to search everything.</div>`; return; }
      let html = "", group = null;
      items.forEach((it, i) => {
        if (it.group !== group) { group = it.group; html += `<div class="palette-group label-mono">${esc(group)}</div>`; }
        const lead = it.initial
          ? `<span class="tile tile-sm cat-${esc(it.category)}">${esc(it.initial)}</span>`
          : `<span class="tile tile-sm">${icon(it.icon || "arrow-right", "icon icon-sm")}</span>`;
        html += `<button type="button" class="palette-item${i === selected ? " is-selected" : ""}" data-i="${i}" role="option">${lead}<span class="truncate">${esc(it.title)}</span><span class="sub truncate">${esc(it.sub || "")}</span><span class="enter">↵</span></button>`;
      });
      list.innerHTML = html;
    };
    const select = (i) => {
      selected = (i + results.length) % results.length;
      $$(".palette-item", list).forEach((el, j) => el.classList.toggle("is-selected", j === selected));
      const el = $(`.palette-item[data-i="${selected}"]`, list); if (el) el.scrollIntoView({ block: "nearest" });
    };
    const run = (it) => {
      if (!it) { if (input.value.trim()) window.location.href = `/vault/?q=${encodeURIComponent(input.value.trim())}`; return; }
      if (it.action === "theme") { palette.close(); toggleTheme(); return; }
      if (it.action === "lock") { const f = $("#logout-form"); if (f) f.submit(); return; }
      window.location.href = it.url;
    };
    const refresh = async () => {
      const q = input.value.trim().toLowerCase();
      const cmds = commands.filter((c) => !q || c.title.toLowerCase().includes(q)).map((c) => ({ ...c, group: "Commands" }));
      if (!searchUrl) return render(cmds);
      const my = ++reqId;
      try {
        const res = await fetch(`${searchUrl}?q=${encodeURIComponent(q)}`, { credentials: "same-origin" });
        const data = await res.json();
        if (my !== reqId) return;
        selected = 0;
        render([...data.results.map((r) => ({ ...r, group: q ? "Items" : "Recent items" })), ...cmds]);
      } catch (e) { render(cmds); }
    };
    let debounce;
    input.addEventListener("input", () => { clearTimeout(debounce); debounce = setTimeout(refresh, 90); });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); select(selected + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); select(selected - 1); }
      else if (e.key === "Enter") { e.preventDefault(); run(results[selected]); }
    });
    list.addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b) run(results[+b.dataset.i]); });
    list.addEventListener("mousemove", (e) => { const b = e.target.closest("[data-i]"); if (b && +b.dataset.i !== selected) select(+b.dataset.i); });
    palette.addEventListener("click", (e) => { if (e.target === palette) palette.close(); });
    openPalette = () => {
      if (palette.open) return;
      input.value = ""; selected = 0; palette.showModal(); input.focus(); refresh();
    };
    $$("[data-palette-open]").forEach((b) => b.addEventListener("click", openPalette));
  }

  // ------------------------------------------------------------ generator page
  const gen = $("#generator");
  if (gen) {
    const out = $("#gen-value", gen), meter = $("#gen-meter .meter", gen), label = $("#gen-label", gen), crack = $("#gen-crack", gen);
    const lengthInput = $("#gen-length", gen), lengthOut = $("#gen-length-out", gen);
    const wordsInput = $("#gen-words", gen), wordsOut = $("#gen-words-out", gen);
    const historyEl = $("#gen-history", gen), history = [];
    let mode = "password", busy;
    const paint = (pw) => pw.split("").map((c) => /\d/.test(c) ? `<span class="d">${c}</span>` : /[^A-Za-z0-9 ]/.test(c) ? `<span class="s">${esc(c)}</span>` : esc(c)).join("");
    const crackTime = (bits) => {
      const secs = Math.pow(2, bits) / 1e11 / 2; // 100 billion guesses / second, average case
      const units = [["years", 31557600], ["days", 86400], ["hours", 3600], ["minutes", 60]];
      for (const [name, s] of units) if (secs >= s) {
        const v = secs / s;
        return v > 1e12 ? "longer than the universe has existed" : `${v >= 1e6 ? v.toExponential(1) : Math.round(v).toLocaleString()} ${name} to crack`;
      }
      return "cracked instantly";
    };
    const opts = () => ({
      mode, length: +lengthInput.value, words: +wordsInput.value,
      lowercase: $("#opt-lower", gen).checked, uppercase: $("#opt-upper", gen).checked,
      digits: $("#opt-digits", gen).checked, symbols: $("#opt-symbols", gen).checked,
      exclude_ambiguous: $("#opt-ambiguous", gen).checked, separator: $("#opt-sep", gen).value,
      capitalize: $("#opt-cap", gen).checked, add_number: $("#opt-num", gen).checked,
    });
    const run = async () => {
      try {
        const data = await post(generateUrl, opts());
        out.dataset.value = data.password;
        scramble(out, data.password, { duration: 420, html: paint });
        meter.dataset.score = data.strength.score;
        label.textContent = `${data.strength.label} · ${data.strength.entropy} bits`;
        crack.textContent = crackTime(data.strength.entropy);
        history.unshift(data.password); history.splice(6);
        historyEl.innerHTML = history.map((p, i) => `<button type="button" class="chip mono" style="justify-content:flex-start;max-width:100%;overflow:hidden;opacity:${1 - i * 0.12}" data-h="${esc(p)}"><span class="truncate">${esc(p)}</span></button>`).join("");
      } catch (e) { toast("Couldn't generate a password", "error"); }
    };
    const debounced = () => { clearTimeout(busy); busy = setTimeout(run, 60); };
    $$(".seg button", gen).forEach((b) => b.addEventListener("click", () => {
      mode = b.dataset.mode;
      $$(".seg button", gen).forEach((x) => x.classList.toggle("is-active", x === b));
      $$("[data-mode-panel]", gen).forEach((p) => { p.hidden = p.dataset.modePanel !== mode; });
      run();
    }));
    lengthInput.addEventListener("input", () => { lengthOut.textContent = lengthInput.value; debounced(); });
    wordsInput.addEventListener("input", () => { wordsOut.textContent = wordsInput.value; debounced(); });
    $$("input[type=checkbox], select", gen).forEach((i) => i.addEventListener("change", run));
    $("#gen-refresh", gen).addEventListener("click", run);
    $("#gen-copy", gen).addEventListener("click", (e) => { copyText(out.dataset.value, "Password copied"); });
    historyEl.addEventListener("click", (e) => { const b = e.target.closest("[data-h]"); if (b) copyText(b.dataset.h, "Copied from history"); });
    run();
  }

  // ------------------------------------------------------------ landing: live cipher ledger
  const ledger = $("[data-cipher-ledger]");
  if (ledger) {
    const rows = $$(".v", ledger), status = $("[data-cipher-status]");
    let sealed = false;
    const cycle = async () => {
      sealed = !sealed;
      if (status) status.textContent = sealed ? "Ciphertext at rest" : "Plaintext in memory";
      for (const [i, v] of rows.entries()) {
        await new Promise((r) => setTimeout(r, reduceMotion ? 0 : 140));
        v.classList.toggle("is-cipher", sealed);
        scramble(v, sealed ? fakeCipher(36 + (i * 7) % 12) : v.dataset.plain, { duration: 700 });
      }
    };
    setTimeout(() => { cycle(); setInterval(cycle, 4200); }, 1400);
  }

  // ------------------------------------------------------------ auth: drifting ciphertext texture
  const rain = $("[data-cipher-rain]");
  if (rain) {
    const chars = Array.from({ length: 5200 }, () => rand());
    rain.textContent = chars.join("");
    if (!reduceMotion) setInterval(() => {
      for (let i = 0; i < 40; i++) chars[Math.floor(Math.random() * chars.length)] = rand();
      rain.textContent = chars.join("");
    }, 160);
  }

  // ------------------------------------------------------------ auto-lock countdown
  const lock = $("[data-lock-seconds]");
  if (lock) {
    const total = +lock.dataset.lockSeconds;
    let deadline = Date.now() + total * 1000;
    const out = $("strong", lock), bar = $(".lock-bar i", lock);
    window.vaultResetLock = () => { deadline = Date.now() + total * 1000; };
    const tick = () => {
      const left = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      out.textContent = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
      if (bar) bar.style.transform = `scaleX(${left / total})`;
      if (left === 0) { const f = $("#logout-form"); if (f) f.submit(); return; }
      setTimeout(tick, 1000);
    };
    tick();
  }
})();
