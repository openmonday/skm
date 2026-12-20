/* Deterministic voice-clock runtime & physics helpers for HyperFrames scenes. */
(function (global) {
  "use strict";

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function mulberry32(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function cubicBezierEase(x1, y1, x2, y2) {
    function sample(t, a1, a2) {
      return ((1 - 3 * a2 + 3 * a1) * t + (3 * a2 - 6 * a1)) * t * t + 3 * a1 * t;
    }
    function slope(t, a1, a2) {
      return 3 * (1 - 3 * a2 + 3 * a1) * t * t + 2 * (3 * a2 - 6 * a1) * t + 3 * a1;
    }
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 6; i++) {
        const err = sample(t, x1, x2) - x;
        const d = slope(t, x1, x2);
        if (Math.abs(d) < 1e-6) break;
        t = clamp01(t - err / d);
      }
      return sample(t, y1, y2);
    };
  }

  function stepEase(baseEase, durSec, fps) {
    const rate = fps || 12;
    const parser = global.gsap && global.gsap.parseEase ? global.gsap.parseEase(baseEase || "power2.out") : (p) => p;
    const steps = Math.max(1, Math.round((durSec || 0.3) * rate));
    return function (p) {
      return parser(Math.floor(clamp01(p) * steps) / steps);
    };
  }

  function springValue(tNorm, dampingRatio, stiffness) {
    const zeta = dampingRatio == null ? 0.78 : dampingRatio;
    const omega = stiffness == null ? 16 : stiffness;
    const t = clamp01(tNorm);
    if (t === 0) return 0;
    if (t === 1) return 1;
    if (zeta >= 1) {
      return 1 - Math.exp(-omega * t) * (1 + omega * t);
    }
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * omega * t) * (Math.cos(wd * t) + (zeta * omega / wd) * Math.sin(wd * t));
  }

  // GSAP-ready spring ease over a whole tween [0,1]: a damped settle whose overshoot
  // stays visible for the tween's duration. Lower damping bounces harder; cycles
  // sets how many oscillations fit. An object {damping, cycles} is also accepted.
  function springEase(damping, cycles) {
    const o = damping && typeof damping === "object" ? damping : { damping: damping, cycles: cycles };
    const zeta = o.damping == null ? 0.72 : o.damping;
    const w = 2 * Math.PI * Math.max(0.05, o.cycles == null ? 1.15 : o.cycles);
    const decayRate = 6.5 * Math.max(0.05, zeta);
    function raw(p) {
      return 1 - Math.exp(-decayRate * p) * (Math.cos(w * p) + (decayRate / w) * Math.sin(w * p));
    }
    const tailGap = 1 - raw(1);
    return function (p) {
      if (p <= 0) return 0;
      if (p >= 1) return 1;
      return raw(p) + tailGap * p * p;
    };
  }

  function createClock(data) {
    const beats = (data && data.beats) || {};
    const scenes = (data && data.scenes) || {};

    function getBeat(id, sceneId) {
      const b = (sceneId && beats[sceneId + ":" + id]) || beats[id];
      if (!b) throw new Error("[HFBeat] Unknown beat id: " + id);
      return b;
    }

    function normalizeToken(s) {
      return String(s || "")
        .toLowerCase()
        .replace(/[\s\p{P}\p{S}]+/gu, "")
        .trim();
    }

    function resolveAnchor(beatId, phrase, sceneOffset, sceneId) {
      const b = getBeat(beatId, sceneId);
      const offset = sceneOffset || 0;
      const target = normalizeToken(phrase);
      if (!target) return Math.max(0, b.start - offset);

      const words = Array.isArray(b.words) ? b.words : [];
      if (words.length > 0) {
        const normWords = words.map(function (w) {
          return normalizeToken(w.word || w.text);
        });

        // 1. Exact single-token match
        for (let i = 0; i < words.length; i++) {
          if (normWords[i] && normWords[i] === target) {
            return Math.max(0, words[i].start - offset);
          }
        }

        // 2a. Exact contiguous multi-token boundary match (critical for single-char CJK tokens)
        const maxSpan = Math.min(words.length, Math.max(12, target.length + 4));
        for (let i = 0; i < words.length; i++) {
          if (!normWords[i]) continue;
          let acc = "";
          for (let j = i; j < Math.min(words.length, i + maxSpan); j++) {
            acc += normWords[j];
            if (acc === target) {
              return Math.max(0, words[i].start - offset);
            }
            if (acc.length >= target.length) break;
          }
        }

        // 2b. Contiguous multi-token substring match mapped to exact starting token
        for (let i = 0; i < words.length; i++) {
          if (!normWords[i]) continue;
          let acc = "";
          for (let j = i; j < Math.min(words.length, i + maxSpan); j++) {
            acc += normWords[j];
            if (acc.includes(target)) {
              const startIdx = acc.indexOf(target);
              let pos = 0;
              for (let k = i; k <= j; k++) {
                const len = normWords[k].length;
                if (pos + len > startIdx) {
                  return Math.max(0, words[k].start - offset);
                }
                pos += len;
              }
              return Math.max(0, words[i].start - offset);
            }
            if (acc.length > target.length + 8) break;
          }
        }

        // 3. Safe single-token substring fallback (only when token is longer than target,
        //    or both are multi-char; never match a 1-char token inside a multi-char target)
        for (let i = 0; i < words.length; i++) {
          const wNorm = normWords[i];
          if (!wNorm) continue;
          if (wNorm.includes(target)) {
            return Math.max(0, words[i].start - offset);
          }
          if (wNorm.length >= 2 && target.length >= 2 && target.includes(wNorm) && wNorm.length >= Math.ceil(target.length * 0.6)) {
            return Math.max(0, words[i].start - offset);
          }
        }
      }
      // Fallback: proportional lookup inside spoken text if word timestamps absent (e.g. silent mode)
      const fullNorm = normalizeToken(b.spoken || b.text || "");
      const idx = fullNorm.indexOf(target);
      if (idx >= 0 && fullNorm.length > 0) {
        const frac = idx / fullNorm.length;
        const speechDur = Math.max(0.1, (b.speechEnd || b.end) - b.start);
        return Math.max(0, b.start + speechDur * frac - offset);
      }
      throw new Error("[HFBeat] Anchor phrase not found in beat " + beatId + ": " + phrase);
    }

    function forScene(sceneId) {
      const scene = scenes[sceneId] || { start: 0, duration: data ? data.totalDuration || 30 : 30 };
      const origin = scene.start || 0;
      const getScoped = function (beatId) {
        return getBeat(beatId, sceneId);
      };
      return {
        sceneId: sceneId,
        origin: origin,
        duration: scene.duration || 0,
        T: function (beatId, delta) {
          return Math.max(0, getScoped(beatId).start - origin + (delta || 0));
        },
        E: function (beatId, delta) {
          return Math.max(0, getScoped(beatId).end - origin + (delta || 0));
        },
        S: function (beatId, delta) {
          const b = getScoped(beatId);
          return Math.max(0, (b.speechEnd || b.end) - origin + (delta || 0));
        },
        D: function (beatId) {
          return getScoped(beatId).duration;
        },
        P: function (beatId, frac) {
          const b = getScoped(beatId);
          return Math.max(0, b.start + b.duration * clamp01(frac) - origin);
        },
        B: function (beatId, phrase, leadFrames) {
          const lead = ((leadFrames == null ? 1 : leadFrames) / ((data && data.fps) || 30));
          return Math.max(0, resolveAnchor(beatId, phrase, origin, sceneId) - lead);
        },
        Wd: function (beatId, phrase, leadFrames) {
          return this.B(beatId, phrase, leadFrames);
        },
        beat: getScoped,
      };
    }

    return {
      data: data || {},
      beats: beats,
      scenes: scenes,
      forScene: forScene,
      T: function (beatId, delta) { return Math.max(0, getBeat(beatId).start + (delta || 0)); },
      E: function (beatId, delta) { return Math.max(0, getBeat(beatId).end + (delta || 0)); },
      D: function (beatId) { return getBeat(beatId).duration; },
      B: function (beatId, phrase, leadFrames) {
        const lead = ((leadFrames == null ? 1 : leadFrames) / ((data && data.fps) || 30));
        return Math.max(0, resolveAnchor(beatId, phrase, 0) - lead);
      },
      overlapStages: function (tl, innerEl, outerEl, stage1Vars, stage2Vars, at, opts) {
        const dur1 = (opts && opts.dur1) || 0.72;
        const dur2 = (opts && opts.dur2) || dur1;
        const overlap = (opts && opts.overlap) != null ? opts.overlap : 0.39;
        const ease = (opts && opts.ease) || "expo.inOut";
        tl.to(innerEl, Object.assign({ duration: dur1, ease: ease }, stage1Vars), at);
        tl.to(outerEl, Object.assign({ duration: dur2, ease: ease }, stage2Vars), at + dur1 * (1 - overlap));
        return at + dur1 * (1 - overlap) + dur2;
      },
      stepEase: stepEase,
      springEase: springEase,
      cubicBezierEase: cubicBezierEase,
      springValue: springValue,
      mulberry32: mulberry32,
      clamp01: clamp01,
    };
  }

  global.HFBeat = {
    createClock: createClock,
    stepEase: stepEase,
    springEase: springEase,
    cubicBezierEase: cubicBezierEase,
    springValue: springValue,
    mulberry32: mulberry32,
    clamp01: clamp01,
  };

  if (global.__BEATS_DATA__) {
    global.__CLOCK__ = createClock(global.__BEATS_DATA__);
  }
})(typeof window !== "undefined" ? window : globalThis);
