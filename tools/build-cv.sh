#!/bin/sh
# Rebuild the published CV (static/cv.pdf) from cv_variations/resume/cv.tex. Needs a TeX install (latexmk + pdflatex).
set -eu
cd "$(dirname "$0")/../cv_variations/resume"
latexmk -pdf -interaction=nonstopmode -halt-on-error cv.tex >/dev/null
cp cv.pdf ../../static/cv.pdf
echo "static/cv.pdf rebuilt from cv_variations/resume/cv.tex"
