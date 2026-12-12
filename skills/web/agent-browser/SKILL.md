---
name: agent-browser
description: Operate a web page with the agent-browser CLI to navigate, fill forms, click controls, inspect state and capture screenshots.
---

# Browser interaction

Use the installed `agent-browser` CLI and a dedicated development browser. Prefer the managed wrapper in `~/.local/bin` when available. If no CLI is installed, ask before installing tools or downloading browsers. Never attach to a personal profile.

1. Check `agent-browser tab` and reuse the intended tab. Open a separate tab for unrelated work. Navigate with `agent-browser open URL`.
2. Run `agent-browser snapshot -i` to identify controls. Use the returned refs, for example `agent-browser fill @e1 "Sample"` and `agent-browser click @e2`.
3. Wait for the expected state, then refresh the snapshot after navigation or DOM changes. Do not reuse stale refs. Use `agent-browser --help` for version-specific commands.
4. Verify the visible result. For layout work, save a screenshot to a unique temporary path with `agent-browser screenshot PATH` and inspect it. Report what was verified and leave shared sessions open.
