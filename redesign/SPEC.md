# chris.earth redesign — implementation spec

Hand-off from a design session. Implement in this Hugo repo (currently Hugo 0.147.2 + PaperMod vendored in
`themes/PaperMod`, with overrides in `layouts/`; deployed by `.github/workflows/hugo.yml` to GitHub Pages on push to `main`).
Work on this branch; don't touch `main` or the workflow.
Visual references are in `sketches/` (open in a browser; they are static mockups written in a
canvas-tool dialect — ignore `<x-dc>`, `<helmet>`, `<sc-for>`, `{{…}}` and the `DCLogic` script; read them
for layout, spacing and colour only). Where this spec and a sketch disagree, the spec wins.

## Principles (non-negotiable)

1. **Progressive enhancement.** The site must be fully usable with mouse/touch and no JS. Every
   keybinding is a layer on top of ordinary links. No content reachable only by keyboard.
2. **Still until touched.** Nothing animates on its own. No typing effects, blinking cursors, boot
   screens, CRT/scanlines, glitch, matrix rain, neon, green-on-black. Motion only in response to input.
3. **Light by default.** acme palette is the default; dark schemes are opt-in.
4. **Plain JS, no framework, no build step beyond Hugo.** One `keys.js` (target < ~400 lines) + one CSS file.
5. **Accessible.** Single-key shortcuts must be disableable (WCAG 2.1.4): `:set nokeys` persisted in
   localStorage. Never capture keys while focus is in an input/textarea/contenteditable or when a
   modifier (Ctrl/Cmd/Alt) is held. Real `<a>`/`<button>` elements only. Respect `prefers-reduced-motion`.

## Structure changes

- **Drop thumbnails/cover images** from list pages.
- **Remove `/archive/`** as a nav item; its content (papers + posts, reverse-chron) becomes the **LOG**
  section on the home page (latest ~7 entries, then "N older entries — papers(7) or :log"). Keep the
  `/archive/` URL working (redirect or keep the page) so old links don't break.
- **Header** becomes an acme-style tag bar: current path in bold (`~/chris.earth/papers/`) followed by
  plain links (Index, Papers, Blog, CV, Mail, Scholar, GitHub). Replaces PaperMod's header.
- **Footer status line** on every page (see Status line).

### Home (`sketches/home.html`)
Man-page layout, max-width ~880px, monospace:
- Running header: `CHRIS(1)   Researcher's Manual   CHRIS(1)`; matching footer `chris.earth  <build date>  CHRIS(1)`.
- Sections: NAME, SYNOPSIS, DESCRIPTION, LOG, KEYS, SEE ALSO. Section bodies indented 4ch.
- Photo: right of NAME/SYNOPSIS/DESCRIPTION, 176×220, 1px border, caption `fig. 0 · chris.jpg`.
  Stacks above the text on narrow screens (`flex-wrap: wrap-reverse`).
  Render the photo as a **1-bit dither** (Atkinson preferred) in the text colour on a transparent
  background so it follows the active colour scheme (generate a PNG with alpha at build time or once,
  offline — e.g. a small Python/Pillow script committed under `tools/`). Original photo shown on hover/`p`.
- Bio copy: reuse `params.profileMode.subtitle` from `config.yml`. Source photo: `static/picture.png`.

### Papers (`sketches/papers.html`)
Dense table, max-width ~1040px. Columns: cursor gutter (2ch) · date (8ch) · title+authors · topic (16ch) · links (13ch).
- Grouped by year (2026, 2025, then "2024 – 2021" with full dates).
- `●` before the title marks first-author papers; the owner's name bolded in author lists.
- Topic tags and links per row. Existing paper front matter already has `tags`, `author` (full list),
  `summary`/`description`, `cover`, and `editPost.URL`/`editPost.Text` (= paper link + venue, e.g.
  "Nature Communications"). Links (Link/Code/Data) and the abstract currently live in the page body under
  `##### Links` / `##### Abstract`, plus a `##### My role in the project` section.
  **Migrate** these into front matter rather than inventing data: `venue` (from editPost.Text),
  `links: {paper, pdf, code, data}`, `abstract`, `role`, `bibtex` (only if available), `topics`
  (short tags, 1–2 per paper). First author = `author[0]` matches the owner — derive it, don't store it.
  Render a link only if the field exists. Show the venue in the row (dim, after the date or under the title).
  Keep the paper detail pages (they hold "My role in the project").
- Abstract hidden by default; `a` (or a click on a small "abstract" toggle) expands it under the
  highlighted row in an indented box.
- Highlighted row = one continuous background band spanning all columns (`cursorline`), not per-cell.

