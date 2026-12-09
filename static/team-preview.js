/* =====================================================================
   SCENE 01 PREVIEW CHOREOGRAPHY (/team-preview)
   Synchronizes DOM typography/optical rack-focus planes with Lenis scroll
   velocity + cursor perspective without adding scroll-jacking.
   ===================================================================== */
(function initializeTeamPreviewScene() {
  const stage = document.getElementById('presidency-stage');
  const opticalStage = document.getElementById('presidency-optical-stage');
  const beatIntro = document.getElementById('beat-intro');
  const beatPres = document.getElementById('beat-president');
  const beatVp = document.getElementById('beat-vice-president');
  const planePres = document.getElementById('plane-president');
  const planeVp = document.getElementById('plane-vice-president');
  const midSeal = document.getElementById('presidency-mid-seal');
  const arcProgress = document.getElementById('liaison-arc-progress');
  const hudChapter = document.getElementById('optical-hud-chapter');
  const hudFocus = document.getElementById('optical-hud-focus');

  if (!stage || !opticalStage || !planePres || !planeVp) return;

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!window.gsap || !window.ScrollTrigger || motionQuery.matches) return;

  gsap.registerPlugin(ScrollTrigger);

  const smoothstep = (edge0, edge1, x) => {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };

  let cursorX = 0;
  let cursorY = 0;
  const finePointer = window.matchMedia('(pointer: fine)');
  if (finePointer.matches) {
    opticalStage.addEventListener('mousemove', (e) => {
      const rect = opticalStage.getBoundingClientRect();
      cursorX = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
      cursorY = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    });
    opticalStage.addEventListener('mouseleave', () => {
      cursorX = 0;
      cursorY = 0;
    });
  }

  function applyBeat(el, opacity, yPx, interactive) {
    if (!el) return;
    el.style.opacity = opacity.toFixed(3);
    el.style.transform = `translate3d(0, ${yPx.toFixed(1)}px, 0)`;
    el.style.pointerEvents = interactive ? 'auto' : 'none';
  }

  function renderSceneOne(p) {
    // Timeline spans 0..1 across Scene 1 scroll:
    // 0.00-0.22: Opening Thesis (both hemispheres visible)
    // 0.22-0.55: Club President rack focus forward
    // 0.55-1.00: Vice President rack focus cross-handoff
    const introExit = smoothstep(0.14, 0.32, p);
    const presEnter = smoothstep(0.20, 0.36, p);
    const presExit = smoothstep(0.50, 0.66, p);
    const vpEnter = smoothstep(0.56, 0.72, p);

    const introOpacity = 1 - introExit;
    const presOpacity = presEnter * (1 - presExit);
    const vpOpacity = vpEnter;

    applyBeat(beatIntro, introOpacity, -introExit * 34, introOpacity > 0.3);
    applyBeat(beatPres, presOpacity, (1 - presEnter) * 28 - presExit * 28, presOpacity > 0.3);
    applyBeat(beatVp, vpOpacity, (1 - vpEnter) * 28, vpOpacity > 0.3);

    // Rack-focus optical weighting between President & Vice President planes
    const presFocus = smoothstep(0.16, 0.40, p) * (1 - smoothstep(0.50, 0.68, p));
    const vpFocus = smoothstep(0.52, 0.74, p);
    const baseState = 1 - smoothstep(0.14, 0.30, p);

    const vel = Math.max(-8, Math.min(8, (window.__lenisVelocity || 0) * 0.14));
    const gx = cursorX * 14;
    const gy = cursorY * 14;

    const presScale = 0.94 + baseState * 0.04 + presFocus * 0.1 - vpFocus * 0.08;
    const presOp = 0.44 + baseState * 0.56 + presFocus * 0.56;
    const presX = presFocus * 44 - vpFocus * 16 + gx * 0.7;
    const presY = baseState * -2 + presFocus * 8 + vpFocus * 14 + vel + gy * 0.7;
    const presRot = -1.5 + presFocus * 1.5 - vpFocus * 2.5 + cursorX * 3.5;

    const vpScale = 0.9 + vpFocus * 0.14 - presFocus * 0.04;
    const vpOp = 0.76 * baseState + 0.26 * presFocus + 0.76 * vpFocus + 0.24;
    const vpX = presFocus * 12 - vpFocus * 44 - gx * 0.55;
    const vpY = baseState * 4 + presFocus * 12 - vpFocus * 10 - vel * 0.6 - gy * 0.55;
    const vpRot = 1.5 - vpFocus * 1.5 + presFocus * 1.5 - cursorX * 3.5;

    planePres.style.transform = `translate3d(${presX.toFixed(1)}px, ${presY.toFixed(1)}px, 0) scale(${presScale.toFixed(3)}) rotate(${presRot.toFixed(2)}deg)`;
    planePres.style.opacity = Math.min(1, presOp).toFixed(3);
    planePres.style.zIndex = vpFocus > 0.45 ? '3' : '5';

    planeVp.style.transform = `translate3d(${vpX.toFixed(1)}px, ${vpY.toFixed(1)}px, 0) scale(${vpScale.toFixed(3)}) rotate(${vpRot.toFixed(2)}deg)`;
    planeVp.style.opacity = Math.min(1, vpOp).toFixed(3);
    planeVp.style.zIndex = vpFocus > 0.45 ? '5' : '3';

    if (midSeal) {
      midSeal.style.transform = `translate(-50%, -50%) rotate(${(p * 115).toFixed(1)}deg) scale(${(1 + Math.sin(p * Math.PI) * 0.12).toFixed(3)})`;
    }

    if (arcProgress) {
      const dashTotal = arcProgress.getTotalLength?.() || 560;
      arcProgress.style.strokeDasharray = `${dashTotal.toFixed(1)}`;
      arcProgress.style.strokeDashoffset = (dashTotal * (1 - p)).toFixed(1);
    }

    if (hudChapter && hudFocus) {
      if (p < 0.24) {
        hudChapter.textContent = 'SCENE 01 · OPENING';
        hudFocus.textContent = 'PRESIDENT & VICE PRESIDENT';
      } else if (p < 0.58) {
        hudChapter.textContent = 'BEAT 01A · PRESIDENCY';
        hudFocus.textContent = 'CLUB PRESIDENT IN FOCUS';
      } else {
        hudChapter.textContent = 'BEAT 01B · PRESIDENCY';
        hudFocus.textContent = 'VICE PRESIDENT IN FOCUS';
      }
    }
  }

  const mm = gsap.matchMedia();
  mm.add('(min-width: 769px)', () => {
    const state = { p: 0 };
    renderSceneOne(0);

    const tween = gsap.to(state, {
      p: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: '#team-top',
        pin: '#presidency-stage',
        start: 'top top',
        end: '+=1900',
        scrub: 1.05,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: () => renderSceneOne(state.p),
        onRefresh: () => renderSceneOne(state.p)
      }
    });

    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
      [beatIntro, beatPres, beatVp, planePres, planeVp, midSeal].forEach((el) => {
        if (!el) return;
        el.style.removeProperty('opacity');
        el.style.removeProperty('transform');
        el.style.removeProperty('pointer-events');
        el.style.removeProperty('z-index');
      });
    };
  });

  ScrollTrigger.sort();
  ScrollTrigger.refresh();
})();
