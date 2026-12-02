// keys.js: a vim-ish keyboard layer on top of ordinary links. The site works without it.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const status = $(".status");
  const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };

  let keysOn = store("keys") !== "off";
  let mode = "NORMAL";
  const setMode = (m) => { mode = m; $("#mode").textContent = m; };
  const msg = (t = "", err = false) => { const m = $("#msg"); m.textContent = t; m.classList.toggle("err", err); };

  // ---- position: Top / NN% / Bot, and N/M on list pages -------------------
  const pos = () => {
    const max = root.scrollHeight - innerHeight;
    $("#pos").textContent = max <= 0 ? "All" : scrollY <= 0 ? "Top" : scrollY >= max - 2 ? "Bot" : Math.round((100 * scrollY) / max) + "%";
  };
  addEventListener("scroll", pos, { passive: true });
  addEventListener("resize", pos, { passive: true });
  pos();

  // ---- list cursor ---------------------------------------------------------
  const items = () => $$(".log li, .prow:not(.phead)");
  let cur = -1;
  const setCur = (i) => {
    const it = items();
    if (!it.length) return false;
    cur = Math.max(0, Math.min(it.length - 1, i));
    it.forEach((x, n) => x.classList.toggle("cursor", n === cur));
    it[cur].scrollIntoView({ block: "nearest" });
    $("#line").textContent = `${cur + 1}/${it.length}`;
    return true;
  };
  const move = (d) => setCur(cur < 0 ? 0 : cur + d) || scrollBy({ top: d * 60, behavior: "instant" });
  const open = () => { const a = items()[cur]?.querySelector("a"); if (a) a.click(); };
  const top = () => { if (items().length) setCur(0); scrollTo({ top: 0, behavior: "instant" }); pos(); };
  const bottom = () => { if (items().length) setCur(Infinity); scrollTo({ top: root.scrollHeight, behavior: "instant" }); pos(); };
  const rel = (r) => { const a = $(`a[rel=${r}]`); a ? a.click() : msg(r === "prev" ? "no older post" : "no newer post"); };

  // ---- f / F: link hints ---------------------------------------------------
  const HOME = "asdfjkl;";
  // ponytail: fixed-length labels (1, 2 or 3 chars), no weighting by position
  const labels = (n) => { let L = [""]; do L = L.flatMap((p) => [...HOME].map((c) => p + c)); while (L.length < n); return L.slice(0, n); };
  const visible = (el) => { const r = el.getClientRects()[0]; return r && r.width && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  let hint = null;
  const endHints = () => { hint?.box.remove(); hint = null; removeEventListener("scroll", endHints); setMode("NORMAL"); };
  const hints = (newTab) => {
    const els = $$("a[href], summary, button, label.sn-ref").filter(visible);
    if (!els.length) return msg("no links in view");
    const box = document.createElement("div");
    box.className = "hints";
    box.setAttribute("aria-hidden", "true");
    const ls = labels(els.length);
    hint = { box, newTab, typed: "", items: els.map((el, i) => {
      const r = el.getClientRects()[0], s = document.createElement("span");
      s.textContent = ls[i];
      s.style.left = r.left + "px";
      s.style.top = r.top + "px";
      box.append(s);
      return { el, label: ls[i], s };
    }) };
    document.body.append(box);
    setMode(newTab ? "HINT (tab)" : "HINT");
    addEventListener("scroll", endHints, { once: true });
  };
  const hintKey = (e) => {
    e.preventDefault();
    if (e.key === "Escape") return endHints();
    if (e.key === "Backspace") hint.typed = hint.typed.slice(0, -1);
    else if (HOME.includes(e.key)) hint.typed += e.key;
    else return;
    const t = hint.typed, hit = hint.items.filter((x) => x.label.startsWith(t));
    hint.items.forEach((x) => { x.s.hidden = !x.label.startsWith(t); x.s.innerHTML = `<i>${t}</i>${x.label.slice(t.length)}`; });
    if (hit.length > 1) return;
    const { newTab } = hint;
    endHints();
    if (!hit.length) return msg("no such hint", true);
    const el = hit[0].el;
    if (newTab && el.href) window.open(el.href, "_blank", "noopener");
    else { el.focus(); el.click(); }
  };

  // ---- ? help --------------------------------------------------------------
  const HELP = [
    ["j k", "next / previous item (scroll on posts)"], ["Enter", "open highlighted item"], ["h l", "back / forward"],
    ["gg G", "top / bottom"], ["[[ ]]", "older / newer post"], ["f F", "link hints (F: new tab)"],
    [":", "command line: papers blog cv log e help q"], [":colorscheme", "acme paper manuscript cyanotype ink acme-night"],
    [":set", "bg=dark bg=light keys nokeys"], ["?", "this help"],
  ];
  const help = () => {
    let d = $("#help");
    if (!d) {
      d = document.createElement("dialog");
      d.id = "help";
      d.innerHTML = `<h2>KEYS</h2><dl class="keys">${HELP.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
        <p class="dim small">Esc or ? closes · <b>:set nokeys</b> or the status-line button turns keys off</p>`;
      d.addEventListener("click", (e) => e.target === d && d.close());
      document.body.append(d);
    }
    d.open ? d.close() : d.showModal();
  };

  // ---- : command line ------------------------------------------------------
  let index = null;
  const loadIndex = () => (index ??= fetch("/index.json").then((r) => r.json()).catch(() => []));
  const go = (p) => (location.href = p);
  const SET = ["keys", "nokeys", "bg=dark", "bg=light", "nu"];
  const SCHEMES = ["acme", "paper", "manuscript", "cyanotype", "ink", "acme-night"];
  const DARK = ["ink", "acme-night"];
  const scheme = () => root.dataset.scheme || (matchMedia("(prefers-color-scheme: dark)").matches ? "ink" : "acme");
  const setScheme = (n) => {
    root.dataset.scheme = n;
    store("scheme", n);
    store(DARK.includes(n) ? "scheme-dark" : "scheme-light", n); // remembered for :set bg=
  };
  const QUIPS = ["this is a website; there is nothing to quit", "close the tab, perhaps?", "E37: No write since last change (there was never a write)", "E37: still here"];
  let quits = 0;
  const CMDS = {
    papers: () => go("/papers/"), blog: () => go("/blogs/"), cv: () => go("/cv.pdf"), log: () => go("/archive/"),
    colorscheme: (arg) => {
      if (!arg) return msg(scheme());
      SCHEMES.includes(arg) ? setScheme(arg) : msg(`E185: Cannot find color scheme '${arg}'`, true);
    },
    help, q: () => msg(QUIPS[Math.min(quits++, QUIPS.length - 1)], true),
    e: async (arg) => {
      if (!arg) return msg("E32: No file name", true);
      const best = fuzzy(arg, await loadIndex(), (x) => `${x.p} ${x.t}`)[0];
      best ? go(best.p) : msg(`E447: Can't find file "${arg}"`, true);
    },
    set: (arg) => {
      if (arg === "keys" || arg === "nokeys") return setKeys(arg === "keys");
      if (arg === "bg=dark") return setScheme(store("scheme-dark") || "ink");
      if (arg === "bg=light") return setScheme(store("scheme-light") || "acme");
      if (arg === "bg") return msg(`background=${DARK.includes(scheme()) ? "dark" : "light"}`);
      if (arg === "nu") return msg("no line numbers here, by design");
      msg(`E518: Unknown option: ${arg}`, true);
    },
  };
  CMDS["q!"] = CMDS.q;
  const run = (v) => {
    const m = v.match(/^(\S+)\s*(.*)$/);
    if (!m) return;
    const f = CMDS[m[1]];
    f ? f(m[2].trim()) : msg(`E492: Not an editor command: ${v}`, true);
  };
  // subsequence match, tighter and earlier matches first
  const fuzzy = (q, list, key = (x) => x) => list.map((it) => {
    const s = key(it).toLowerCase();
    let i = -1, first = -1;
    for (const ch of q.toLowerCase()) { i = s.indexOf(ch, i + 1); if (i < 0) return null; if (first < 0) first = i; }
    return [it, i - first + first / 100];
  }).filter(Boolean).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  const candidates = async (v) => {
    const m = v.match(/^(\S*)\s+(.*)$/);
    if (!m) return fuzzy(v, Object.keys(CMDS));
    const [, c, arg] = m;
    if (c === "e") return fuzzy(arg, await loadIndex(), (x) => `${x.p} ${x.t}`).map((x) => `e ${x.p}`);
    if (c === "set") return fuzzy(arg, SET).map((x) => `set ${x}`);
    if (c === "colorscheme") return fuzzy(arg, SCHEMES).map((x) => `colorscheme ${x}`);
    return [];
  };

  const line = document.createElement("label");
  line.id = "cmdline";
  line.hidden = true;
  line.innerHTML = `:<input aria-label="command line" autocomplete="off" autocapitalize="off" spellcheck="false">`;
  const cmd = $("input", line);
  const wild = document.createElement("div");
  wild.id = "wild";
  wild.hidden = true;
  status.append(line, wild);
  let comp = null;
  const cmdline = () => { setMode("COMMAND"); line.hidden = false; cmd.value = ""; cmd.focus(); loadIndex(); };
  const closeCmd = () => { if (line.hidden) return; line.hidden = wild.hidden = true; comp = null; setMode("NORMAL"); cmd.blur(); };
  const complete = async (dir) => {
    if (!comp) { const list = await candidates(cmd.value); if (!list.length) return; comp = { list, i: -1 }; }
    const n = comp.list.length;
    comp.i = (comp.i + dir + n) % n;
    cmd.value = comp.list[comp.i];
    wild.hidden = false;
    wild.replaceChildren(...comp.list.slice(Math.max(0, comp.i - 4), comp.i + 6).map((t) => {
      const s = document.createElement(t === cmd.value ? "b" : "span");
      s.textContent = t;
      return s;
    }));
  };
  cmd.addEventListener("keydown", (e) => {
    if (e.key === "Escape" || (e.key === "Backspace" && !cmd.value)) { e.preventDefault(); closeCmd(); }
    else if (e.key === "Enter") { e.preventDefault(); const v = cmd.value.trim(); closeCmd(); run(v); }
    else if (e.key === "Tab") { e.preventDefault(); complete(e.shiftKey ? -1 : 1); }
  });
  cmd.addEventListener("input", () => { comp = null; wild.hidden = true; });
  cmd.addEventListener("blur", closeCmd);

  // ---- keys on/off (WCAG 2.1.4) --------------------------------------------
  const btn = $("#keystoggle");
  const setKeys = (on, quiet) => {
    keysOn = on;
    root.classList.toggle("keys-on", on);
    btn.textContent = `keys: ${on ? "on" : "off"}`;
    btn.setAttribute("aria-pressed", on);
    if (!quiet) { store("keys", on ? "on" : "off"); msg(on ? "keys on" : "keys off; the status-line button turns them back on"); }
  };
  btn.addEventListener("click", () => setKeys(!keysOn));
  setKeys(keysOn, true);

  // ---- dispatch --------------------------------------------------------------
  const MAP = {
    j: () => move(1), k: () => move(-1), h: () => history.back(), l: () => history.forward(),
    gg: top, G: bottom, "[[": () => rel("prev"), "]]": () => rel("next"),
    f: () => hints(false), F: () => hints(true), ":": cmdline, "?": help, Enter: open,
  };
  let pending = "", timer;
  const showcmd = (s) => { pending = s; $("#showcmd").textContent = s; };
  addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t.isContentEditable || t.matches?.("input:not([type=checkbox]), textarea, select")) return;
    if (hint) return hintKey(e);
    if (!keysOn) return;
    const help_ = $("#help");
    if (help_?.open) { if (e.key === "?") { e.preventDefault(); help_.close(); } return; }
    if (e.key === "Enter" && (cur < 0 || document.activeElement !== document.body)) return; // native Enter on focused links
    msg();
    clearTimeout(timer);
    const seq = pending + e.key;
    if (MAP[seq]) { e.preventDefault(); showcmd(""); MAP[seq](); }
    else if (Object.keys(MAP).some((k) => k.length > seq.length && k.startsWith(seq))) {
      e.preventDefault();
      showcmd(seq);
      timer = setTimeout(() => showcmd(""), 1000);
    } else showcmd("");
  });
})();