### Blog post (`sketches/post.html`)
- **No line-number gutter** (explicitly rejected).
- Meta line (`2026-02 · blog(7) · 4 min`), title, summary.
- Prose in a serif (Source Serif 4, 18px, ~68ch measure); headings, code, captions, chrome in mono.
- Tufte-style sidenotes in the right margin on wide screens; inline/collapsible below the
  paragraph on narrow screens. Implement as a Hugo shortcode `{{< sidenote >}}…{{< /sidenote >}}`.
- Figures: 1px border, mono caption `fig N · …`.
- Prev/next post links in the tag bar.

## Colour schemes (`sketches/colorschemes.html`)

CSS custom properties on `:root[data-scheme=…]`. Default `acme`. Switch with `:colorscheme <name>`
(tab-completes), persisted in localStorage; also honour `prefers-color-scheme: dark` → `ink` only if the
visitor hasn't chosen. `:set bg=dark|light` toggles between the last-used dark/light scheme.

| name | bg | bar | border | fg | dim | link | accent | hl (cursorline) | hint bg / fg | trace |
|---|---|---|---|---|---|---|---|---|---|---|
| acme | #FFFFEA | #EAFFFF | #8888CC | #111111 | #5A5A4A | #0B3D91 | #7A5C00 | #EEEE9E | #111111 / #FFFFEA | #4A4A9A |
| paper | #F8F8F6 | #ECECE8 | #C4C4BC | #1A1A1A | #5E5E58 | #1F4FB5 | #8A3B12 | #FFF1A8 | #1F4FB5 / #FFFFFF | #8A8A80 |
| manuscript | #FBF3DB | #EFE2BE | #BDAE93 | #3C3836 | #66605A | #075E73 | #9D3A08 | #F2DFA6 | #9D3A08 / #FBF3DB | #79740E |
| cyanotype | #F1F5F9 | #DCE6F0 | #9DB2C8 | #0F1E2E | #4A5B6C | #0B5CAD | #A4410E | #D7E7FA | #0F1E2E / #F1F5F9 | #5A7FA6 |
| ink (dark) | #1C1B18 | #26251F | #3F3D33 | #E8E3D3 | #A39E8C | #93B8E6 | #D9A75E | #35332A | #D9A75E / #1C1B18 | #8E8A6E |
| acme-night (dark) | #17170F | #14211F | #3A3A52 | #EDEDD8 | #A8A88E | #A8B8F5 | #E0C36A | #33331C | #EEEE9E / #17170F | #8888CC |

Check every text/background pair for ≥ 4.5:1 contrast and adjust shades that fail (dim text especially).

Typography: IBM Plex Mono (400/500/600) for everything except post prose (Source Serif 4).
Self-host the fonts (woff2) rather than Google Fonts. Size things in `ch` where alignment matters.

## Status line

Fixed to the bottom of the viewport, `bar` background, 13px:
`MODE  path  [trace]  [pending keys]  [message]  line,col  Top|NN%|Bot`
- MODE: NORMAL / HINT / COMMAND / VISUAL.
- Trace: a strip of braille characters (U+2800 block) drawn as a slow waveform, `trace` colour.
  **Static until input**: each keypress injects a small spike/evoked response that decays over ~600ms.
  Implement as a ring buffer rendered to braille text; requestAnimationFrame only while decaying.
  Disabled under `prefers-reduced-motion`.
- Pending keys (showcmd): e.g. after `g`, show `g` until the sequence completes or times out (1s).
- Messages: transient, cleared on next key.
- On touch devices: hide keys-related parts; keep path + a tappable menu.

## Keymap

| key | action |
|---|---|
| `j` / `k` | next/prev item on list pages (log rows, paper rows); scroll on post pages |
| `Enter` | open highlighted item |
| `h` / `l` | history back / forward |
| `gg` / `G` | top / bottom |
| `[[` / `]]` | prev / next post (post pages) |
| `f` | link hints: label every visible link with home-row labels (a s d f j k l ;), typing narrows, completion follows, `Esc` cancels. `F` opens in new tab. |
| `/` | in-page search (incremental highlight, `n`/`N` next/prev). preventDefault so Firefox quick-find doesn't open. |
| `*` | on an author name / word under cursor: highlight all occurrences, `n`/`N` cycles |
| `a` | toggle abstract of highlighted paper |
| `K` | abstract in a small floating box for highlighted paper |
| `y` | copy BibTeX of highlighted paper → message `bibtex yanked` |
| `v` … `y` | visual mode over paper rows, yank BibTeX of the range → `N entries yanked` |
| `dd` / `u` | strike-through + collapse a log row / restore it (purely cosmetic, nothing persists) → `1 line deleted` |
| `q<reg>` | status line shows `recording @<reg>`; `q` stops. Cosmetic. |
| `p` | toggle dithered/original photo on home |
| `?` | help overlay listing keys |
| `:` | command line (bottom), with fuzzy tab completion |

