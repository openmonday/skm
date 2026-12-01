---
name: draw-map
description: Bring the project map in line with committed code, covering every file, fixing module folder format, updating `since` and neighbor links, and logging breaches of rules.
disable-model-invocation: true
---

# Map the project

Bring the module folders under `.ir/mods/` in line with the committed code. **Edit ONLY files under `.ir/mods/`.**

Run the checks in `scripts/` from the project root. Each prints ✔ when it passes, or lists what is wrong and how to fix it.

## 1. Fix the format

Run `mods_fmt.py` and fix every module folder it lists, following [the map files](references/mod-files.md). The other checks skip invalid module folders.

**Done:** `mods_fmt.py` prints ✔.

## 2. Cover every file

Run `mods_cover.py`. Add each uncovered file to the `files` of the module whose responsibility fits it, or create a module folder from [the map files](references/mod-files.md) (only leaf folders with lowercase hyphenated names and no subfolders hold `interface.md` and `rules.md`). Derive new entries and rules from the code and mark them `(inferred)`.

**Done:** `mods_cover.py` prints ✔.

## 3. Update expired module folders

Run `mods_stale.py` (exit `1` means expired or invalid folders exist; ignore `Uncommitted covered files` until those files are committed). For each expired module folder, read the changes its `review` line shows and update `interface.md` to match the code. When a change contradicts a rule in `rules.md`, **ask the user** which is wrong: keep the rule and add a Breaches line, or rewrite the rule. Then set `since` to the expected hash.

**Done:** `mods_stale.py` prints ✔.

## 4. Recheck

Rerun all three checks and repeat the matching step until each prints ✔.

## Report

List the module folders created, inferred rules for the user to review, and Breaches lines added or removed.
