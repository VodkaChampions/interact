/* =====================================================================
   PURE 5-SECTION GALLERY MOTION (/team)
   Synchronizes each gallery room with distinct spatial choreography
   without simulations, modal blockers, or descriptive walls of text.
   ===================================================================== */
(function initializeTeamGallery() {
  const stage = document.getElementById('presidency-stage');
  if (!stage) return;

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(pointer: fine)');

  // Tactile 3D gallery card tilt (Desktop fine pointer)
  if (finePointer.matches && !motionQuery.matches) {
    document.querySelectorAll('.gallery-tilt-card').forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
        const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
        card.style.setProperty('--tilt-rx', `${(-ny * 7).toFixed(2)}deg`);
        card.style.setProperty('--tilt-ry', `${(nx * 7).toFixed(2)}deg`);
      });
      card.addEventListener('mouseleave', () => {
        card.style.setProperty('--tilt-rx', '0deg');
        card.style.setProperty('--tilt-ry', '0deg');
      });
    });
  }

  if (!window.gsap || !window.ScrollTrigger || motionQuery.matches) return;
  gsap.registerPlugin(ScrollTrigger);

  const smoothstep = (edge0, edge1, x) => {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };

  // -------------------------------------------------------------------
  // ROOM 01: PRESIDENT & VICE PRESIDENT RACK-FOCUS
  // -------------------------------------------------------------------
  const opticalStage = document.getElementById('presidency-optical-stage');
  const beatIntro = document.getElementById('beat-intro');
  const beatPres = document.getElementById('beat-president');
  const beatVp = document.getElementById('beat-vice-president');
  const planePres = document.getElementById('plane-president');
  const planeVp = document.getElementById('plane-vice-president');
  const midSeal = document.getElementById('presidency-mid-seal');
  const hudChapter = document.getElementById('optical-hud-chapter');
  const hudFocus = document.getElementById('optical-hud-focus');

  let cursorX = 0;
  let cursorY = 0;
  if (opticalStage && finePointer.matches) {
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

  function applyBeat(el, opacity, yPx) {
    if (!el) return;
    el.style.opacity = opacity.toFixed(3);
    el.style.transform = `translate3d(0, ${yPx.toFixed(1)}px, 0)`;
    el.style.pointerEvents = opacity > 0.3 ? 'auto' : 'none';
  }

  function renderPresidencyScene(p) {
    if (!planePres || !planeVp) return;
    const introExit = smoothstep(0.14, 0.32, p);
    const presEnter = smoothstep(0.20, 0.36, p);
    const presExit = smoothstep(0.50, 0.66, p);
    const vpEnter = smoothstep(0.56, 0.72, p);

    applyBeat(beatIntro, 1 - introExit, -introExit * 32);
    applyBeat(beatPres, presEnter * (1 - presExit), (1 - presEnter) * 26 - presExit * 26);
    applyBeat(beatVp, vpEnter, (1 - vpEnter) * 26);

    const presFocus = smoothstep(0.16, 0.40, p) * (1 - smoothstep(0.50, 0.68, p));
    const vpFocus = smoothstep(0.52, 0.74, p);
    const baseState = 1 - smoothstep(0.14, 0.30, p);
    const vel = Math.max(-7, Math.min(7, (window.__lenisVelocity || 0) * 0.14));

    const presScale = 0.96 + baseState * 0.04 + presFocus * 0.1 - vpFocus * 0.1;
    const presOp = 0.34 + baseState * 0.66 + presFocus * 0.66;
    const presBlur = Math.max(0, vpFocus * 2.2);
    const presX = presFocus * 64 - vpFocus * 18 + cursorX * 12;
    const presY = baseState * -2 + presFocus * 10 + vpFocus * 12 + vel + cursorY * 10;
    const presRot = -1.6 + presFocus * 1.6 - vpFocus * 2.6 + cursorX * 3.5;

    const vpScale = 0.94 + baseState * 0.04 + vpFocus * 0.12 - presFocus * 0.09;
    const vpOp = 0.72 * baseState + 0.16 * presFocus + 0.82 * vpFocus + 0.18;
    const vpBlur = Math.max(0, presFocus * 2.2);
    const vpX = presFocus * 16 - vpFocus * 64 - cursorX * 10;
    const vpY = baseState * 4 + presFocus * 12 - vpFocus * 12 - vel * 0.6 - cursorY * 9;
    const vpRot = 1.6 - vpFocus * 1.6 + presFocus * 1.6 - cursorX * 3.5;

    planePres.style.transform = `translate3d(${presX.toFixed(1)}px, ${presY.toFixed(1)}px, 0) scale(${presScale.toFixed(3)}) rotate(${presRot.toFixed(2)}deg)`;
    planePres.style.opacity = Math.min(1, presOp).toFixed(3);
    planePres.style.filter = presBlur > 0.1 ? `blur(${presBlur.toFixed(2)}px)` : 'none';
    planePres.style.zIndex = vpFocus > 0.45 ? '3' : '5';

    planeVp.style.transform = `translate3d(${vpX.toFixed(1)}px, ${vpY.toFixed(1)}px, 0) scale(${vpScale.toFixed(3)}) rotate(${vpRot.toFixed(2)}deg)`;
    planeVp.style.opacity = Math.min(1, vpOp).toFixed(3);
    planeVp.style.filter = vpBlur > 0.1 ? `blur(${vpBlur.toFixed(2)}px)` : 'none';
    planeVp.style.zIndex = vpFocus > 0.45 ? '5' : '3';

    if (midSeal) {
      midSeal.style.transform = `translate(-50%, -50%) rotate(${(p * 115).toFixed(1)}deg)`;
    }

    if (hudChapter && hudFocus) {
      if (p < 0.24) {
        hudChapter.textContent = 'ROOM 01 · PRESIDENCY';
        hudFocus.textContent = 'PRESIDENT & VICE PRESIDENT';
      } else if (p < 0.58) {
        hudChapter.textContent = 'FRAME 01A · PRESIDENCY';
        hudFocus.textContent = 'CLUB PRESIDENT';
      } else {
        hudChapter.textContent = 'FRAME 01B · PRESIDENCY';
        hudFocus.textContent = 'VICE PRESIDENT';
      }
    }
  }

  // Desktop scroll choreography across Rooms 01–05
  const mm = gsap.matchMedia();
  mm.add('(min-width: 769px)', () => {
    const s1State = { p: 0 };
    renderPresidencyScene(0);

    const s1Tween = gsap.to(s1State, {
      p: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: '#team-top',
        pin: '#presidency-stage',
        start: 'top top',
        end: '+=1650',
        scrub: 1.05,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: () => renderPresidencyScene(s1State.p),
        onRefresh: () => renderPresidencyScene(s1State.p)
      }
    });

    // Room 02: Unpinned Kinetic Parting Wings + Expanding Solo Gallery Monument
    const pdLeftWing = document.getElementById('pd-wing-left');
    const pdRightWing = document.getElementById('pd-wing-right');
    const pdMonument = document.getElementById('pd-monument-card');
    const pdIris = document.getElementById('pd-iris-frame');
    if (pdLeftWing && pdRightWing && pdMonument) {
      const pdState = { p: 0 };
      const renderDirector = (p) => {
        const arc = Math.sin(p * Math.PI);
        const spread = -16 + p * 68;
        pdLeftWing.style.transform = `translate3d(${(-spread).toFixed(1)}px, 0, 0)`;
        pdRightWing.style.transform = `translate3d(${spread.toFixed(1)}px, 0, 0)`;
        const wingOpacity = 0.28 + arc * 0.72;
        pdLeftWing.style.opacity = wingOpacity.toFixed(3);
        pdRightWing.style.opacity = wingOpacity.toFixed(3);

        const cardScale = 0.86 + arc * 0.2;
        const cardLift = (0.5 - p) * 36;
        pdMonument.style.transform = `translate3d(0, ${cardLift.toFixed(1)}px, 0) scale(${cardScale.toFixed(3)}) perspective(1000px) rotateX(var(--tilt-rx, 0deg)) rotateY(var(--tilt-ry, 0deg))`;

        if (pdIris) {
          const insetAmt = Math.max(0, (1 - arc) * 7).toFixed(2);
          const cornerLarge = Math.round(68 + (1 - arc) * 52);
          pdIris.style.clipPath = `inset(${insetAmt}% 0% ${insetAmt}% 0% round 22px ${cornerLarge}px 22px ${cornerLarge}px)`;
        }
      };
      renderDirector(0.5);
      gsap.to(pdState, {
        p: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: '#scene-projects-director',
          start: 'top 92%',
          end: 'bottom 12%',
          scrub: 0.75,
          onUpdate: () => renderDirector(pdState.p),
          onRefresh: () => renderDirector(pdState.p)
        }
      });
    }

    // Room 03: Secretary & Vice Secretary Open Folio Convergence
    const folioLeft = document.getElementById('folio-card-0');
    const folioRight = document.getElementById('folio-card-1');
    if (folioLeft && folioRight) {
      gsap.fromTo(
        folioLeft,
        { x: -38, y: 36, rotation: -3.2 },
        {
          x: 0,
          y: -26,
          rotation: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: '#scene-secretariat',
            start: 'top 90%',
            end: 'bottom 15%',
            scrub: 0.85
          }
        }
      );
      gsap.fromTo(
        folioRight,
        { x: 38, y: -22, rotation: 3.2 },
        {
          x: 0,
          y: 34,
          rotation: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: '#scene-secretariat',
            start: 'top 90%',
            end: 'bottom 15%',
            scrub: 0.85
          }
        }
      );
    }

    // Room 04: Open-White Web Directors Overlapping Typography & Staggered Depth
    const webOverlapLeft = document.getElementById('web-overlap-left');
    const webOverlapRight = document.getElementById('web-overlap-right');
    const webStage = document.getElementById('web-exhibition-stage');
    const webReveals = gsap.utils.toArray('[data-web-reveal]');
    const webCards = gsap.utils.toArray('[data-web-card]');

    if (webOverlapLeft && webOverlapRight && webStage) {
      gsap.fromTo(
        webOverlapLeft,
        { x: -44 },
        {
          x: 24,
          ease: 'none',
          scrollTrigger: {
            trigger: webStage,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.75
          }
        }
      );

      gsap.fromTo(
        webOverlapRight,
        { x: 44 },
        {
          x: -24,
          ease: 'none',
          scrollTrigger: {
            trigger: webStage,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.75
          }
        }
      );
    }

    webReveals.forEach((frame) => {
      gsap.fromTo(
        frame,
        { clipPath: 'inset(12% 0% 0% 0% round 14px)', opacity: 0.38 },
        {
          clipPath: 'inset(0% 0% 0% 0% round 14px)',
          opacity: 1,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: frame,
            start: 'top 88%',
            toggleActions: 'play none none reverse'
          }
        }
      );
    });

    webCards.forEach((card, idx) => {
      gsap.fromTo(
        card,
        { y: idx % 2 === 0 ? 28 : -16 },
        {
          y: idx % 2 === 0 ? -18 : 26,
          ease: 'none',
          scrollTrigger: {
            trigger: '#scene-web-directors',
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.85
          }
        }
      );
    });

    // Room 05A: Video Editors Opposing Ribbons, Iris Cutaways & Track Glide
    const videoRibbonTop = document.getElementById('video-ribbon-top');
    const videoRibbonBottom = document.getElementById('video-ribbon-bottom');
    const videoTrack = document.getElementById('video-strip-track');
    const videoIrises = gsap.utils.toArray('[data-video-iris]');
    const videoCards = gsap.utils.toArray('[data-video-card]');

    if (videoRibbonTop && videoRibbonBottom) {
      gsap.fromTo(
        videoRibbonTop,
        { x: 0 },
        {
          x: -170,
          ease: 'none',
          scrollTrigger: {
            trigger: '#video-gallery-block',
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.7
          }
        }
      );
      gsap.fromTo(
        videoRibbonBottom,
        { x: -170 },
        {
          x: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: '#video-gallery-block',
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.7
          }
        }
      );
    }

    if (videoTrack) {
      gsap.fromTo(
        videoTrack,
        { x: 32 },
        {
          x: -32,
          ease: 'none',
          scrollTrigger: {
            trigger: '#video-gallery-block',
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.85
          }
        }
      );
    }

    videoIrises.forEach((iris) => {
      gsap.fromTo(
        iris,
        { clipPath: 'inset(15% 0% 15% 0% round 16px)' },
        {
          clipPath: 'inset(0% 0% 0% 0% round 16px)',
          ease: 'none',
          scrollTrigger: {
            trigger: '#video-gallery-block',
            start: 'top 86%',
            end: 'center 52%',
            scrub: 0.7
          }
        }
      );
    });

    videoCards.forEach((card, idx) => {
      gsap.fromTo(
        card,
        { y: idx % 2 === 0 ? -12 : 16 },
        {
          y: idx % 2 === 0 ? 16 : -12,
          ease: 'none',
          scrollTrigger: {
            trigger: '#video-gallery-block',
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.85
          }
        }
      );
    });

    // Room 05B: Graphic Designers Editorial Lookbook Reveal & Asymmetric Depth
    const lookbookCurtains = gsap.utils.toArray('[data-lookbook-curtain]');
    const designCards = gsap.utils.toArray('[data-design-card]');

    lookbookCurtains.forEach((curtain) => {
      const inner = curtain.firstElementChild;
      gsap.fromTo(
        curtain,
        { clipPath: 'inset(16% 0% 0% 0% round 2px)', opacity: 0.35 },
        {
          clipPath: 'inset(0% 0% 0% 0% round 2px)',
          opacity: 1,
          duration: 0.95,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: curtain,
            start: 'top 88%',
            toggleActions: 'play none none reverse'
          }
        }
      );

      if (inner) {
        gsap.fromTo(
          inner,
          { scale: 1.07 },
          {
            scale: 1,
            duration: 1.05,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: curtain,
              start: 'top 88%',
              toggleActions: 'play none none reverse'
            }
          }
        );
      }
    });

    designCards.forEach((card, idx) => {
      gsap.fromTo(
        card,
        { y: idx % 2 === 0 ? 26 : -14 },
        {
          y: idx % 2 === 0 ? -16 : 28,
          ease: 'none',
          scrollTrigger: {
            trigger: '#design-arch-block',
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.85
          }
        }
      );
    });

    return () => {
      s1Tween.scrollTrigger?.kill();
      s1Tween.kill();
      [
        beatIntro, beatPres, beatVp, planePres, planeVp, midSeal,
        pdLeftWing, pdRightWing, pdMonument, pdIris,
        webOverlapLeft, webOverlapRight,
        ...webReveals, ...webCards, ...lookbookCurtains, ...designCards
      ].forEach((el) => {
        if (!el) return;
        el.style.removeProperty('opacity');
        el.style.removeProperty('transform');
        el.style.removeProperty('filter');
        el.style.removeProperty('clip-path');
        el.style.removeProperty('pointer-events');
        el.style.removeProperty('z-index');
      });
    };
  });

  ScrollTrigger.sort();
  ScrollTrigger.refresh();
  window.addEventListener('load', () => {
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
  });
})();
