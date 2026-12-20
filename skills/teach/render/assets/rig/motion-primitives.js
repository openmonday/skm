/* Deterministic GSAP motion primitives obeying HyperFrames contract rules. */
(function (global) {
  "use strict";

  function land(tl, target, at, opts) {
    const o = opts || {};
    const dx = o.x || 0;
    const dy = o.y == null ? 24 : o.y;
    const sc = o.scale == null ? 0.96 : o.scale;
    const dur = o.duration || 0.45;
    const ease = o.ease || "expo.out";
    return tl.fromTo(
      target,
      { autoAlpha: 0, x: dx, y: dy, scale: sc },
      { autoAlpha: 1, x: 0, y: 0, scale: 1, duration: dur, ease: ease, immediateRender: o.immediateRender !== false },
      at
    );
  }

  function blurReveal(tl, target, at, opts) {
    const o = opts || {};
    const dur = o.duration || 0.22;
    const blurPx = o.blur == null ? 8 : o.blur;
    return tl.fromTo(
      target,
      { autoAlpha: 0, filter: "blur(" + blurPx + "px)" },
      { autoAlpha: 1, filter: "blur(0px)", duration: dur, ease: o.ease || "power4.out", stagger: o.stagger || 0 },
      at
    );
  }

  function popNode(tl, target, at, opts) {
    const o = opts || {};
    const dur = o.duration || 0.34;
    const ease = o.stepFps && global.HFBeat ? global.HFBeat.stepEase("back.out(1.5)", dur, o.stepFps) : (o.ease || "back.out(1.45)");
    return tl.fromTo(
      target,
      { autoAlpha: 0, scale: o.fromScale == null ? 0.72 : o.fromScale },
      { autoAlpha: 1, scale: 1, duration: dur, ease: ease, stagger: o.stagger || 0 },
      at
    );
  }

  function exitClean(tl, target, at, opts) {
    const o = opts || {};
    return tl.fromTo(
      target,
      { autoAlpha: 1, x: 0, y: 0, filter: "blur(0px)" },
      {
        autoAlpha: 0,
        x: o.x || 0,
        y: o.y == null ? -18 : o.y,
        filter: o.blur ? "blur(" + o.blur + "px)" : "blur(0px)",
        duration: o.duration || 0.22,
        ease: o.ease || "power3.in",
        immediateRender: false,
      },
      at
    );
  }

  function drawPath(tl, selector, at, opts) {
    const o = opts || {};
    return tl.to(
      selector,
      {
        strokeDashoffset: 0,
        autoRound: false,
        duration: o.duration || 0.55,
        ease: o.ease || "power2.inOut",
        stagger: o.stagger || 0,
      },
      at
    );
  }

  function highlightSweep(tl, selector, at, opts) {
    const o = opts || {};
    return tl.fromTo(
      selector,
      { scaleX: 0, transformOrigin: "0% 50%" },
      { scaleX: 1, duration: o.duration || 0.35, ease: o.ease || "power3.out" },
      at
    );
  }

  function morphContainer(tl, container, oldChild, newChild, toBox, at, opts) {
    const o = opts || {};
    const dur = o.duration || 0.55;
    if (oldChild) {
      tl.fromTo(
        oldChild,
        { autoAlpha: 1, filter: "blur(0px)" },
        { autoAlpha: 0, filter: "blur(8px)", duration: dur * 0.36, ease: "power2.in", immediateRender: false },
        at
      );
    }
    tl.to(
      container,
      Object.assign({ duration: dur, ease: o.ease || "expo.inOut" }, toBox),
      at + dur * 0.08
    );
    if (newChild) {
      tl.fromTo(
        newChild,
        { autoAlpha: 0, filter: "blur(8px)", scale: 0.96 },
        { autoAlpha: 1, filter: "blur(0px)", scale: 1, duration: dur * 0.42, ease: "power3.out", immediateRender: false },
        at + dur * 0.52
      );
    }
    return at + dur;
  }

  function strikeMisconception(tl, wrongGroup, strikeLine, realGroup, at, opts) {
    const o = opts || {};
    tl.fromTo(
      strikeLine,
      { scaleX: 0, transformOrigin: "0% 50%", autoAlpha: 1 },
      { scaleX: 1, duration: o.strikeDur || 0.24, ease: "power3.out", immediateRender: false },
      at
    );
    tl.to(
      wrongGroup,
      { opacity: 0.38, duration: 0.25, ease: "power2.out" },
      at + 0.14
    );
    if (realGroup) {
      land(tl, realGroup, at + 0.24, { y: 18, duration: 0.45, ease: "expo.out", immediateRender: true });
    }
  }

  function countUp(tl, el, fromVal, toVal, at, opts) {
    const o = opts || {};
    const fmt = o.format || ((v) => Math.round(v).toString());
    const proxy = { val: fromVal };
    tl.fromTo(el, { autoAlpha: 0, scale: 0.92 }, { autoAlpha: 1, scale: 1, duration: 0.18, ease: "power3.out" }, at);
    tl.to(
      proxy,
      {
        val: toVal,
        duration: o.duration || 0.9,
        ease: o.ease || "power2.out",
        onUpdate: function () {
          el.textContent = fmt(proxy.val);
        },
      },
      at + 0.04
    );
  }

  function cameraPush(tl, stageEl, toState, at, opts) {
    const o = opts || {};
    return tl.to(
      stageEl,
      Object.assign({ duration: o.duration || 0.75, ease: o.ease || "power2.inOut" }, toState),
      at
    );
  }

  global.HFMotion = {
    land: land,
    blurReveal: blurReveal,
    popNode: popNode,
    exitClean: exitClean,
    drawPath: drawPath,
    highlightSweep: highlightSweep,
    morphContainer: morphContainer,
    strikeMisconception: strikeMisconception,
    countUp: countUp,
    cameraPush: cameraPush,
  };
})(typeof window !== "undefined" ? window : globalThis);
