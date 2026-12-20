/* Each track writes its absolute state, including on callback-suppressed seeks. */
(function (global) {
  'use strict';
  const color = key => `var(--color-${key})`;
  const plate = `background:${color('surface')};color:${color('ink')};border:2px solid ${color('rim')};border-radius:6px;padding:28px`;
  const mono = 'var(--font-mono)';
  const tag = `font:600 22px var(--font-body);color:${color('muted')};letter-spacing:.04em`;

  function host(container) {
    const el = typeof container === 'string' ? document.querySelector(container) : container;
    if (!el) throw new Error(`Missing HFUI container: ${container}`);
    return el;
  }
  function box(parent, css, text = '') {
    const el = document.createElement('div');
    el.style.cssText = css;
    el.textContent = text;
    parent.appendChild(el);
    return el;
  }
  function svg(parent, name, attrs, text = '') {
    const el = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    el.textContent = text;
    parent.appendChild(el);
    return el;
  }
  function stage(container, width, height) {
    return svg(host(container), 'svg', { width, height, viewBox: `0 0 ${width} ${height}`,
      fill: color('ink'), 'font-family': 'var(--font-body)', 'font-size': 26, 'text-anchor': 'middle' });
  }
  function track(initial, paint) {
    let value = initial;
    paint(value);
    return { get position() { return value; }, set position(v) { value = v; paint(v); } };
  }
  function move(tl, target, position, at, opts = {}) {
    tl.to(target, { position, duration: opts.duration ?? 0.35, ease: opts.ease ?? 'power2.inOut' }, at);
  }
  function fade(el) {
    return track(0, v => { el.style.opacity = v; });
  }
  // Keep all authored values so a reverse seek restores the preceding text.
  function readout(el, initial) {
    const values = [initial];
    const index = track(0, v => {
      const idx = Math.max(0, Math.min(values.length - 1, Math.round(v)));
      el.textContent = values[idx] ?? '';
      const frac = ((v % 1) + 1) % 1;
      el.style.opacity = Math.abs(1 - 2 * frac);
    });
    return (tl, value, at, opts) => move(tl, index, values.push(value) - 1, at, opts);
  }

  function terminal(container, { title = 'Terminal', lines, fontSize = 34 }) {
    const panel = box(host(container), `${plate};font:500 ${fontSize}px/1.55 ${mono}`);
    box(panel, `${tag};border-bottom:1px solid ${color('hairline')};padding-bottom:16px;margin-bottom:16px`, title);
    const rows = lines.map(line => {
      const row = box(panel, 'display:flex;min-height:1.55em;white-space:pre;padding:0 .35em');
      const prompt = box(row, `color:${color('accent')};width:1.4em`);
      const text = box(row, '');
      const chars = Array.from(String(line));
      const typing = track(0, v => { text.textContent = chars.slice(0, Math.round(v)).join(''); });
      return { row, prompt, text, typing, chars, visibility: fade(row) };
    });
    return {
      typeCommand(tl, i, at, opts = {}) {
        const r = rows[i];
        r.prompt.textContent = '$';
        move(tl, r.visibility, 1, at, { duration: 0 });
        move(tl, r.typing, r.chars.length, at, { ease: 'none', duration: r.chars.length * 0.055, ...opts });
      },
      showOutput(tl, i, at, opts) {
        const r = rows[i];
        r.text.textContent = lines[i];
        r.text.style.color = color('accent-2');
        move(tl, r.visibility, 1, at, opts);
      },
      focusLine(tl, i, at) {
        rows.forEach(({ row }, j) => tl.set(row, { backgroundColor: i === j ? color('surface-2') : 'transparent' }, at));
      },
    };
  }

  function memory(container, { slots, baseAddr = 0, stride = 1, pointers = {}, cellWidth = 128, cellHeight = 96 }) {
    const strip = box(host(container), `width:max-content;font:500 34px ${mono};text-align:center`);
    const row = box(strip, 'display:flex');
    const list = Array.isArray(slots) ? slots : Array(slots).fill('');
    const cells = list.map((value, i) => {
      const col = box(row, `width:${cellWidth}px`);
      const addr = Number(baseAddr) + stride * i;
      box(col, `font:500 20px ${mono};color:${color('muted')};padding-bottom:10px`, `0x${addr.toString(16).toUpperCase()}`);
      const borderRight = i < list.length - 1 ? 'border-right:none;' : '';
      const cell = box(col, `display:grid;place-items:center;height:${cellHeight}px;border:2px solid ${color('rim')};${borderRight}background:${color('surface')}`);
      const mark = box(cell, `grid-area:1/1;place-self:stretch;background:${color('accent')}`);
      return { mark: fade(mark), write: readout(box(cell, 'grid-area:1/1;position:relative'), value) };
    });
    const cursors = new Map(Object.entries(pointers).map(([name, index]) => {
      const cursor = box(strip, `width:${cellWidth}px;font:600 24px ${mono};color:${color('accent-2')};padding-top:8px`, `↑ ${name}`);
      return [name, track(index, x => { cursor.style.transform = `translateX(${x * cellWidth}px)`; })];
    }));
    return {
      setSlot(tl, i, value, at, opts) { cells[i].write(tl, value, at, opts); },
      movePointer(tl, name, i, at, opts) { move(tl, cursors.get(name), i, at, opts); },
      highlightRange(tl, first, last, at, opts) {
        cells.forEach(({ mark }, i) => move(tl, mark, i >= first && i <= last ? 0.22 : 0, at, opts));
      },
    };
  }

  function stroke(path) {
    path.setAttribute('pathLength', 1);
    path.setAttribute('stroke-dasharray', '1 1.1');
    return track(0, p => {
      const clamped = Math.max(0, Math.min(1, p));
      path.setAttribute('stroke-dashoffset', (1.05 - 1.05 * clamped).toFixed(4));
      path.style.opacity = clamped <= 0.001 ? 0 : 1;
    });
  }
  function graph(container, { width = 900, height = 460, nodes, edges }) {
    const root = stage(container, width, height);
    const links = svg(root, 'g', {});
    const vertices = new Map(nodes.map(({ id, x, y, label = id, width: w = 168, height: h = 84 }) => {
      const group = svg(root, 'g', { 'fill-opacity': 1, transform: `translate(${x} ${y})` });
      const rect = svg(group, 'rect', { x: -w/2, y: -h/2, width: w, height: h, rx: 6,
        fill: color('surface'), stroke: color('rim'), 'stroke-width': 3 });
      svg(group, 'text', { y: 9, 'font-weight': 600 }, label);
      return [id, { x, y, w, h, rect, group, visibility: fade(group) }];
    }));
    const paths = new Map(edges.map(({ id, from, to }) => {
      const a = vertices.get(from), b = vertices.get(to);
      const dx = b.x - a.x, dy = b.y - a.y;
      const inset = n => 0.5 / Math.max(Math.abs(dx) / n.w, Math.abs(dy) / n.h);
      const point = t => `${a.x + dx*t} ${a.y + dy*t}`;
      const end = point(1 - inset(b));
      const path = svg(links, 'path', { d: `M${point(inset(a))} L${end}`, stroke: color('accent-2'), 'stroke-width': 4 });
      const arrow = svg(links, 'path', { d: 'M0 0 L-16 -9 V9 Z', fill: color('accent-2'),
        transform: `translate(${end}) rotate(${Math.atan2(dy, dx)*180/Math.PI})` });
      const progress = stroke(path);
      return [id, { path, draw: track(0, p => { progress.position = p; arrow.style.opacity = Math.max(0, p*10-9); }) }];
    }));
    const states = ['default', 'active', 'dim', 'resolved', 'error'];
    const inks = ['rim', 'accent', 'hairline', 'success', 'error'];
    return {
      revealNode(tl, id, at, opts) { move(tl, vertices.get(id).visibility, 1, at, opts); },
      drawEdge(tl, id, at, opts) { move(tl, paths.get(id).draw, 1, at, opts); },
      sendToken(tl, id, at, opts) {
        const { path } = paths.get(id);
        const dot = svg(root, 'circle', { r: 10, fill: color('accent'), stroke: color('ground'), 'stroke-width': 3 });
        move(tl, track(0, p => {
          const pt = path.getPointAtLength(p * path.getTotalLength());
          dot.setAttribute('cx', pt.x);
          dot.setAttribute('cy', pt.y);
          dot.style.opacity = p > 0 && p < 1 ? 1 : 0;
        }), 1, at, opts);
      },
      setNodeState(tl, id, state, at) {
        const { group, rect } = vertices.get(id);
        const ink = inks[states.indexOf(state)];
        if (!ink) throw new Error(`Unknown node state: ${state}`);
        tl.set(rect, { attr: { stroke: color(ink), 'stroke-width': state === 'default' ? 3 : 5 } }, at);
        tl.set(group, { attr: { 'fill-opacity': state === 'dim' ? 0.4 : 1 } }, at);
      },
    };
  }

  function callout(container, { label, value, wrongValue }) {
    const card = box(host(container), `${plate};border-left:8px solid ${color('accent')}`);
    box(card, tag, label);
    const hasWrong = wrongValue !== undefined && wrongValue !== null && String(wrongValue) !== '';
    const wrong = box(card, `position:relative;width:max-content;font:500 38px ${mono};color:${color('muted')};${hasWrong ? '' : 'display:none'}`, wrongValue ?? '');
    const line = box(wrong, `position:absolute;top:50%;height:4px;background:${color('error')}`);
    const strike = track(0, v => { line.style.width = `${100*v}%`; });
    const setValue = readout(box(card, 'font:400 88px/1.15 var(--font-display)'), value);
    return { setValue, strikeWrong(tl, at, opts) { move(tl, strike, 1, at, opts); } };
  }

  function plot(container, { width = 860, height = 480, xLabel = '', yLabel = '', xDomain = [0, 1], yDomain = [0, 1] }) {
    const root = stage(container, width, height);
    const left = 100, right = width - 34, top = 60, bottom = height - 76;
    const x = v => left + (right-left) * (v-xDomain[0]) / (xDomain[1]-xDomain[0]);
    const marks = [];
    const ticks = Array.from({ length: 5 }, (_, i) => {
      const y = bottom - i*(bottom-top)/4;
      svg(root, 'path', { d: `M${left} ${y} H${right}`, stroke: color('hairline'), 'stroke-width': 2 });
      return svg(root, 'text', { x: left-12, y: y+7, 'text-anchor': 'end', 'font-family': mono, 'font-size': 20 });
    });
    svg(root, 'path', { d: `M${left} ${top} V${bottom} H${right}`, fill: 'none', stroke: color('rim'), 'stroke-width': 2 });
    svg(root, 'text', { x: left, y: 32, 'text-anchor': 'start' }, yLabel);
    svg(root, 'text', { x: (left+right)/2, y: bottom+44 }, xLabel);
    xDomain.forEach(v => svg(root, 'text', { x: x(v), y: bottom+32, 'font-family': mono, 'font-size': 20 }, v));
    const data = svg(root, 'svg', { x: left, y: top, width: right-left, height: bottom-top,
      viewBox: `${left} ${top} ${right-left} ${bottom-top}`, overflow: 'hidden' });
    function draw(max) {
      const span = max - yDomain[0];
      const y = v => bottom - (bottom-top) * (v-yDomain[0]) / span;
      ticks.forEach((tick, i) => { tick.textContent = Number((yDomain[0] + span*i/4).toPrecision(4)); });
      marks.forEach(paint => paint(y));
    }
    const scale = track(yDomain[1], draw);
    return {
      drawCurve(tl, id, points, at, opts = {}) {
        const path = svg(data, 'path', { 'data-curve': id, fill: 'none', stroke: opts.color ?? color('accent-2'), 'stroke-width': 5 });
        marks.push(y => path.setAttribute('d', 'M' + points.map(([u,v]) => `${x(u)} ${y(v)}`).join(' L')));
        draw(scale.position);
        move(tl, stroke(path), 1, at, opts);
      },
      showPoints(tl, points, at, opts = {}) {
        const group = svg(data, 'g', { fill: opts.color ?? color('accent') });
        for (const [u,v] of points) {
          const dot = svg(group, 'circle', { cx: x(u), r: 7 });
          marks.push(y => dot.setAttribute('cy', y(v)));
        }
        draw(scale.position);
        move(tl, fade(group), 1, at, opts);
      },
      rescaleY(tl, newMax, at, opts) {
        if (newMax <= yDomain[0]) throw new RangeError('Y maximum must exceed the minimum');
        move(tl, scale, newMax, at, opts);
      },
    };
  }
  global.HFUI = { terminal, memory, graph, callout, plot };
})(window);
