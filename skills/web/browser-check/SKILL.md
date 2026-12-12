---
name: browser-check
description: Verify a frontend change in a real browser when asked to check a page, review responsive layout or run acceptance checks. Report findings without editing source.
---

# Check a frontend change

## 1. Set the scope

Use the requested page and acceptance criteria. If no page is named, map the current diff to affected routes and interactions. Ask if the target or expected behavior is unclear. Reuse the running app or start it with the documented development command. If unavailable, report the blocker and stop.

**Done:** each check has a route, action and observable expected result.

## 2. Exercise the changed paths

Use a dedicated test profile and test data. Check `agent-browser tab` and reuse the intended tab. Record `agent-browser console` and `agent-browser errors` before `agent-browser open URL`. Use `agent-browser snapshot -i` and current refs to exercise the affected controls. Refresh refs after changes. Skip destructive or externally visible actions without approval.

Compare visible results with expectations, including loading, empty, error and persistence states when affected. Inspect new console errors and `agent-browser network requests` for failed resources or unexpected responses. If evidence is missing, mark that check unverified rather than inferring success.

**Done:** record the result of each interaction and distinguish new failures from baseline noise.

## 3. Inspect the rendering

For visual changes, use requested viewports or project breakpoints. For responsive changes without specified sizes, compare desktop (1440 × 900) and mobile (390 × 844). Record the original dimensions before `agent-browser set viewport WIDTH HEIGHT` and restore them afterward.

Run `agent-browser screenshot PATH` to a unique temporary file per view. Inspect each image for clipping, overlap, alignment, missing assets and unintended horizontal scrolling. If a screenshot cannot be viewed, mark the visual check unverified.

**Done:** every affected view has an observation or an explicit gap.

## 4. Report results

Group results under Passed, Failed and Unverified. For each failure give route, viewport, reproduction steps, expected versus actual behavior and relevant redacted evidence. State why any check was skipped. Leave the shared browser open.

**Done:** report what was checked without changing source. Treat any requested repair as a separate task.
