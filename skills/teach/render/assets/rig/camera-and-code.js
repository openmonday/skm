/* Seekable virtual camera (HFCamera) and deterministic token-morph code plate (HFCode). */
(function (global) {
  "use strict";

  function resolveElements(target) {
    if (!target) return [];
    if (Array.isArray(target)) {
      const out = [];
      for (const item of target) out.push(...resolveElements(item));
      return out;
    }
    if (typeof target === "string") {
      return typeof document !== "undefined" ? Array.from(document.querySelectorAll(target)) : [];
    }
    return [target];
  }

  function smoothstep(t) {
    const x = t < 0 ? 0 : t > 1 ? 1 : t;
    return x * x * (3 - 2 * x);
  }

  /* ========================================================================
   * HFCamera: single-camera dwell-and-sweep stage director.
   *
   * Drives one plain state object { x, y, zoom } over #camera-stage so every
   * seek forward or backward produces the exact camera pose.
   * ====================================================================== */
  function createCamera(stageSelector, opts) {
    const o = opts || {};
    const stageEl = typeof stageSelector === "string"
      ? document.querySelector(stageSelector)
      : (stageSelector || document.getElementById("camera-stage"));
    if (!stageEl) {
      throw new Error("[HFCamera] Missing stage element: " + (stageSelector || "#camera-stage"));
    }

    const rootEl = document.getElementById("root");
    const width = Number(o.width || (rootEl && rootEl.dataset && rootEl.dataset.width) || 1920);
    const height = Number(o.height || (rootEl && rootEl.dataset && rootEl.dataset.height) || 1080);
    const isPortrait = height > width;
    const hasChapterBar = Boolean(
      global.__CHAPTERS__ &&
      Array.isArray(global.__CHAPTERS__.chapters) &&
      global.__CHAPTERS__.chapters.length >= 2 &&
      global.__CHAPTERS__.showBar !== false
    );

    // Safe visual viewport (clear of top chapter rail and bottom caption rail)
    const safeTop = o.safeTop != null ? o.safeTop : (isPortrait ? 180 : (hasChapterBar ? 82 : 56));
    const safeBottom = o.safeBottom != null ? o.safeBottom : (isPortrait ? 440 : 170);
    const safeSide = o.safeSide != null ? o.safeSide : (isPortrait ? 72 : 96);
    const safeW = Math.max(200, width - safeSide * 2);
    const safeH = Math.max(200, height - safeTop - safeBottom);
    const viewCenterX = o.viewCenterX != null ? o.viewCenterX : width / 2;
    const viewCenterY = o.viewCenterY != null ? o.viewCenterY : safeTop + safeH / 2;

    const home = { x: width / 2, y: height / 2, zoom: 1 };
    const state = { x: home.x, y: home.y, zoom: home.zoom };

    function apply() {
      const tx = viewCenterX - state.x * state.zoom;
      const ty = viewCenterY - state.y * state.zoom;
      if (global.gsap && global.gsap.set) {
        global.gsap.set(stageEl, {
          transformOrigin: "0px 0px",
          x: tx,
          y: ty,
          scale: state.zoom,
        });
      } else {
        stageEl.style.transformOrigin = "0px 0px";
        stageEl.style.transform = `translate(${tx}px, ${ty}px) scale(${state.zoom})`;
      }
    }

    // Measure element bounds in unscaled stage coordinates, even if camera is currently moved.
    function measureBox(target) {
      const els = resolveElements(target);
      if (!els.length) return null;
      const stageRect = stageEl.getBoundingClientRect();
      const invZoom = state.zoom > 1e-4 ? 1 / state.zoom : 1;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        const x0 = (r.left - stageRect.left) * invZoom;
        const y0 = (r.top - stageRect.top) * invZoom;
        const x1 = (r.right - stageRect.left) * invZoom;
        const y1 = (r.bottom - stageRect.top) * invZoom;
        if (x0 < minX) minX = x0;
        if (y0 < minY) minY = y0;
        if (x1 > maxX) maxX = x1;
        if (y1 > maxY) maxY = y1;
      }

      if (!Number.isFinite(minX)) return null;
      return {
        x: minX,
        y: minY,
        width: Math.max(1, maxX - minX),
        height: Math.max(1, maxY - minY),
        cx: (minX + maxX) / 2,
        cy: (minY + maxY) / 2,
      };
    }

    function computePose(target, poseOpts) {
      const po = poseOpts || {};
      const box = typeof target === "object" && target && !target.nodeType && !Array.isArray(target) && typeof target.x === "number"
        ? { cx: target.x, cy: target.y, width: target.width || 400, height: target.height || 300 }
        : measureBox(target);
      if (!box) return { x: home.x, y: home.y, zoom: po.zoom || 1 };

      let zoom = po.zoom;
      if (zoom == null) {
        const pad = po.padding == null ? 130 : po.padding;
        const zx = Math.max(100, safeW - pad * 2) / Math.max(1, box.width);
        const zy = Math.max(100, safeH - pad * 2) / Math.max(1, box.height);
        const minZ = po.minZoom == null ? 0.72 : po.minZoom;
        const maxZ = po.maxZoom == null ? 2.15 : po.maxZoom;
        zoom = Math.max(minZ, Math.min(maxZ, Math.min(zx, zy)));
      }
      return {
        x: box.cx + (po.offsetX || 0),
        y: box.cy + (po.offsetY || 0),
        zoom: Number(zoom.toFixed(4)),
      };
    }

    // Apply neutral home pose synchronously on Frame 0 unless overridden by setInitial.
    state.x = viewCenterX;
    state.y = viewCenterY;
    home.x = viewCenterX;
    home.y = viewCenterY;
    apply();

    return {
      state: state,
      measureBox: measureBox,
      setInitial: function (target, initOpts) {
        const pose = computePose(target, initOpts);
        state.x = pose.x;
        state.y = pose.y;
        state.zoom = pose.zoom;
        apply();
        return pose;
      },
      focus: function (tl, target, at, moveOpts) {
        const mo = moveOpts || {};
        const dur = mo.duration == null ? 0.78 : mo.duration;
        const ease = mo.ease || "power3.inOut";
        const pose = computePose(target, mo);
        tl.to(state, { x: pose.x, y: pose.y, zoom: pose.zoom, duration: dur, ease: ease, onUpdate: apply }, at);
        if (mo.context && global.HFMotion && global.HFMotion.focusOn) {
          global.HFMotion.focusOn(tl, mo.active || target, mo.context, at, {
            dim: mo.dim == null ? 0.28 : mo.dim,
            duration: Math.min(0.4, dur * 0.65),
          });
        }
        return at + dur;
      },
      fit: function (tl, targets, at, moveOpts) {
        return this.focus(tl, targets, at, Object.assign({ maxZoom: 1.35 }, moveOpts));
      },
      panTo: function (tl, x, y, zoom, at, moveOpts) {
        const mo = moveOpts || {};
        const dur = mo.duration == null ? 0.75 : mo.duration;
        const ease = mo.ease || "power3.inOut";
        const targetZoom = zoom == null ? state.zoom : zoom;
        tl.to(state, { x: x, y: y, zoom: targetZoom, duration: dur, ease: ease, onUpdate: apply }, at);
        return at + dur;
      },
      reset: function (tl, at, moveOpts) {
        const mo = moveOpts || {};
        const dur = mo.duration == null ? 0.78 : mo.duration;
        const ease = mo.ease || "power3.inOut";
        tl.to(state, { x: home.x, y: home.y, zoom: 1, duration: dur, ease: ease, onUpdate: apply }, at);
        if (mo.releaseContext && global.HFMotion && global.HFMotion.releaseFocus) {
          global.HFMotion.releaseFocus(tl, mo.releaseContext, at, { duration: Math.min(0.38, dur * 0.6) });
        }
        return at + dur;
      },
    };
  }

  /* ========================================================================
   * HFCode: deterministic seekable Code Morph (Magic Move) + Line Spotlight.
   *
   * Tokenizes code snapshots once at init, computes LCS token pairings across
   * consecutive states, and interpolates positions purely from state.index.
   * ====================================================================== */
  const KEYWORDS = new Set([
    "async", "await", "break", "case", "catch", "class", "const", "continue", "def", "default",
    "defer", "delete", "do", "elif", "else", "enum", "export", "extends", "false", "finally",
    "fn", "for", "from", "func", "function", "go", "if", "impl", "import", "in", "interface",
    "is", "lambda", "let", "loop", "match", "mut", "new", "nil", "none", "None", "not", "null",
    "or", "and", "package", "pass", "private", "pub", "public", "raise", "range", "return",
    "select", "self", "static", "struct", "super", "switch", "this", "throw", "trait", "true",
    "True", "False", "try", "type", "typeof", "undefined", "unsafe", "use", "var", "void",
    "while", "with", "yield", "SELECT", "FROM", "WHERE", "JOIN", "INSERT", "UPDATE", "DELETE",
    "CREATE", "TABLE", "INDEX", "BEGIN", "COMMIT", "ROLLBACK", "GROUP", "ORDER", "BY", "LIMIT",
    "int", "char", "float", "double", "bool", "long", "unsigned", "signed", "size_t", "uint32_t",
    "uint64_t", "include", "define", "sizeof", "typedef", "auto", "extern",
  ]);

  function tokenizeLine(line) {
    const tokens = [];
    const re = /(\/\/.*$|#.*$|--\s.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b|[ \t]+|[^\sA-Za-z0-9_]+)/g;
    let m;
    while ((m = re.exec(line)) !== null) {
      const text = m[0];
      if (/^[ \t]+$/.test(text)) continue; // whitespace sets column offset only
      let cls = "tok-plain";
      if (/^(?:\/\/|#|--\s)/.test(text)) cls = "tok-comment";
      else if (/^["'`]/.test(text)) cls = "tok-str";
      else if (/^(?:0x[0-9a-fA-F]+|\d)/.test(text)) cls = "tok-num";
      else if (KEYWORDS.has(text)) cls = "tok-key";
      else if (/^[A-Za-z_]/.test(text)) cls = "tok-id";
      else cls = "tok-punct";
      tokens.push({ text: text, cls: cls, col: m.index });
    }
    return tokens;
  }

  function tokenizeCode(codeStr) {
    const lines = String(codeStr || "").replace(/\r\n/g, "\n").split("\n");
    const out = [];
    for (let ln = 0; ln < lines.length; ln++) {
      const row = tokenizeLine(lines[ln]);
      for (const tok of row) {
        out.push({ text: tok.text, cls: tok.cls, line: ln, col: tok.col });
      }
    }
    return { lineCount: lines.length, tokens: out };
  }

  // Compute LCS match indices between token arrays A and B by exact (text, cls)
  function pairTokens(aTokens, bTokens) {
    const n = aTokens.length;
    const m = bTokens.length;
    const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        if (aTokens[i].text === bTokens[j].text && aTokens[i].cls === bTokens[j].cls) {
          dp[i][j] = dp[i + 1][j + 1] + 1;
        } else {
          dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
        }
      }
    }
    const pairs = new Map(); // indexInA -> indexInB
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (aTokens[i].text === bTokens[j].text && aTokens[i].cls === bTokens[j].cls) {
        pairs.set(i, j);
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        i++;
      } else {
        j++;
      }
    }
    return pairs;
  }

  function measureCharWidth(fontSize, fontFamily) {
    if (typeof document === "undefined" || !document.body) return fontSize * 0.6;
    const probe = document.createElement("span");
    probe.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font-family:${fontFamily};font-size:${fontSize}px;font-weight:500;letter-spacing:0;`;
    probe.textContent = "MMMMMMMMMM";
    document.body.appendChild(probe);
    const w = probe.getBoundingClientRect().width / 10;
    probe.remove();
    return w > 0 ? w : fontSize * 0.6;
  }

  function injectCodeStyles() {
    if (typeof document === "undefined" || document.getElementById("hf-code-styles")) return;
    const st = document.createElement("style");
    st.id = "hf-code-styles";
    st.textContent = [
      ".hf-code-plate { position: relative; background: var(--color-surface, #fff); border: 1.5px solid var(--color-rim, #1C1917); border-radius: 4px; box-shadow: var(--shadow-plate, none); overflow: hidden; font-family: var(--font-mono, 'JetBrains Mono', monospace); font-variant-ligatures: none; }",
      ".hf-code-header { display: flex; align-items: center; justify-content: space-between; padding: 10px 22px; border-bottom: 1px solid var(--color-hairline, #DDD6C9); background: var(--color-surface-2, #F1EDE3); font-size: 20px; font-weight: 600; color: var(--color-muted, #66615A); letter-spacing: 0.02em; }",
      ".hf-code-body { position: relative; }",
      ".hf-code-spotlight { position: absolute; left: 0; right: 0; background: color-mix(in srgb, var(--color-accent, #C9522B) 11%, transparent); border-left: 5px solid var(--color-accent, #C9522B); pointer-events: none; z-index: 1; }",
      ".hf-code-gutter { position: absolute; left: 0; top: 0; text-align: right; color: var(--color-code-dim, #8A8277); user-select: none; z-index: 2; }",
      ".hf-code-ln { position: absolute; left: 0; right: 16px; }",
      ".hf-code-tokens { position: absolute; inset: 0; z-index: 3; }",
      ".hf-tok { position: absolute; left: 0; top: 0; white-space: pre; will-change: transform, opacity; font-weight: 500; }",
      ".hf-tok.tok-key { color: var(--color-code-key, #22557A); font-weight: 600; }",
      ".hf-tok.tok-str { color: var(--color-code-str, #2F6F56); }",
      ".hf-tok.tok-num { color: var(--color-accent, #C9522B); font-weight: 600; }",
      ".hf-tok.tok-comment { color: var(--color-code-dim, #8A8277); font-style: italic; }",
      ".hf-tok.tok-id { color: var(--color-ink, #1C1917); }",
      ".hf-tok.tok-punct, .hf-tok.tok-plain { color: var(--color-muted, #66615A); }",
    ].join("\n");
    document.head.appendChild(st);
  }

  function createCode(containerSelector, opts) {
    injectCodeStyles();
    const o = opts || {};
    const host = typeof containerSelector === "string"
      ? document.querySelector(containerSelector)
      : containerSelector;
    if (!host) throw new Error("[HFCode] Missing container: " + containerSelector);

    const rawStates = Array.isArray(o.states) && o.states.length ? o.states : [String(o.code || "")];
    const fontSize = o.fontSize || 34;
    const lineHeight = o.lineHeight || Math.round(fontSize * 1.56);
    const padX = o.paddingX == null ? 36 : o.paddingX;
    const padY = o.paddingY == null ? 26 : o.paddingY;
    const showLineNumbers = o.lineNumbers !== false;
    const gutterWidth = showLineNumbers ? Math.round(fontSize * 2.15) : padX;
    const fontFamily = "var(--font-mono, 'JetBrains Mono', monospace)";
    const charW = o.charWidth || measureCharWidth(fontSize, "'JetBrains Mono', monospace");

    const parsed = rawStates.map(tokenizeCode);
    const maxLines = Math.max(...parsed.map((s) => s.lineCount), 1);
    const bodyHeight = padY * 2 + maxLines * lineHeight;

    // Assign stable keys across all states via consecutive LCS chaining
    let nextKey = 1;
    const keyedStates = [];
    for (let si = 0; si < parsed.length; si++) {
      const cur = parsed[si].tokens.map((t) => ({
        text: t.text,
        cls: t.cls,
        line: t.line,
        x: gutterWidth + t.col * charW,
        y: padY + t.line * lineHeight,
        key: 0,
      }));
      if (si === 0) {
        for (const tok of cur) tok.key = nextKey++;
      } else {
        const prev = keyedStates[si - 1];
        const pairs = pairTokens(prev, cur);
        const usedB = new Set();
        for (const [ai, bi] of pairs.entries()) {
          cur[bi].key = prev[ai].key;
          usedB.add(bi);
        }
        for (let bi = 0; bi < cur.length; bi++) {
          if (!usedB.has(bi)) cur[bi].key = nextKey++;
        }
      }
      keyedStates.push(cur);
    }

    // Build lookup by key -> metadata + per-state positions
    const allKeys = new Map();
    for (let si = 0; si < keyedStates.length; si++) {
      for (const tok of keyedStates[si]) {
        if (!allKeys.has(tok.key)) {
          allKeys.set(tok.key, { key: tok.key, text: tok.text, cls: tok.cls, poses: new Array(keyedStates.length).fill(null) });
        }
        allKeys.get(tok.key).poses[si] = { x: tok.x, y: tok.y, line: tok.line };
      }
    }

    // Mount DOM once
    host.innerHTML = "";
    const plate = document.createElement("div");
    plate.className = "hf-code-plate";
    if (o.filename) {
      const header = document.createElement("div");
      header.className = "hf-code-header";
      header.innerHTML = `<span>${o.filename}</span><span>${o.badge || ""}</span>`;
      plate.appendChild(header);
    }

    const body = document.createElement("div");
    body.className = "hf-code-body";
    body.style.height = `${bodyHeight}px`;
    body.style.fontSize = `${fontSize}px`;
    body.style.lineHeight = `${lineHeight}px`;

    const spotlight = document.createElement("div");
    spotlight.className = "hf-code-spotlight";
    spotlight.style.opacity = "0";
    body.appendChild(spotlight);

    const gutter = document.createElement("div");
    gutter.className = "hf-code-gutter";
    gutter.style.width = `${gutterWidth - 10}px`;
    gutter.style.fontSize = `${Math.round(fontSize * 0.72)}px`;
    const lnNodes = [];
    if (showLineNumbers) {
      for (let ln = 0; ln < maxLines; ln++) {
        const el = document.createElement("div");
        el.className = "hf-code-ln";
        el.style.top = `${padY + ln * lineHeight}px`;
        el.textContent = String(ln + 1);
        gutter.appendChild(el);
        lnNodes.push(el);
      }
    }
    body.appendChild(gutter);

    const tokLayer = document.createElement("div");
    tokLayer.className = "hf-code-tokens";
    const entries = [];
    for (const info of allKeys.values()) {
      const span = document.createElement("span");
      span.className = `hf-tok ${info.cls}`;
      span.textContent = info.text;
      tokLayer.appendChild(span);
      entries.push({ el: span, poses: info.poses });
    }
    body.appendChild(tokLayer);
    plate.appendChild(body);
    host.appendChild(plate);

    // Pure seekable state
    const state = {
      index: 0,
      focusStart: 0, // 1-indexed line, 0 means no spotlight
      focusEnd: 0,
      focusStrength: 0,
      dim: 0.32,
    };

    function lineDimFactor(lineZeroBased) {
      if (state.focusStrength <= 0.001 || state.focusStart <= 0) return 1;
      const ln1 = lineZeroBased + 1;
      const inside = ln1 >= Math.round(state.focusStart) && ln1 <= Math.round(state.focusEnd);
      return inside ? 1 : 1 - (1 - state.dim) * state.focusStrength;
    }

    function draw() {
      const maxIdx = keyedStates.length - 1;
      const clamped = Math.max(0, Math.min(maxIdx, state.index));
      const i0 = Math.floor(clamped);
      const i1 = Math.min(maxIdx, i0 + 1);
      const frac = clamped - i0;

      // Update line numbers visibility
      const visLines = Math.round(
        parsed[i0].lineCount + (parsed[i1].lineCount - parsed[i0].lineCount) * frac
      );
      for (let ln = 0; ln < lnNodes.length; ln++) {
        const show = ln < visLines ? 1 : 0;
        lnNodes[ln].style.opacity = String(show * lineDimFactor(ln));
      }

      // Update sliding spotlight bar
      if (state.focusStrength > 0.001 && state.focusStart > 0) {
        const top = padY + (state.focusStart - 1) * lineHeight;
        const span = Math.max(1, state.focusEnd - state.focusStart + 1) * lineHeight;
        spotlight.style.top = `${top}px`;
        spotlight.style.height = `${span}px`;
        spotlight.style.opacity = String(state.focusStrength);
      } else {
        spotlight.style.opacity = "0";
      }

      // Update every token deterministically
      for (let k = 0; k < entries.length; k++) {
        const ent = entries[k];
        const p0 = ent.poses[i0];
        const p1 = ent.poses[i1];
        if (!p0 && !p1) {
          ent.el.style.opacity = "0";
          continue;
        }
        if (p0 && p1) {
          const mv = smoothstep((frac - 0.12) / 0.78);
          const x = p0.x + (p1.x - p0.x) * mv;
          const y = p0.y + (p1.y - p0.y) * mv;
          const ln = mv < 0.5 ? p0.line : p1.line;
          ent.el.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
          ent.el.style.opacity = String(lineDimFactor(ln));
        } else if (p0 && !p1) {
          const out = 1 - smoothstep(frac / 0.45);
          const dy = -8 * (1 - out);
          ent.el.style.transform = `translate(${p0.x.toFixed(2)}px, ${(p0.y + dy).toFixed(2)}px)`;
          ent.el.style.opacity = String(out * lineDimFactor(p0.line));
        } else {
          const enter = smoothstep((frac - 0.48) / 0.52);
          const dy = 10 * (1 - enter);
          ent.el.style.transform = `translate(${p1.x.toFixed(2)}px, ${(p1.y + dy).toFixed(2)}px)`;
          ent.el.style.opacity = String(enter * lineDimFactor(p1.line));
        }
      }
    }

    draw();

    let spotlightPlanned = false;

    return {
      el: plate,
      state: state,
      draw: draw,
      morphTo: function (tl, targetIndex, at, moveOpts) {
        const mo = moveOpts || {};
        const dur = mo.duration == null ? 0.68 : mo.duration;
        tl.to(state, { index: targetIndex, duration: dur, ease: mo.ease || "power2.inOut", onUpdate: draw }, at);
        return at + dur;
      },
      focusLines: function (tl, lines, at, focusOpts) {
        const fo = focusOpts || {};
        const arr = Array.isArray(lines) ? lines : [lines];
        const s = Math.min(...arr);
        const e = Math.max(...arr);
        const dur = fo.duration == null ? 0.34 : fo.duration;
        const dim = fo.dim == null ? 0.3 : fo.dim;
        if (!spotlightPlanned) {
          tl.set(state, { focusStart: s, focusEnd: e, dim: dim, onUpdate: draw }, at);
          tl.to(state, { focusStrength: 1, duration: dur, ease: "power2.out", onUpdate: draw }, at);
          spotlightPlanned = true;
        } else {
          tl.to(state, { focusStart: s, focusEnd: e, focusStrength: 1, dim: dim, duration: dur, ease: "power3.inOut", onUpdate: draw }, at);
        }
        return at + dur;
      },
      releaseFocus: function (tl, at, focusOpts) {
        const fo = focusOpts || {};
        const dur = fo.duration == null ? 0.3 : fo.duration;
        tl.to(state, { focusStrength: 0, duration: dur, ease: "power2.out", onUpdate: draw }, at);
        spotlightPlanned = false;
        return at + dur;
      },
    };
  }

  global.HFCamera = { create: createCamera };
  global.HFCode = { create: createCode, tokenizeCode: tokenizeCode, pairTokens: pairTokens };
})(typeof window !== "undefined" ? window : globalThis);
