/* Seekable GSAP motion primitives. CSS blur is opt-in: it can disable fast capture. */
(function (global) {
  "use strict";

  function blurVars(opts, amount) {
    return opts.blur > 0 ? { filter: `blur(${amount}px)` } : {};
  }

  function maskReveal(tl, target, at, opts) {
    const o = opts || {};
    const dir = o.dir || "right";
    const fromClip =
      dir === "up"
        ? "inset(100% 0% 0% 0%)"
        : dir === "down"
          ? "inset(0% 0% 100% 0%)"
          : dir === "left"
            ? "inset(0% 0% 0% 100%)"
            : "inset(0% 100% 0% 0%)";
    return tl.fromTo(
      target,
      { autoAlpha: 1, clipPath: fromClip },
      {
        autoAlpha: 1,
        clipPath: "inset(0% 0% 0% 0%)",
        duration: o.duration || 0.42,
        ease: o.ease || "expo.out",
        stagger: o.stagger || 0,
        immediateRender: o.immediateRender !== false,
      },
      at
    );
  }

  function slamWord(tl, target, at, opts) {
    const o = opts || {};
    return tl.fromTo(
      target,
      { autoAlpha: 0, scale: o.fromScale == null ? 1.16 : o.fromScale, ...blurVars(o, o.blur) },
      {
        autoAlpha: 1,
        scale: 1,
        ...blurVars(o, 0),
        duration: o.duration || 0.24,
        ease: o.ease || "power4.out",
        stagger: o.stagger || 0,
        immediateRender: o.immediateRender !== false,
      },
      at
    );
  }

  function blurReveal(tl, target, at, opts) {
    const o = opts || {};
    return tl.fromTo(
      target,
      { autoAlpha: 0, ...blurVars(o, o.blur) },
      {
        autoAlpha: 1,
        ...blurVars(o, 0),
        duration: o.duration || 0.24,
        ease: o.ease || "power4.out",
        stagger: o.stagger || 0,
        immediateRender: o.immediateRender !== false,
      },
      at
    );
  }

  function popNode(tl, target, at, opts) {
    const o = opts || {};
    const dur = o.duration || 0.32;
    const ease =
      o.stepFps && global.HFBeat
        ? global.HFBeat.stepEase("back.out(1.45)", dur, o.stepFps)
        : o.ease || "back.out(1.45)";
    return tl.fromTo(
      target,
      { autoAlpha: 0, scale: o.fromScale == null ? 0.65 : o.fromScale, transformOrigin: "50% 50%" },
      {
        autoAlpha: 1,
        scale: 1,
        duration: dur,
        ease: ease,
        stagger: o.stagger || 0,
        immediateRender: o.immediateRender !== false,
      },
      at
    );
  }

  function exitClean(tl, target, at, opts) {
    const o = opts || {};
    return tl.fromTo(
      target,
      { autoAlpha: 1, x: 0, y: 0, ...blurVars(o, 0) },
      {
        autoAlpha: 0,
        x: o.x || 0,
        y: o.y == null ? 0 : o.y,
        ...blurVars(o, o.blur),
        duration: o.duration || 0.2,
        ease: o.ease || "power3.in",
        stagger: o.stagger || 0,
        immediateRender: false,
      },
      at
    );
  }

  function drawPath(tl, selector, at, opts) {
    const o = opts || {};
    const dur = o.duration || 0.5;
    tl.to(
      selector,
      {
        strokeDashoffset: 0,
        autoRound: false,
        duration: dur,
        ease: o.ease || "power2.inOut",
        stagger: o.stagger || 0,
      },
      at
    );
    if (o.arrowhead) {
      tl.fromTo(
        o.arrowhead,
        { autoAlpha: 0, scale: 0.4, transformOrigin: "50% 50%" },
        { autoAlpha: 1, scale: 1, duration: 0.14, ease: "power3.out", immediateRender: false },
        at + Math.max(0, dur - 0.04)
      );
    }
    return at + dur;
  }

  function travelAlongPath(tl, carrierSelector, pathSelector, at, opts) {
    const o = opts || {};
    const dur = o.duration || 0.55;
    const carrier = typeof carrierSelector === "string" ? document.querySelector(carrierSelector) : carrierSelector;
    const pathEl = typeof pathSelector === "string" ? document.querySelector(pathSelector) : pathSelector;
    if (!carrier || !pathEl || typeof pathEl.getTotalLength !== "function") return at + dur;

    const totalLen = pathEl.getTotalLength();
    const proxy = { k: 0 };
    const isCircle = carrier.tagName && carrier.tagName.toLowerCase() === "circle";

    // Path and carrier share SVG user space. Override the local point for a tip or pivot.
    const bounds = !isCircle && !o.anchor && carrier.getBBox ? carrier.getBBox() : null;
    const anchor = o.anchor || (bounds
      ? { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }
      : { x: 0, y: 0 });

    function place(k) {
      const pt = pathEl.getPointAtLength(Math.max(0, Math.min(1, k)) * totalLen);
      if (isCircle) {
        carrier.setAttribute("cx", pt.x.toFixed(2));
        carrier.setAttribute("cy", pt.y.toFixed(2));
      } else {
        gsap.set(carrier, { x: pt.x - anchor.x, y: pt.y - anchor.y });
      }
    }

    place(0);
    tl.fromTo(
      carrier,
      { autoAlpha: 0 },
      { autoAlpha: 1, duration: 0.1, ease: "power2.out", immediateRender: false },
      at
    );
    tl.to(
      proxy,
      {
        k: 1,
        duration: dur,
        ease: o.ease || "none",
        onUpdate: function () {
          place(proxy.k);
        },
      },
      at
    );
    if (o.hideOnArrive) {
      tl.to(carrier, { autoAlpha: 0, duration: 0.12, ease: "power2.in" }, at + dur);
    }
    return at + dur;
  }

  function highlightSweep(tl, selector, at, opts) {
    const o = opts || {};
    return tl.fromTo(
      selector,
      { scaleX: 0, transformOrigin: "0% 50%" },
      {
        scaleX: 1,
        duration: o.duration || 0.32,
        ease: o.ease || "power3.out",
        immediateRender: o.immediateRender !== false,
      },
      at
    );
  }

  function strikeThrough(tl, wrongGroup, strikeLine, realGroup, at, opts) {
    const o = opts || {};
    tl.fromTo(
      strikeLine,
      { scaleX: 0, transformOrigin: "0% 50%", autoAlpha: 1 },
      { scaleX: 1, duration: o.strikeDur || 0.22, ease: "power3.out", immediateRender: false },
      at
    );
    tl.to(
      wrongGroup,
      { opacity: o.dimTo == null ? 0.32 : o.dimTo, duration: 0.24, ease: "power2.out" },
      at + 0.12
    );
    if (realGroup) {
      maskReveal(tl, realGroup, at + 0.22, { dir: "right", duration: 0.38, immediateRender: false });
    }
  }

  function polarityFlip(tl, stageEl, toColors, at, opts) {
    const o = opts || {};
    const vars = {
      duration: o.duration || 0.38,
      ease: o.ease || "power2.inOut",
    };
    if (toColors.ground) vars["--color-ground"] = toColors.ground;
    if (toColors.ink) vars["--color-ink"] = toColors.ink;
    if (toColors.muted) vars["--color-muted"] = toColors.muted;
    if (toColors.hairline) vars["--color-hairline"] = toColors.hairline;
    if (toColors.accent) vars["--color-accent"] = toColors.accent;
    return tl.to(stageEl, vars, at);
  }

  function morphTransform(tl, container, oldChild, newChild, toTransform, at, opts) {
    const o = opts || {};
    const dur = o.duration || 0.52;
    if (oldChild) {
      tl.fromTo(
        oldChild,
        { autoAlpha: 1, ...blurVars(o, 0) },
        { autoAlpha: 0, ...blurVars(o, o.blur), duration: dur * 0.34, ease: "power2.in", immediateRender: false },
        at
      );
    }
    tl.to(
      container,
      Object.assign({ duration: dur, ease: o.ease || "expo.inOut" }, toTransform),
      at + dur * 0.08
    );
    if (newChild) {
      tl.fromTo(
        newChild,
        { autoAlpha: 0, ...blurVars(o, o.blur), scale: 0.96 },
        { autoAlpha: 1, ...blurVars(o, 0), scale: 1, duration: dur * 0.4, ease: "power3.out", immediateRender: false },
        at + dur * 0.54
      );
    }
    return at + dur;
  }

  function cameraReframe(tl, stageEl, toState, at, opts) {
    const o = opts || {};
    const role = o.role || "glide";
    const defaults = {
      push: { duration: 0.9, ease: "sine.inOut" },
      pull: { duration: 1.1, ease: "expo.out" },
      glide: { duration: 0.75, ease: "sine.inOut" },
      punch: { duration: 0.28, ease: "power4.out" },
    }[role] || { duration: 0.8, ease: "sine.inOut" };
    return tl.to(
      stageEl,
      Object.assign({ duration: o.duration || defaults.duration, ease: o.ease || defaults.ease }, toState),
      at
    );
  }

  function countUp(tl, el, fromVal, toVal, at, opts) {
    const o = opts || {};
    const node = typeof el === "string" ? document.querySelector(el) : el;
    if (!node) return;
    const fmt = o.format || function (v) { return Math.round(v).toLocaleString("en-US"); };
    const proxy = { val: fromVal };
    tl.fromTo(
      node,
      { autoAlpha: 0, scale: 0.94 },
      { autoAlpha: 1, scale: 1, duration: 0.16, ease: "power3.out", immediateRender: o.immediateRender !== false },
      at
    );
    tl.to(
      proxy,
      {
        val: toVal,
        duration: o.duration || 0.9,
        ease: o.ease || "power2.out",
        onUpdate: function () {
          node.textContent = fmt(proxy.val);
        },
      },
      at + 0.04
    );
  }

  global.HFMotion = {
    maskReveal: maskReveal,
    slamWord: slamWord,
    blurReveal: blurReveal,
    popNode: popNode,
    exitClean: exitClean,
    drawPath: drawPath,
    travelAlongPath: travelAlongPath,
    highlightSweep: highlightSweep,
    strikeThrough: strikeThrough,
    polarityFlip: polarityFlip,
    morphTransform: morphTransform,
    cameraReframe: cameraReframe,
    countUp: countUp,
  };
})(typeof window !== "undefined" ? window : globalThis);
