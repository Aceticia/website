// keys.js: an optional vim-style keyboard layer, the status line, colour schemes and copy buttons.
// Everything here sits on top of ordinary links and markup; the site works without it.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const status = $(".status");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
  const go = (p) => (location.href = p);

  // ---- status line: mode, messages, position --------------------------------
  let mode = "NORMAL", rec = "", msgTimer;
  const setMode = (m) => { mode = m; $("#mode").textContent = m + (rec ? `  recording @${rec}` : ""); };
  const msg = (t = "", err = false) => {
    const m = $("#msg");
    m.textContent = t;
    m.classList.toggle("err", err);
    clearTimeout(msgTimer);
    if (t) msgTimer = setTimeout(msg, 5000);
  };
  const pos = () => {
    const max = root.scrollHeight - innerHeight;
    $("#pos").textContent = max <= 0 ? "All" : scrollY <= 0 ? "Top" : scrollY >= max - 2 ? "Bot" : Math.round((100 * scrollY) / max) + "%";
  };
  addEventListener("scroll", pos, { passive: true });
  addEventListener("resize", pos, { passive: true });
  pos();

  // ---- trace: a braille waveform, still until a key evokes a response -------
  const trace = $(".trace");
  const cw = trace.scrollWidth / trace.textContent.length || 8; // width of one braille cell
  const DOT = [[1, 2, 4, 64], [8, 16, 32, 128]]; // braille dot bits per column, top to bottom
  let wave = null, phase = 0, evoked = [], raf = 0;
  const base = () => 1.5 + 1.2 * Math.sin((phase += 0.15));
  const cell = (v) => Math.max(0, Math.min(3, Math.round(v)));
  const tick = (now) => {
    evoked = evoked.filter((t0) => now - t0 < 600);
    let v = base();
    for (const t0 of evoked) { const t = now - t0; v -= 2.2 * Math.sin(t / 40) * Math.exp(-t / 160); }
    wave.push(v);
    wave.shift();
    let s = "";
    for (let i = 0; i < wave.length; i += 2) s += String.fromCharCode(0x2800 | DOT[0][cell(wave[i])] | DOT[1][cell(wave[i + 1])]);
    trace.textContent = s;
    raf = evoked.length ? requestAnimationFrame(tick) : 0; // stop once the response has decayed
  };
  // ponytail: one sample per frame, so the sweep is faster on 120 Hz screens
  const poke = () => {
    if (still) return;
    const n = 2 * Math.max(8, Math.floor(trace.clientWidth / cw));
    if (wave?.length !== n) wave = Array.from({ length: n }, base);
    evoked.push(performance.now());
    raf ||= requestAnimationFrame(tick);
  };

  // ---- list cursor: j/k focus each row's title link, so Enter is the browser's own ----
  const items = () => $$(".log li:not(.gone), .prow:not(.phead):not(.gone)");
  let cur = -1, vstart = -1;
  const setCur = (i) => {
    const it = items();
    if (!it.length) { cur = -1; $("#line").textContent = ""; return false; }
    cur = Math.max(0, Math.min(it.length - 1, i));
    const [a, b] = [Math.min(vstart, cur), Math.max(vstart, cur)];
    it.forEach((x, n) => { x.classList.toggle("cursor", n === cur); x.classList.toggle("vsel", vstart >= 0 && n >= a && n <= b); });
    it[cur].querySelector("a")?.focus({ preventScroll: true });
    it[cur].scrollIntoView({ block: "nearest" });
    $("#line").textContent = `${cur + 1}/${it.length}`;
    return true;
  };
  const row = () => items()[cur];
  const move = (d) => setCur(cur < 0 ? 0 : cur + d) || scrollBy({ top: d * 60, behavior: "instant" });
  const half = (d) => scrollBy({ top: (d * innerHeight) / 2, behavior: "instant" });
  const top = () => { if (items().length) setCur(0); scrollTo({ top: 0, behavior: "instant" }); pos(); };
  const bottom = () => { if (items().length) setCur(Infinity); scrollTo({ top: root.scrollHeight, behavior: "instant" }); pos(); };
  const rel = (r) => { const a = $(`a[rel=${r}]`); a ? a.click() : msg(r === "prev" ? "no older post" : "no newer post"); };

  // ---- v / y: BibTeX of the row, the visual range, or the paper page itself ----
  const visual = () => {
    if (vstart >= 0) return endVisual();
    if (!setCur(Math.max(cur, 0))) return msg("nothing to select");
    vstart = cur;
    setMode("VISUAL");
    setCur(cur);
  };
  const endVisual = () => { if (vstart < 0) return; vstart = -1; setMode("NORMAL"); setCur(cur); };
  const yank = async () => {
    const [a, b] = vstart >= 0 ? [Math.min(vstart, cur), Math.max(vstart, cur)] : [cur, cur];
    const bibs = cur < 0 ? [] : items().slice(a, b + 1).map((r) => r.dataset.bib).filter(Boolean);
    endVisual();
    if (!bibs.length && $("#bibtex-src")) bibs.push($("#bibtex-src").textContent.trim());
    if (!bibs.length) return msg("nothing to yank here", true);
    try {
      await navigator.clipboard.writeText(bibs.join("\n\n"));
      msg(bibs.length > 1 ? `${bibs.length} entries yanked` : "bibtex yanked");
    } catch { msg("E353: clipboard unavailable", true); }
  };

  // ---- dd / u: strike a row out and bring it back (cosmetic; a reload restores all) ----
  const undo = [];
  const del = () => {
    const r = row();
    if (!r) return msg("nothing to delete");
    r.classList.add("gone");
    undo.push(r);
    setTimeout(() => (r.hidden = r.classList.contains("gone")), still ? 0 : 250);
    setCur(cur);
    msg("1 line deleted");
  };
  const undel = () => {
    const r = undo.pop();
    if (!r) return msg("Already at oldest change");
    r.classList.remove("gone");
    r.hidden = false;
    setCur(items().indexOf(r));
    msg("1 line restored");
  };

  // ---- a / K: abstract in place, or floating under its row --------------------
  let float = null;
  const closeFloat = () => { float?.remove(); float = null; };
  addEventListener("click", (e) => { if (float && !float.contains(e.target)) closeFloat(); });
  const toggleAbstract = () => { const d = row()?.querySelector("details"); d ? (d.open = !d.open) : msg("no abstract here"); };
  const peek = () => {
    const src = row()?.querySelector("details > div");
    if (!src) return msg("no abstract here");
    closeFloat();
    float = document.createElement("div");
    float.className = "float";
    float.innerHTML = src.innerHTML;
    document.body.append(float);
    const r = row().getBoundingClientRect(), t = row().querySelector("a").getBoundingClientRect(), h = float.offsetHeight;
    const below = r.bottom + h + 48 < innerHeight || r.top - h < 60;
    float.style.left = t.left + scrollX + "px"; // absolute, so it scrolls with its row
    float.style.top = (below ? r.bottom + 4 : r.top - h - 4) + scrollY + "px";
  };

  // ---- / n N *: search with the CSS Custom Highlight API (no DOM changes) ----
  let hits = [], hi = -1, pat = "", mx = 0, my = 0;
  const find = (q) => {
    hits = [];
    const low = q.toLowerCase(), w = document.createTreeWalker($("main"), NodeFilter.SHOW_TEXT);
    if (!low) return;
    for (let n; (n = w.nextNode()); ) {
      const t = n.data.toLowerCase();
      for (let i = t.indexOf(low); i >= 0; i = t.indexOf(low, i + low.length)) {
        const r = document.createRange();
        r.setStart(n, i);
        r.setEnd(n, i + low.length);
        if (r.getClientRects().length) hits.push(r); // skip text inside closed abstracts
      }
    }
  };
  const paint = () => {
    if (!window.Highlight) return;
    CSS.highlights.set("search", new Highlight(...hits));
    CSS.highlights.set("search-cur", new Highlight(...(hits[hi] ? [hits[hi]] : [])));
  };
  const clearSearch = () => { hits = []; hi = -1; paint(); };
  const firstInView = () => Math.max(0, hits.findIndex((r) => r.getBoundingClientRect().top >= 0));
  const show = () => {
    paint();
    if (!hits.length) return msg(`E486: Pattern not found: ${pat}`, true);
    const r = hits[hi].getBoundingClientRect();
    if (r.top < 70 || r.bottom > innerHeight - 60) scrollBy({ top: r.top - innerHeight / 3, behavior: "instant" });
    msg(`/${pat}  [${hi + 1}/${hits.length}]`);
  };
  const search = (q) => { pat = q; find(q); hi = firstInView(); show(); };
  const jump = (d) => {
    if (!pat) return msg("E35: No previous regular expression", true);
    if (!hits.length) return search(pat);
    const n = hits.length;
    hi = (hi + d + n) % n;
    show();
    if (n > 1 && hi === (d > 0 ? 0 : n - 1)) msg(`search hit ${d > 0 ? "BOTTOM, continuing at TOP" : "TOP, continuing at BOTTOM"}`, true);
  };
  addEventListener("mousemove", (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
  const wordUnderMouse = () => {
    const sel = getSelection().toString().trim();
    if (sel) return sel;
    const at = document.caretPositionFromPoint?.(mx, my) ?? document.caretRangeFromPoint?.(mx, my);
    const node = at?.offsetNode ?? at?.startContainer, off = at?.offset ?? at?.startOffset;
    if (node?.nodeType !== Node.TEXT_NODE) return "";
    const t = node.data, w = /[\p{L}\p{N}_-]/u;
    let a = off, b = off;
    while (a > 0 && w.test(t[a - 1])) a--;
    while (b < t.length && w.test(t[b])) b++;
    return t.slice(a, b);
  };
  const star = () => { const w = wordUnderMouse(); w ? search(w) : msg("E348: No string under cursor (point at a word or select it)", true); };

  // ---- f / F: link hints ---------------------------------------------------
  const HOME_ROW = "asdfjkl;";
  // ponytail: fixed-length labels (1, 2 or 3 chars), no weighting by position
  const labels = (n) => { let L = [""]; do L = L.flatMap((p) => [...HOME_ROW].map((c) => p + c)); while (L.length < n); return L.slice(0, n); };
  const visible = (el) => {
    const r = el.getClientRects()[0];
    if (!r || !r.width || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) return false;
    const hit = document.elementFromPoint(Math.min(r.left + 4, innerWidth - 1), Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1));
    return el.contains(hit); // false when a sticky bar covers it
  };
  // label spot: left of the link (its text stays readable), else above it, else over its first letters;
  // never on another link, and always on screen
  const place = (s, r, rects) => {
    const w = s.offsetWidth, h = s.offsetHeight, floor = innerHeight - status.offsetHeight - h;
    const mid = r.height > 2 * h ? r.top : r.top + (r.height - h) / 2; // tall image links: top edge
    const free = (x, y) => rects.every((o) => o === r || o.right <= x + 4 || o.left >= x + w - 4 || o.bottom <= y || o.top >= y + h);
    const [x, y] = [[r.left - w - 2, mid], [r.left, r.top - h]].find(([x, y]) => x >= 0 && y >= 0 && free(x, y)) ?? [r.left, mid];
    s.style.left = Math.max(0, Math.min(x, innerWidth - w)) + "px";
    s.style.top = Math.max(0, Math.min(y, floor)) + "px";
  };
  let hint = null;
  const endHints = () => { hint?.box.remove(); hint = null; removeEventListener("scroll", endHints); setMode("NORMAL"); };
  const hints = (newTab) => {
    const els = $$("a[href], summary, button, select, label.sn-ref").filter(visible);
    if (!els.length) return msg("no links in view");
    const box = document.createElement("div");
    box.className = "hints";
    box.setAttribute("aria-hidden", "true");
    document.body.append(box);
    const ls = labels(els.length), rects = els.map((el) => el.getClientRects()[0]);
    hint = { box, newTab, typed: "", items: els.map((el, i) => {
      const s = document.createElement("span");
      s.textContent = ls[i];
      box.append(s);
      place(s, rects[i], rects);
      return { el, label: ls[i], s };
    }) };
    setMode(newTab ? "HINT (tab)" : "HINT");
    addEventListener("scroll", endHints, { once: true });
  };
  const hintKey = (e) => {
    e.preventDefault();
    if (e.key === "Escape") return endHints();
    if (e.key === "Backspace") hint.typed = hint.typed.slice(0, -1);
    else if (HOME_ROW.includes(e.key)) hint.typed += e.key;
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

  // ---- tidbit: one at random on the home page (the first shows without JS) ----
  const tids = $$(".tidbits p");
  if (tids.length) { tids[0].hidden = true; tids[Math.floor(Math.random() * tids.length)].hidden = false; }

  // ---- :eye: the photo peeks in from the right; its googly pupils chase the pointer on a spring ----
  // The slider sets the jiggle: 0 is critically damped (no overshoot), 1 barely damped and bouncy off the rim.
  let face = null, eyes = [], jiggle = still ? 0 : +(store("jiggle") ?? 0.6), eyeRaf = 0, last = 0;
  const K = 150; // spring stiffness, 1/s²
  const step = (now) => {
    const dt = Math.min(0.033, (now - (last || now)) / 1000), c = 2 * Math.sqrt(K) * (1 - 0.95 * jiggle), bounce = 0.8 * jiggle;
    let moving = false;
    last = now;
    for (const o of eyes) {
      o.vx += (K * (o.tx - o.x) - c * o.vx) * dt;
      o.vy += (K * (o.ty - o.y) - c * o.vy) * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      const d = Math.hypot(o.x, o.y);
      if (d > o.R) { // hit the rim: stay inside, reflect the outward velocity
        const nx = o.x / d, ny = o.y / d, vr = o.vx * nx + o.vy * ny;
        o.x = nx * o.R; o.y = ny * o.R;
        if (vr > 0) { o.vx -= (1 + bounce) * vr * nx; o.vy -= (1 + bounce) * vr * ny; }
      }
      o.el.style.setProperty("--x", o.x + "px");
      o.el.style.setProperty("--y", o.y + "px");
      moving ||= Math.abs(o.vx) + Math.abs(o.vy) + Math.abs(o.tx - o.x) + Math.abs(o.ty - o.y) > 0.05;
    }
    if (moving && face) eyeRaf = requestAnimationFrame(step);
    else eyeRaf = last = 0; // at rest: no frames until the pointer moves
  };
  const look = (e) => {
    for (const o of eyes) {
      const r = o.el.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
      const k = (Math.min(1, Math.hypot(dx, dy) / 100) * o.R) / (Math.hypot(dx, dy) || 1);
      o.tx = dx * k;
      o.ty = dy * k;
    }
    eyeRaf ||= requestAnimationFrame(step);
  };
  const eye = () => {
    if (face) {
      face.remove();
      face = null;
      cancelAnimationFrame(eyeRaf);
      eyeRaf = last = 0;
      return removeEventListener("pointermove", look);
    }
    face = document.createElement("div");
    face.className = "face";
    face.innerHTML = `<div class="dither" role="img" aria-label="Photo of Chris Liu, watching you" title="click to dismiss"><i class="eye"></i><i class="eye"></i></div>
      <label${still ? " hidden" : ""}>jiggle <input type="range" min="0" max="1" step="0.05" value="${jiggle}"></label>`;
    $(".dither", face).style.setProperty("--mask", `url(${status.dataset.face})`);
    $(".dither", face).addEventListener("click", eye);
    const slider = $("input", face);
    slider.addEventListener("input", () => store("jiggle", (jiggle = +slider.value)));
    slider.addEventListener("change", () => slider.blur()); // hand the keys back to the page
    document.body.append(face);
    eyes = $$(".eye", face).map((el) => ({ el, R: 0.22 * el.clientWidth, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 })); // R: pupil travel to the rim
    addEventListener("pointermove", look, { passive: true });
  };

  // ---- ? help --------------------------------------------------------------
  const HELP = [
    ["j k", "next / previous item (scroll on posts); Enter opens it"], ["h l", "back / forward"],
    ["gg G", "top / bottom"], ["^d ^u", "half a page down / up"], ["[[ ]]", "older / newer post"], ["f F", "link hints (F: new tab)"],
    ["/ n N", "search, next, previous"], ["*", "search the word under the mouse or the selection"],
    ["a K", "abstract: toggle in place / float"], ["y", "copy BibTeX (highlighted paper, or this paper's page)"], ["v … y", "select papers, copy all their BibTeX"],
    ["p", "photo: dithered / original"], [":eye", "summon (or dismiss) a watcher"], ["dd u", "delete a row (cosmetic) / undo"], ["q&lt;x&gt;", "record a macro (it records nothing)"],
    [":", "command line: papers blog log cv home e eye help q"], [":colorscheme", "switch theme (Tab completes the names)"],
    [":set", "bg=dark bg=light keys nokeys"], ["?", "this help"],
  ];
  const help = () => {
    let d = $("#help");
    if (!d) {
      d = document.createElement("dialog");
      d.id = "help";
      d.setAttribute("aria-labelledby", "help-title");
      d.innerHTML = `<h2 id="help-title">KEYS</h2><dl class="keys">${HELP.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
        <p class="dim small">Esc or ? closes · <b>:set nokeys</b> or the status-line button turns keys off</p>
        <form method="dialog"><button class="btn">close</button></form>`;
      d.addEventListener("click", (e) => e.target === d && d.close());
      document.body.append(d);
    }
    d.open ? d.close() : d.showModal();
  };
  $("#helpbtn").addEventListener("click", help);

  // ---- copy buttons (work with keys off and on touch) ----------------------
  $$("[data-copy]").forEach((b) => {
    b.hidden = false;
    const label = b.textContent;
    b.addEventListener("click", () => navigator.clipboard.writeText($(b.dataset.copy).textContent.trim())
      .then(() => (b.textContent = "copied"), () => (b.textContent = "copy failed"))
      .then(() => setTimeout(() => (b.textContent = label), 2000)));
  });

  // ---- colour schemes: :colorscheme / :set bg= --------------------------------
  const SCHEMES = status.dataset.schemes.split(" "); // the first is the default
  const DARK = ["acme-night", "ink"];
  const scheme = () => root.dataset.scheme || SCHEMES[0];
  const setScheme = (n) => {
    root.dataset.scheme = n;
    store("scheme", n);
    store(DARK.includes(n) ? "scheme-dark" : "scheme-light", n); // remembered for :set bg=
  };
  const syncScheme = () => { const s = store("scheme"); if (s) root.dataset.scheme = s; };
  addEventListener("pageshow", syncScheme); // also after Back, when the page may hold an older choice
  syncScheme();

  // ---- : command line ------------------------------------------------------
  let index = null;
  const loadIndex = () => (index ??= fetch("/index.json").then((r) => r.json()).catch(() => []));
  const SET = ["keys", "nokeys", "bg=dark", "bg=light", "nu"];
  const QUIPS = ["this is a website; there is nothing to quit", "close the tab, perhaps?", "E37: No write since last change (there was never a write)", "E37: still here"];
  let quits = 0;
  const CMDS = {
    home: () => go("/"), papers: () => go("/papers/"), blog: () => go("/blogs/"), log: () => go("/archive/"), cv: () => go("/cv.pdf"),
    e: async (arg) => {
      if (!arg) return msg("E32: No file name", true);
      const best = fuzzy(arg, await loadIndex(), (x) => `${x.p} ${x.t}`)[0];
      best ? go(best.p) : msg(`E447: Can't find file "${arg}"`, true);
    },
    colorscheme: (arg) => {
      if (!arg) return msg(scheme());
      SCHEMES.includes(arg) ? setScheme(arg) : msg(`E185: Cannot find color scheme '${arg}'`, true);
    },
    set: (arg) => {
      if (arg === "keys" || arg === "nokeys") return setKeys(arg === "keys");
      if (arg === "bg=dark") return setScheme(store("scheme-dark") || SCHEMES[0]);
      if (arg === "bg=light") return setScheme(store("scheme-light") || "acme");
      if (arg === "bg") return msg(`background=${DARK.includes(scheme()) ? "dark" : "light"}`);
      if (arg === "nu") return msg("no line numbers here, by design");
      msg(`E518: Unknown option: ${arg}`, true);
    },
    help, eye,
    q: () => msg(QUIPS[Math.min(quits++, QUIPS.length - 1)], true),
    w: () => msg("E45: 'readonly' option is set (it's a website)", true),
  };
  Object.assign(CMDS, { index: CMDS.home, blogs: CMDS.blog, archive: CMDS.log, "q!": CMDS.q, wq: CMDS.q, x: CMDS.q });
  const run = (v) => {
    const m = v.match(/^(\S+)\s*(.*)$/);
    if (!m) return;
    const f = CMDS[m[1]];
    f ? f(m[2].trim()) : msg(`E492: Not an editor command: ${v}`, true);
  };
  // rank: an exact substring first (earlier is better), then the letters in order (tighter is better)
  const fuzzy = (q, list, key = (x) => x) => {
    q = q.toLowerCase();
    return list.map((it) => {
      const s = key(it).toLowerCase(), at = s.indexOf(q);
      if (at >= 0) return [it, at / 1000];
      let i = -1, first = -1;
      for (const ch of q) { i = s.indexOf(ch, i + 1); if (i < 0) return null; if (first < 0) first = i; }
      return [it, 1 + i - first + first / 1000];
    }).filter(Boolean).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  };
  // completion candidates: { value put in the command line, label shown in the menu }
  const candidates = async (v) => {
    const m = v.match(/^(\S*)\s+(.*)$/), opt = (value, label = value) => ({ value, label });
    if (!m) return fuzzy(v, Object.keys(CMDS)).map((c) => opt(c));
    const [, c, arg] = m;
    if (c === "e") return fuzzy(arg, await loadIndex(), (x) => `${x.p} ${x.t}`).map((x) => opt(`e ${x.p}`, x.t));
    if (c === "set") return fuzzy(arg, SET).map((x) => opt(`set ${x}`));
    if (c === "colorscheme") return fuzzy(arg, SCHEMES).map((x) => opt(`colorscheme ${x}`));
    return [];
  };

  // one input serves both ":" commands and "/" search
  const line = document.createElement("label");
  line.id = "cmdline";
  line.hidden = true;
  line.innerHTML = `:<input aria-label="command line" autocomplete="off" autocapitalize="off" spellcheck="false">`;
  const cmd = $("input", line);
  const wild = document.createElement("div");
  wild.id = "wild";
  wild.hidden = true;
  status.append(line, wild);
  let comp = null, prompt = ":";
  const cmdline = (p) => {
    prompt = line.firstChild.data = p;
    setMode(p === "/" ? "SEARCH" : "COMMAND");
    line.hidden = false;
    cmd.value = "";
    cmd.focus();
    if (p === ":") loadIndex();
  };
  const closeCmd = () => { if (line.hidden) return; line.hidden = wild.hidden = true; comp = null; setMode("NORMAL"); cmd.blur(); };
  const complete = async (dir) => {
    if (!comp) { const list = await candidates(cmd.value); if (!list.length) return; comp = { list, i: -1 }; }
    const n = comp.list.length;
    comp.i = (comp.i + dir + n) % n;
    cmd.value = comp.list[comp.i].value;
    wild.hidden = false;
    wild.replaceChildren(...comp.list.slice(Math.max(0, comp.i - 4), comp.i + 6).map((o) => {
      const s = document.createElement(o === comp.list[comp.i] ? "b" : "span");
      s.textContent = o.label;
      return s;
    }));
  };
  cmd.addEventListener("keydown", (e) => {
    if (keysOn) poke();
    if (e.key === "Escape" || (e.key === "Backspace" && !cmd.value)) {
      e.preventDefault();
      if (prompt === "/") clearSearch();
      closeCmd();
    } else if (e.key === "Enter") {
      e.preventDefault();
      const v = cmd.value.trim();
      closeCmd();
      if (prompt === ":") run(v);
      else v ? search(v) : jump(1);
    } else if (e.key === "Tab" && prompt === ":") { e.preventDefault(); complete(e.shiftKey ? -1 : 1); }
  });
  cmd.addEventListener("input", () => {
    comp = null;
    wild.hidden = true;
    if (prompt === "/") { pat = cmd.value; find(pat); hi = firstInView(); paint(); }
  });
  cmd.addEventListener("blur", closeCmd);

  // ---- keys on/off (WCAG 2.1.4), persisted ------------------------------------
  let keysOn = store("keys") !== "off";
  const toggle = $("#keystoggle");
  const setKeys = (on, quiet) => {
    keysOn = on;
    root.classList.toggle("keys-on", on);
    toggle.textContent = `vim keys: ${on ? "on" : "off"}`;
    toggle.setAttribute("aria-pressed", on);
    if (!quiet) { store("keys", on ? "on" : "off"); msg(on ? "keys on" : "keys off"); }
  };
  toggle.addEventListener("click", () => setKeys(!keysOn));
  setKeys(keysOn, true);

  // ---- dispatch --------------------------------------------------------------
  const MAP = {
    j: () => move(1), k: () => move(-1), h: () => history.back(), l: () => history.forward(),
    gg: top, G: bottom, "[[": () => rel("prev"), "]]": () => rel("next"),
    f: () => hints(false), F: () => hints(true), ":": () => cmdline(":"), "/": () => cmdline("/"), "?": help,
    n: () => jump(1), N: () => jump(-1), "*": star, a: toggleAbstract, K: peek, y: yank, v: visual, dd: del, u: undel,
    p: () => { const f = $(".photo"); f ? f.classList.toggle("orig") : msg("no photo here"); },
    Escape: () => { endVisual(); clearSearch(); },
  };
  const isPrefix = (s) => s === "q" || Object.keys(MAP).some((k) => k.length > s.length && k.startsWith(s));
  let pending = "", pendingTimer;
  const showcmd = (s) => { pending = s; $("#showcmd").textContent = s; };
  addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t.isContentEditable || t.matches?.("input:not([type=checkbox]), textarea, select")) return;
    if (e.ctrlKey) { // the one modifier binding, as in vim: ^d / ^u; every other ctrl combo is left to the browser
      if (keysOn && !hint && !e.shiftKey && (e.key === "d" || e.key === "u")) { e.preventDefault(); poke(); half(e.key === "d" ? 1 : -1); }
      return;
    }
    if (hint) return hintKey(e);
    if (!keysOn || e.key === "Shift" || e.key === "Enter") return; // Enter: the focused link or button handles it
    const helpDialog = $("#help");
    if (helpDialog?.open) { if (e.key === "?") { e.preventDefault(); helpDialog.close(); } return; }
    poke();
    msg();
    closeFloat();
    clearTimeout(pendingTimer);
    const seq = pending + e.key;
    if (pending === "q") { // q<register> starts a (cosmetic) recording
      e.preventDefault();
      showcmd("");
      if (/^[a-z0-9]$/i.test(e.key)) { rec = e.key; setMode(mode); }
    } else if (e.key === "q" && rec && !pending) { e.preventDefault(); rec = ""; setMode(mode); }
    else if (MAP[seq]) { e.preventDefault(); showcmd(""); MAP[seq](); }
    else if (isPrefix(seq)) {
      e.preventDefault();
      showcmd(seq);
      pendingTimer = setTimeout(() => showcmd(""), 1000);
    } else showcmd("");
  });
})();
