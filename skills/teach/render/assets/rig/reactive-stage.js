/* Reactive parametric stage primitives for HyperFrames:
 * - HFSignal: deterministic seekable ValueTracker + auto-tracked reactive effects
 * - HFStage: semantic safe-area layout slots (avoid manual pixel math)
 * - HFPlane: crisp 2D SVG mathematical coordinate plane (curves, secants/tangents, points)
 */
(function () {
  if (window.HFSignal && window.HFStage && window.HFPlane) return;
  const SVG_NS = "http://www.w3.org/2000/svg";

  /* ── 1. HFSignal: deterministic reactive values & auto-tracked effects ── */
  let activeObserver = null;
  const allEffects = new Set();

  function runTracked(obs, fn) {
    for (const src of obs.sources) src.subs.delete(obs);
    obs.sources.clear();
    const prev = activeObserver;
    activeObserver = obs;
    try {
      return fn();
    } finally {
      activeObserver = prev;
    }
  }

  function createValue(initial) {
    const subs = new Set();
    const proxy = { v: initial };
    const notify = () => {
      for (const obs of [...subs]) obs.invalidate();
    };
    const sig = {
      get() {
        if (activeObserver) {
          activeObserver.sources.add(sig);
          subs.add(activeObserver);
        }
        return proxy.v;
      },
      peek() {
        return proxy.v;
      },
      set(val) {
        if (!Object.is(proxy.v, val)) {
          proxy.v = val;
          notify();
        }
        return val;
      },
      to(tl, target, at, opts = {}) {
        const { duration = 0.9, ease = "power2.inOut" } = opts;
        tl.to(
          proxy,
          {
            v: target,
            duration,
            ease,
            onUpdate: notify,
            onComplete: notify,
            onReverseComplete: notify,
          },
          at
        );
        return sig;
      },
      subs,
    };
    return sig;
  }

  function computed(fn) {
    const subs = new Set();
    const sources = new Set();
    let dirty = true;
    let cached;
    const node = {
      sources,
      subs,
      invalidate() {
        if (dirty) return;
        dirty = true;
        for (const obs of [...subs]) obs.invalidate();
      },
      get() {
        if (dirty) {
          cached = runTracked(node, fn);
          dirty = false;
        }
        if (activeObserver) {
          activeObserver.sources.add(node);
          subs.add(activeObserver);
        }
        return cached;
      },
      peek() {
        if (dirty) {
          cached = runTracked(node, fn);
          dirty = false;
        }
        return cached;
      },
    };
    return node;
  }

  function effect(fn) {
    const eff = {
      sources: new Set(),
      invalidate() {
        runTracked(eff, fn);
      },
    };
    allEffects.add(eff);
    eff.invalidate();
    return () => {
      allEffects.delete(eff);
      for (const s of eff.sources) s.subs.delete(eff);
      eff.sources.clear();
    };
  }

  function syncAll() {
    for (const eff of allEffects) eff.invalidate();
  }

  function attachTimeline(tl) {
    const origUpdate = tl.eventCallback("onUpdate");
    tl.eventCallback("onUpdate", function () {
      if (origUpdate) origUpdate.apply(this, arguments);
      syncAll();
    });
    return tl;
  }

  window.HFSignal = { value: createValue, computed, effect, syncAll, attachTimeline };

  /* ── 2. HFStage: semantic safe-area layout slots ── */
  function createSlot(parent, css) {
    const el = document.createElement("div");
    el.style.cssText = `position:absolute;box-sizing:border-box;${css}`;
    parent.appendChild(el);
    return el;
  }

  function slots(container, layout = "split") {
    const host = typeof container === "string" ? document.querySelector(container) : container;
    const safe = createSlot(
      host,
      "left:84px;top:84px;right:84px;bottom:156px;display:flex;gap:56px;align-items:center;justify-content:center;"
    );
    if (layout === "center") {
      const main = document.createElement("div");
      main.style.cssText = "position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;";
      safe.appendChild(main);
      return { safe, main };
    }
    if (layout === "wide-left") {
      const left = document.createElement("div");
      left.style.cssText = "position:relative;flex:1.45;height:100%;display:flex;align-items:center;justify-content:center;";
      const right = document.createElement("div");
      right.style.cssText = "position:relative;flex:0.85;height:100%;display:flex;flex-direction:column;justify-content:center;gap:36px;";
      safe.append(left, right);
      return { safe, left, right };
    }
    const left = document.createElement("div");
    left.style.cssText = "position:relative;flex:1;height:100%;display:flex;flex-direction:column;justify-content:center;gap:28px;";
    const right = document.createElement("div");
    right.style.cssText = "position:relative;flex:1.05;height:100%;display:flex;flex-direction:column;justify-content:center;gap:28px;";
    safe.append(left, right);
    return { safe, left, right };
  }

  window.HFStage = { slots };

  /* ── 3. HFPlane: crisp 2D SVG mathematical plane ── */
  function svgEl(parent, tag, attrs = {}, text = "") {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    if (text) el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  function createPlane(container, opts = {}) {
    const host = typeof container === "string" ? document.querySelector(container) : container;
    const {
      width = 1040,
      height = 820,
      xRange = [-3.2, 4.2],
      yRange = [-3.8, 3.8],
      step = 1,
    } = opts;

    const pad = 42;
    const plotW = width - pad * 2;
    const plotH = height - pad * 2;
    const sx = (x) => pad + ((x - xRange[0]) / (xRange[1] - xRange[0])) * plotW;
    const sy = (y) => pad + ((yRange[1] - y) / (yRange[1] - yRange[0])) * plotH;
    const pt = ([x, y]) => [sx(x), sy(y)];

    const svg = svgEl(host, "svg", {
      viewBox: `0 0 ${width} ${height}`,
      width,
      height,
      style: "overflow:visible;display:block;max-width:100%;max-height:100%;",
    });

    const gGrid = svgEl(svg, "g", { class: "hf-plane-grid" });
    const gCurves = svgEl(svg, "g", { class: "hf-plane-curves" });
    const gLines = svgEl(svg, "g", { class: "hf-plane-lines" });
    const gPoints = svgEl(svg, "g", { class: "hf-plane-points" });

    for (let x = Math.ceil(xRange[0]); x <= Math.floor(xRange[1]); x += step) {
      svgEl(gGrid, "line", {
        x1: sx(x), y1: sy(yRange[0]), x2: sx(x), y2: sy(yRange[1]),
        stroke: "var(--color-hairline)", "stroke-width": x === 0 ? 0 : 1, opacity: 0.45,
      });
    }
    for (let y = Math.ceil(yRange[0]); y <= Math.floor(yRange[1]); y += step) {
      svgEl(gGrid, "line", {
        x1: sx(xRange[0]), y1: sy(y), x2: sx(xRange[1]), y2: sy(y),
        stroke: "var(--color-hairline)", "stroke-width": y === 0 ? 0 : 1, opacity: 0.45,
      });
    }

    svgEl(gGrid, "line", {
      x1: sx(xRange[0]), y1: sy(0), x2: sx(xRange[1]), y2: sy(0),
      stroke: "var(--color-muted)", "stroke-width": 2, opacity: 0.85,
    });
    svgEl(gGrid, "line", {
      x1: sx(0), y1: sy(yRange[0]), x2: sx(0), y2: sy(yRange[1]),
      stroke: "var(--color-muted)", "stroke-width": 2, opacity: 0.85,
    });
    for (let x = Math.ceil(xRange[0]); x <= Math.floor(xRange[1]); x += step) {
      if (x === 0) continue;
      svgEl(gGrid, "line", {
        x1: sx(x), y1: sy(0) - 6, x2: sx(x), y2: sy(0) + 6,
        stroke: "var(--color-muted)", "stroke-width": 1.6, opacity: 0.8,
      });
    }
    for (let y = Math.ceil(yRange[0]); y <= Math.floor(yRange[1]); y += step) {
      if (y === 0) continue;
      svgEl(gGrid, "line", {
        x1: sx(0) - 6, y1: sy(y), x2: sx(0) + 6, y2: sy(y),
        stroke: "var(--color-muted)", "stroke-width": 1.6, opacity: 0.8,
      });
    }

    function pathFromPoints(points, { color = "var(--color-accent-2)", width: sw = 4.5 } = {}) {
      const d = points
        .map(([x, y], i) => `${i === 0 ? "M" : "L"}${sx(x).toFixed(2)},${sy(y).toFixed(2)}`)
        .join(" ");
      return svgEl(gCurves, "path", {
        d, fill: "none", stroke: color, "stroke-width": sw,
        "stroke-linecap": "round", "stroke-linejoin": "round",
        pathLength: 1, "stroke-dasharray": "1 1.1", "stroke-dashoffset": "1.05",
      });
    }

    function drawPath(path, tl, at, opts = {}) {
      const { duration = 0.9, ease = "power2.inOut" } = opts;
      const p = createValue(0);
      effect(() => {
        const v = Math.max(0, Math.min(1, p.get()));
        path.setAttribute("stroke-dashoffset", (1.05 - 1.05 * v).toFixed(4));
        path.style.opacity = v <= 0.002 ? "0" : "1";
      });
      p.to(tl, 1, at, { duration, ease });
      return p;
    }

    function reactiveLine(p1Fn, p2Fn, opts = {}) {
      const {
        color = "var(--color-ink)",
        width: sw = 3,
        extend = false,
        dashed = false,
      } = opts;
      const line = svgEl(gLines, "line", {
        stroke: color,
        "stroke-width": sw,
        "stroke-linecap": "round",
        ...(dashed ? { "stroke-dasharray": "9 8" } : {}),
        opacity: 0,
      });
      const prog = createValue(0);
      effect(() => {
        const a = p1Fn();
        const b = p2Fn();
        const v = Math.max(0, Math.min(1, prog.get()));
        if (!a || !b || v <= 0.002) {
          line.setAttribute("opacity", "0");
          return;
        }
        let [x1, y1] = a;
        let [x2, y2] = b;
        if (extend) {
          const dx = x2 - x1;
          const dy = y2 - y1;
          const len = Math.hypot(dx, dy) || 1;
          const ux = dx / len;
          const uy = dy / len;
          const span = Math.max(xRange[1] - xRange[0], yRange[1] - yRange[0]) * 0.9;
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          x1 = mx - ux * span * 0.55;
          y1 = my - uy * span * 0.55;
          x2 = mx + ux * span * 0.55;
          y2 = my + uy * span * 0.55;
          let t0 = 0;
          let t1 = 1;
          const ddx = x2 - x1;
          const ddy = y2 - y1;
          const tests = [
            [-ddx, x1 - xRange[0]], [ddx, xRange[1] - x1],
            [-ddy, y1 - yRange[0]], [ddy, yRange[1] - y1],
          ];
          for (const [p, q] of tests) {
            if (Math.abs(p) < 1e-9) {
              if (q < 0) { line.setAttribute("opacity", "0"); return; }
            } else {
              const r = q / p;
              if (p < 0) t0 = Math.max(t0, r);
              else t1 = Math.min(t1, r);
            }
          }
          if (t1 < t0) { line.setAttribute("opacity", "0"); return; }
          const nx1 = x1 + t0 * ddx;
          const ny1 = y1 + t0 * ddy;
          const nx2 = x1 + t1 * ddx;
          const ny2 = y1 + t1 * ddy;
          x1 = nx1; y1 = ny1; x2 = nx2; y2 = ny2;
        }
        const [px1, py1] = pt([x1, y1]);
        const [px2, py2] = pt([x2, y2]);
        line.setAttribute("x1", px1.toFixed(2));
        line.setAttribute("y1", py1.toFixed(2));
        line.setAttribute("x2", (px1 + (px2 - px1) * v).toFixed(2));
        line.setAttribute("y2", (py1 + (py2 - py1) * v).toFixed(2));
        line.setAttribute("opacity", dashed ? "0.85" : "0.95");
      });
      return {
        el: line,
        show(tl, at, o = {}) {
          prog.to(tl, 1, at, { duration: o.duration ?? 0.65, ease: o.ease ?? "power2.out" });
        },
        hide(tl, at, o = {}) {
          prog.to(tl, 0, at, { duration: o.duration ?? 0.35, ease: "power2.in" });
        },
      };
    }

    function reactivePoint(coordFn, opts = {}) {
      const {
        label = "",
        color = "var(--color-accent)",
        r = 9,
        dx = 16,
        dy = -16,
      } = opts;
      const g = svgEl(gPoints, "g", { opacity: 0 });
      const halo = svgEl(g, "circle", { r: r * 2.1, fill: color, opacity: 0.22 });
      const dot = svgEl(g, "circle", { r, fill: color, stroke: "var(--color-ground)", "stroke-width": 2.5 });
      const txt = svgEl(g, "text", {
        fill: color,
        "font-family": "var(--font-serif)",
        "font-style": "italic",
        "font-size": "38",
        "font-weight": "600",
      }, label);

      const vis = createValue(0);
      const lbl = createValue(label);
      const offFn = typeof dx === "function" ? dx : () => [dx, dy];

      effect(() => {
        const c = typeof coordFn === "function" ? coordFn() : coordFn;
        const v = Math.max(0, Math.min(1, vis.get()));
        if (!c || v <= 0.002) {
          g.setAttribute("opacity", "0");
          return;
        }
        const [px, py] = pt(c);
        const [ox, oy] = offFn(c);
        halo.setAttribute("cx", px.toFixed(2));
        halo.setAttribute("cy", py.toFixed(2));
        halo.setAttribute("r", (r * (1.5 + 0.7 * v)).toFixed(2));
        dot.setAttribute("cx", px.toFixed(2));
        dot.setAttribute("cy", py.toFixed(2));
        dot.setAttribute("r", (r * (0.4 + 0.6 * v)).toFixed(2));
        txt.setAttribute("x", (px + ox).toFixed(2));
        txt.setAttribute("y", (py + oy).toFixed(2));
        txt.textContent = lbl.get();
        g.setAttribute("opacity", v.toFixed(3));
      });

      return {
        el: g,
        show(tl, at, o = {}) {
          vis.to(tl, 1, at, { duration: o.duration ?? 0.35, ease: "back.out(1.6)" });
        },
        hide(tl, at, o = {}) {
          vis.to(tl, 0, at, { duration: o.duration ?? 0.3, ease: "power2.in" });
        },
        setLabel(tl, nextText, at) {
          const idx = createValue(0);
          const prev = lbl.peek();
          effect(() => {
            lbl.set(idx.get() >= 0.5 ? nextText : prev);
          });
          idx.to(tl, 1, at, { duration: 0.05, ease: "none" });
        },
      };
    }

    function formula(targetEl, htmlOrLatex, opts = {}) {
      const { size = 48, color = "var(--color-ink)" } = opts;
      const box = document.createElement("div");
      box.style.cssText = `font-size:${size}px;color:${color};font-family:var(--font-serif);opacity:0;transform:translateY(14px);line-height:1.25;letter-spacing:0.01em;`;
      if (htmlOrLatex.includes("<")) {
        box.innerHTML = htmlOrLatex;
      } else if (window.katex && window.katex.render) {
        window.katex.render(htmlOrLatex, box, { throwOnError: false, displayMode: false });
      } else {
        box.textContent = htmlOrLatex;
      }
      targetEl.appendChild(box);
      return {
        el: box,
        show(tl, at, o = {}) {
          tl.to(box, { opacity: 1, y: 0, duration: o.duration ?? 0.45, ease: "power3.out" }, at);
        },
        hide(tl, at, o = {}) {
          tl.to(box, { opacity: 0, y: -10, duration: o.duration ?? 0.3, ease: "power2.in" }, at);
        },
      };
    }

    return { svg, sx, sy, pt, pathFromPoints, drawPath, reactiveLine, reactivePoint, formula };
  }

  window.HFPlane = { create: createPlane };
})();