Commands: `:papers` `:blog` `:cv` `:log` `:e <path>` (fuzzy over papers + posts) `:colorscheme <name>`
`:set bg=dark|light` `:set nokeys|keys` `:set nu` (no-op or toggles line numbers on posts) `:help` `:q`
(never closes anything; increments a counter and shows a different one-line message each time, e.g. ending at `E37: still here`).

The `:e` completion index should be generated by Hugo (a JSON output format listing title, path, date, type).

## Implementation plan (suggested order)

1. New base layout + CSS variables + tag bar + status line (static) + acme scheme. Remove PaperMod chrome.
2. Home: man-page layout, LOG from papers + blog, photo slot.
3. Papers list with new front matter; migrate existing 8 papers.
4. Post template, sidenote shortcode.
5. `keys.js`: j/k/Enter/h/l/gg/G, `:` with commands, `f` hints, `?`.
6. Colour schemes + `:colorscheme` + persistence.
7. Trace, showcmd, `/`, `*`, `a`/`K`/`y`/visual, `dd`/`u`, `q`, `:q` messages.
8. Dither script for the photo.
9. **Remove PaperMod.** Once every page renders from our own templates, delete `themes/PaperMod`, drop
   `theme:` and all PaperMod-only `params` from `config.yml`, delete the now-unused overrides in
   `layouts/` and `assets/css/` (PaperMod's `common/`, `core/`, `extended/custom.css`), and the PaperMod
   archetypes. `hugo --printUnusedTemplates` and a full build with no warnings are the check. Result:
   Hugo + our ~5 templates + one CSS + one JS, nothing else.

Each step should leave the site deployable. Test at 375px width and with JS disabled after each step.

## Housekeeping (fold into the steps above)

Visual / performance
- `static/picture.png` is 1.9 MB at 998×1102 and displayed at 160px. Move it to `assets/` and serve
  resized versions via Hugo image processing (the dithered PNG for the page, a ~400px WebP for hover).
- Blog images are up to ~1.2 MB JPGs. Add `layouts/_default/_markup/render-image.html` that resizes page
  resources and emits `srcset` (e.g. 680w/1360w WebP, original as fallback), `width`/`height`, `loading="lazy"`.
- Paper thumbnails (200–670 KB PNGs) are no longer shown on list pages; keep the files for detail pages
  but render them through the same resize path, or drop them from detail pages too — ask Chris.
- KaTeX loads from jsDelivr on every page because `params.math: true` is global. Load it only on pages
  with `math: true` in front matter, and self-host it (no third-party CDNs, per the checks below).

Control
- `layouts/_default/_markup/render-link.html` opens every external link in a new tab (and without
  `rel="noopener"`). Remove `target="_blank"`: it breaks `h` (back) and is the visitor's choice to make;
  `F` in hint mode opens in a new tab for those who want it.
- Add a `pull_request` workflow that runs the same `hugo --minify` build (no deploy) so a broken
  template is caught before it reaches `main`. Leave the deploy workflow as is.
- `config.yml` `baseURL` is `https://aceticia.github.io` while `CNAME` is `chris.earth`. CI overrides it,
  but set it to `https://chris.earth/` so local builds, RSS and sitemap agree.

Authoring
- Replace `archetypes/` (template leftovers: `course.md`, a lorem-ipsum `paper.md`, `search.md`) with
  `paper.md` and `post.md` archetypes matching the new front matter, so `hugo new papers/<slug>/index.md`
  produces a correct stub.
- `static/cv.pdf` is a hand-copied build of `cv_variations/resume/cv.tex`. Add a small script (or a CI
  step with latexmk) that builds both variants and copies the resume to `static/cv.pdf`, so the
  published CV can't go stale. Ask Chris whether the all-publications variant should be linked too.
- Root `main.py` ("Hello from website!") and `pyproject.toml`/`uv.lock` (torch, torch-geometric, sklearn…)
  look like leftovers from another project. **Ask Chris before deleting.** If the dither script needs
  Python, replace them with a minimal `tools/` setup depending only on Pillow.
- Replace `README.md` (still the hugo-website template's) with a short one: how to run locally, add a
  paper, add a post, rebuild the CV.
- Footer: drop the "hugo, papermod & hugo-website" credit line with the theme.

## Acceptance checks

- JS off: every page readable and navigable, no layout breakage.
- 375px wide: no horizontal scroll except inside the papers table wrapper; photo stacks; sidenotes inline.
- Keys never fire inside inputs or with modifiers; `:set nokeys` disables all single-key bindings and persists.
- Vimium installed: site still works (Vimium will win on f/j/k; that's acceptable).
- Lighthouse accessibility ≥ 95; all scheme colour pairs ≥ 4.5:1.
- No network requests to third-party font CDNs.
