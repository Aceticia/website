# chris.earth

Personal site: papers, blog, CV. Plain [Hugo](https://gohugo.io/) with no theme: a handful of templates in
`layouts/`, one stylesheet (`assets/css/site.css`) and one script (`assets/js/keys.js`, an optional vim-style
keyboard layer; press `?` on the site). Pushing to `main` deploys to GitHub Pages via `.github/workflows/hugo.yml`;
pull requests get a build-only check.

## Run locally

```sh
hugo server          # http://localhost:1313, live reload
hugo --minify        # production build into public/
```

## Add a paper

```sh
hugo new content papers/<slug>/index.md
```

Fill in the front matter (the archetype documents each field). Put the thumbnail (`thumbnail.png`) and any local
PDF next to `index.md`. `author` is the full list in order; your name (any spelling listed in `params.ownerNames`
in `config.yml`) is bolded, and the ● first-author mark is derived from `author[0]`.
`links` takes any of `paper pdf code data weights website blog`; a relative value points at a file in the bundle.

## Add a blog post

```sh
hugo new content blogs/<slug>/index.md
```

Images go next to `index.md`: `![alt text](image.jpg "short caption")`. The title becomes the `fig N · …`
caption. Margin notes: `{{< sidenote >}}text{{< /sidenote >}}`. Set `math: true` to load KaTeX
(self-hosted in `static/katex/`).

## Rebuild the CV

```sh
tools/build-cv.sh    # cv_variations/resume/cv.tex -> static/cv.pdf (needs latexmk + pdflatex)
```

## Regenerate the dithered photo

```sh
uv run tools/dither.py   # assets/picture.png -> assets/picture-dither.png; tune GAMMA at the top
```

## Colour schemes

Each scheme is a block of CSS custom properties at the top of `assets/css/site.css`; `data-schemes` on the status line in
`layouts/_default/baseof.html` names them (the first is the default) and `keys.js` reads it from there. To add one, add
both, and list it in `DARK` in `keys.js` if it is dark. Keep every text/background pair at 4.5:1 contrast or better.
