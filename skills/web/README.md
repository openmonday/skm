# Web workflows

Install `skm add @web` or select individual skills. Skills are independent; pick the task you need rather than running them in sequence.

| Request | Use | Result |
| --- | --- | --- |
| Fill a form or capture a page | `/agent-browser` | Observed state or screenshot |
| Inspect one request, CSS rule or slow interaction | `/chrome-devtools` | Focused runtime evidence |
| Find why saving fails and fix it | `/browser-debug` | Reproduction, cause and replay of the fix |
| Check a change before shipping | `/browser-check` | Passed, failed and unverified checks, without source edits |

## Setup

Install the CLIs with `npm install -g agent-browser chrome-devtools-mcp`. In `~/.agent-browser/config.json`, set `executablePath` to the system Chrome binary, `profile` to a dedicated absolute development data directory and `headed` to `true` for a visible window. Keep personal browsing separate.

Start the page with `agent-browser open URL`. For deep inspection, attach DevTools to that running browser, select the matching page before reproducing and reattach after browser restarts. Never launch two processes against the same profile.

## Example

After changing a settings form, run `/browser-check` on the save flow. If saving fails, use `/browser-debug` with the reported steps and specify whether to diagnose or repair. After a repair, recheck the affected flows. Use the two inspection commands independently when you only need evidence.
