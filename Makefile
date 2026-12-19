# `make fonts` rebuilds the build-only fonts in src/share-build/fonts/ (see the README there).
# Needs python3, curl and node (the one in .nvmrc). Work files go to .cache/fonts/ (gitignored).

CACHE   := .cache/fonts
VENV    := $(CACHE)/venv
FONTTOOLS := fonttools==4.69.1
# Unpinned: Google Fonts serves whatever is current. Keep the cached copy to cut the same glyphs again.
URL     := https://github.com/google/fonts/raw/main/ofl/notosanssc
OUT     := src/share-build/fonts
WEIGHTS := 400 600 700 800
TTFS    := $(foreach w,$(WEIGHTS),$(OUT)/NotoSansSC-$(w).ttf)

# fontTools stamps the fonts' modified time from this, so the same inputs give the same bytes
# (2025-01-01 UTC).
export SOURCE_DATE_EPOCH := 1735689600

.PHONY: fonts fonts-clean
.SECONDARY:

fonts: $(TTFS) $(OUT)/OFL.txt
	npx vitest run src/share-build/fonts.test.ts

fonts-clean:
	rm -rf $(CACHE)

$(VENV)/.ready:
	@command -v python3 >/dev/null || { echo "make fonts: python3 is required but not installed" >&2; exit 1; }
	python3 -m venv $(VENV)
	$(VENV)/bin/pip install --quiet $(FONTTOOLS)
	touch $@

$(CACHE)/NotoSansSC.ttf:
	@command -v curl >/dev/null || { echo "make fonts: curl is required but not installed" >&2; exit 1; }
	mkdir -p $(CACHE)
	curl -fsSL -o $@.part '$(URL)/NotoSansSC%5Bwght%5D.ttf' && mv $@.part $@

$(CACHE)/OFL.txt:
	@command -v curl >/dev/null || { echo "make fonts: curl is required but not installed" >&2; exit 1; }
	mkdir -p $(CACHE)
	curl -fsSL -o $@.part '$(URL)/OFL.txt' && mv $@.part $@

$(CACHE)/chars.txt: src/share-build/fontChars.ts src/share-build/printFontChars.ts src/ui/labels.ts src/ui/fortunes.ts
	@mkdir -p $(CACHE)
	node src/share-build/printFontChars.ts > $@

# A static instance of the variable font at one weight.
$(CACHE)/inst-%.ttf: $(CACHE)/NotoSansSC.ttf $(VENV)/.ready
	$(VENV)/bin/fonttools varLib.instancer $< wght=$* -o $@ -q

# Only the characters in chars.txt, no hinting, only kerning kept.
$(OUT)/NotoSansSC-%.ttf: $(CACHE)/inst-%.ttf $(CACHE)/chars.txt
	$(VENV)/bin/pyftsubset $< --text-file=$(CACHE)/chars.txt --layout-features='kern' \
	  --no-hinting --name-IDs='*' --output-file=$@

$(OUT)/OFL.txt: $(CACHE)/OFL.txt
	cp $< $@
