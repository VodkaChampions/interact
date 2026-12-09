// Global scroll velocity bridge for WebGL shaders
window.__lenisVelocity = 0;

// =====================================================================
// 1. EXACT PRESERVED ORIGINAL INTRO
// =====================================================================
function initializeIntro(motionPreference) {
  const introTrack = document.getElementById('intro-track');
  const viewport = document.getElementById('viewport');
  const canvas = document.getElementById('gl');
  if (!introTrack || !viewport || !canvas) return;
  const mobileLayout = window.matchMedia('(max-width: 768px)');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const introEnd = 0.22;
  let width = 0;
  let height = 0;
  let worldPerPixel = 0;
  let travelDistance = 0;
  let introTimeline;
  let introVisible = true;
  let animationFrame = 0;
  let targetProgress = 0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
  camera.position.z = 6;

  const visibleHeight = 2 * 6 * Math.tan((20 * Math.PI) / 180);
  const wheelState = { x: 0, y: 0, radius: 0, rotation: 0, opacity: 0, reveal: 0, tilt: 0 };
  const scrollState = { progress: 0 };

  scene.add(new THREE.AmbientLight(0xfff3e6, 0.85));

  const keyLight = new THREE.PointLight(0xffffff, 1.4);
  keyLight.position.set(4, 3, 4);
  scene.add(keyLight);

  const fillLight = new THREE.PointLight(0x2563eb, 2.2);
  fillLight.position.set(-3, -2, 3);
  scene.add(fillLight);

  const textureLoader = new THREE.TextureLoader();
  const emblemTexture = textureLoader.load('/static/rotary_wheel_emblem.png');
  emblemTexture.anisotropy = renderer.capabilities ? renderer.capabilities.getMaxAnisotropy() : 4;

  const teethCount = 24;
  const step = (Math.PI * 2) / teethCount;
  const gearShape = new THREE.Shape();
  const crownWidth = 0.16 * step;
  const valleyWidth = 0.36 * step;
  const tipRadius = 0.97;
  const valleyRadius = 0.835;

  for (let i = 0; i < teethCount; i++) {
    const mid = i * step;
    const a0 = mid - crownWidth;
    const a1 = mid + crownWidth;
    const a2 = mid + valleyWidth;
    const a3 = mid + step - valleyWidth;

    if (i === 0) {
      gearShape.moveTo(Math.cos(a0) * tipRadius, Math.sin(a0) * tipRadius);
    } else {
      gearShape.lineTo(Math.cos(a0) * tipRadius, Math.sin(a0) * tipRadius);
    }
    gearShape.lineTo(Math.cos(a1) * tipRadius, Math.sin(a1) * tipRadius);
    gearShape.lineTo(Math.cos(a2) * valleyRadius, Math.sin(a2) * valleyRadius);
    gearShape.lineTo(Math.cos(a3) * valleyRadius, Math.sin(a3) * valleyRadius);
  }
  gearShape.closePath();

  const hubRadius = 0.23;
  const rimRadius = 0.64;

  function createSpokeWindow(centerAngle, spanAngle) {
    const spoke = new THREE.Path();
    const half = spanAngle / 2;
    spoke.absarc(0, 0, rimRadius, centerAngle - half, centerAngle + half, false);
    spoke.absarc(0, 0, hubRadius, centerAngle + half, centerAngle - half, true);
    spoke.closePath();
    return spoke;
  }

  for (let i = 0; i < 6; i++) {
    gearShape.holes.push(createSpokeWindow(i * (Math.PI / 3), 0.70));
  }

  const hubHole = new THREE.Path();
  const axleRadius = 0.12;
  const keywayWidth = 0.035;
  const keywayHeight = 0.175;
  const keywayAngle = Math.asin(keywayWidth / axleRadius);

  hubHole.absarc(0, 0, axleRadius, Math.PI / 2 + keywayAngle, Math.PI * 2.5 - keywayAngle, false);
  hubHole.lineTo(keywayWidth, keywayHeight);
  hubHole.lineTo(-keywayWidth, keywayHeight);
  hubHole.closePath();
  gearShape.holes.push(hubHole);

  const gearGeometry = new THREE.ExtrudeGeometry(gearShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 3,
    curveSegments: 36
  });
  gearGeometry.translate(0, 0, -0.06);

  const gearMaterial = new THREE.MeshStandardMaterial({
    color: 0x1296cc,
    metalness: 0.72,
    roughness: 0.22,
    transparent: true,
    opacity: 0
  });

  const wheelGroup = new THREE.Group();
  wheelGroup.add(new THREE.Mesh(gearGeometry, gearMaterial));

  const wireframeEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(gearGeometry, 32),
    new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 })
  );
  wheelGroup.add(wireframeEdges);

  const emblemGeometry = new THREE.PlaneGeometry(2.0, 2.0);
  const emblemMatFront = new THREE.MeshStandardMaterial({
    map: emblemTexture,
    transparent: true,
    alphaTest: 0.02,
    roughness: 0.32,
    metalness: 0.45,
    opacity: 0,
    side: THREE.FrontSide
  });

  const emblemMeshFront = new THREE.Mesh(emblemGeometry, emblemMatFront);
  emblemMeshFront.position.z = 0.062;
  wheelGroup.add(emblemMeshFront);

  const emblemMatBack = new THREE.MeshStandardMaterial({
    map: emblemTexture,
    transparent: true,
    alphaTest: 0.02,
    roughness: 0.32,
    metalness: 0.45,
    opacity: 0,
    side: THREE.FrontSide
  });

  const emblemMeshBack = new THREE.Mesh(emblemGeometry, emblemMatBack);
  emblemMeshBack.position.z = -0.062;
  emblemMeshBack.rotation.y = Math.PI;
  wheelGroup.add(emblemMeshBack);

  const ringMaterial = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uT: { value: 0 }, uR: { value: 0 }, uO: { value: 1 } },
    vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float uT;uniform float uR;uniform float uO;varying vec2 vP;void main(){float r=length(vP);float edge=.24+uR*.5;float m=1.-smoothstep(edge-.02,edge+.03,r);vec2 g=abs(fract(vP*16.)-.5);float line=smoothstep(.45,.5,max(g.x,g.y));float sheen=sin((vP.x+vP.y)*7.-uT*1.6)*.5+.5;vec3 base=mix(vec3(.06,.45,.82),vec3(.12,.65,1.),clamp((r-.2)*1.6,0.,1.));vec3 col=base*(.6+.4*sheen)+line*vec3(.65,.88,1.)*.35;float front=exp(-pow((r-edge)*38.,2.));col+=front*vec3(.95,.98,1.);gl_FragColor=vec4(col,m*.95*uO);}'
  });

  const ringGeometry = new THREE.RingGeometry(0.84, 1.02, 48);
  const ringMesh = new THREE.Mesh(ringGeometry, ringMaterial);
  ringMesh.position.z = 0.064;
  wheelGroup.add(ringMesh);
  scene.add(wheelGroup);

  const clock = new THREE.Clock();

  function loop() {
    const elapsed = clock.getElapsedTime();

    wheelGroup.scale.setScalar(Math.max(wheelState.radius, 0.001) * worldPerPixel);
    wheelGroup.position.set((wheelState.x - width / 2) * worldPerPixel, -(wheelState.y - height / 2) * worldPerPixel, 0);
    wheelGroup.rotation.set(0, 0, wheelState.rotation);

    gearMaterial.opacity = wheelState.opacity;
    emblemMatFront.opacity = wheelState.opacity;
    emblemMatBack.opacity = wheelState.opacity;
    wireframeEdges.material.opacity = wheelState.opacity * 0.55;
    ringMaterial.uniforms.uO.value = wheelState.opacity;
    wheelGroup.visible = wheelState.opacity > 0.005;

    ringMaterial.uniforms.uR.value = wheelState.reveal;
    ringMaterial.uniforms.uT.value = elapsed;

    renderer.render(scene, camera);
    animationFrame = requestAnimationFrame(loop);
  }

  function syncRendering() {
    if (introVisible && introTrack.classList.contains('has-animated-intro')) {
      animationFrame ||= requestAnimationFrame(loop);
    } else {
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
    }
  }

  const lockup = document.getElementById('lockup');
  const mark = document.querySelector('.mark');
  const t1 = document.getElementById('t1');
  const txt = document.querySelector('.txt');
  const hero = document.getElementById('hero');
  const hint = document.getElementById('hint');
  const barFill = document.querySelector('#bar i');
  const titleLetters = Array.from(t1.textContent, letter => {
    const slot = document.createElement('span');
    slot.className = 't1-char-slot';
    const inner = document.createElement('span');
    inner.className = 't1-char-inner';
    inner.textContent = letter === ' ' ? '\u00A0' : letter;
    slot.appendChild(inner);
    return inner;
  });
  t1.replaceChildren(...titleLetters.map(inner => inner.parentElement));
  const subtitles = lockup.querySelectorAll('.t2, .t3');

  const initialMark = { x: 0, y: 0, radius: 0 };
  let heroWheelRadius = 0;
  let lockupTextWidth = 0;

  function sizeRenderer() {
    width = viewport.clientWidth;
    height = viewport.clientHeight;
    travelDistance = introTrack.clientHeight - height;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    worldPerPixel = visibleHeight / height;

    for (const property of ['left', 'top', 'transform']) {
      lockup.style.removeProperty(property);
    }
    mark.style.removeProperty('width');
    const rect = mark.getBoundingClientRect();
    const viewportRect = viewport.getBoundingClientRect();
    initialMark.x = rect.left - viewportRect.left + rect.width / 2;
    initialMark.y = rect.top - viewportRect.top + rect.height / 2;
    initialMark.radius = rect.width / 2;
    heroWheelRadius = Math.min(height * 0.44, width * 0.48);
    lockupTextWidth = txt.offsetWidth;
  }

  function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
  }

  function updateScene() {
    const progress = scrollState.progress;
    const introProgress = progress / introEnd;
    const moveProg = easeInOut(Math.min(1, introProgress / 0.8));
    if (mobileLayout.matches) {
      const lockUpShift = moveProg * (height * 0.38);
      const lockScale = 1 - 0.22 * moveProg;
      const mobOp = Math.max(0, 1 - moveProg * 1.6);

      lockup.style.left = '50%';
      lockup.style.top = `${height / 2 - lockUpShift}px`;
      lockup.style.transform = `translate(-50%, -50%) scale(${lockScale})`;
      lockup.style.opacity = mobOp;

      mark.style.width = `${initialMark.radius * 2}px`;
      mark.style.opacity = 1;

      const rc = mark.getBoundingClientRect();
      const viewportRect = viewport.getBoundingClientRect();
      wheelState.x = rc.left - viewportRect.left + rc.width / 2;
      wheelState.y = rc.top - viewportRect.top + rc.height / 2;
      wheelState.radius = rc.width / 2;
      wheelState.rotation = (Math.PI * 2) * Math.min(1, introProgress);
      wheelState.opacity = mobOp;
      wheelState.tilt = 0;
      wheelState.reveal = 0;
    } else {
      wheelState.x = initialMark.x + (0 - initialMark.x) * moveProg;
      wheelState.y = initialMark.y + (height / 2 - initialMark.y) * moveProg;
      wheelState.radius = initialMark.radius + (heroWheelRadius - initialMark.radius) * moveProg;
      wheelState.rotation = (Math.PI * 2 + Math.PI * 11 / 6) * Math.min(1, introProgress);
      wheelState.reveal = Math.min(1, Math.max(0, (introProgress - 0.4) / 0.6));
      wheelState.tilt = Math.min(1, Math.max(0, (introProgress - 0.6) / 0.4));
      const cornerFade = easeInOut(Math.min(1, Math.max(0, (introProgress - 0.35) / 0.4)));
      wheelState.opacity = 1 - cornerFade;

      const lockX = (width / 2) + (width * 0.94 - lockupTextWidth - (width / 2)) * moveProg;
      const lockY = (height / 2) + (height * 0.14 - (height / 2)) * moveProg;
      const lockScale = 1 - 0.42 * moveProg;
      const lockShift = -50 * (1 - moveProg);
      lockup.style.left = `${lockX}px`;
      lockup.style.top = `${lockY}px`;
      lockup.style.transform = `translate(${lockShift}%, ${lockShift}%) scale(${lockScale})`;
      lockup.style.opacity = 1;

      const markFade = Math.min(1, introProgress / 0.6);
      mark.style.width = `${initialMark.radius * 2 * (1 - markFade)}px`;
      mark.style.opacity = 1 - markFade;
    }

    hero.inert = introProgress <= 0.45;
    if (!hero.inert) {
      const heroProg = Math.min(1, Math.max(0, (introProgress - 0.45) / 0.55));
      const easedHero = easeInOut(heroProg);
      hero.style.opacity = Math.min(1, heroProg * 1.18);
      hero.style.transform = `translateY(${(1 - easedHero) * 28 - 50}%)`;
      hero.style.setProperty('--hero-p', easedHero.toFixed(4));
    } else {
      hero.style.opacity = 0;
      hero.style.transform = 'translateY(calc(-50% + 28px))';
      hero.style.setProperty('--hero-p', '0');
    }

    hint.style.opacity = introProgress > 0.05 ? Math.max(0, 1 - introProgress * 8) : 1;
    barFill.style.transform = `scaleY(${progress})`;
  }

  function readProgress() {
    return travelDistance > 0
      ? Math.min(1, Math.max(0, window.scrollY / travelDistance)) * introEnd
      : 0;
  }

  function scrub() {
    if (!introTrack.classList.contains('has-animated-intro')) return;
    if (introTimeline?.isActive()) introTimeline.progress(1);

    const progress = readProgress();
    if (progress === targetProgress) return;
    targetProgress = progress;
    gsap.killTweensOf(hint);
    gsap.to(scrollState, {
      progress,
      duration: 0.85,
      ease: 'power3.out',
      overwrite: true,
      onUpdate: updateScene
    });
  }

  function resizeIntro() {
    if (!introTrack.classList.contains('has-animated-intro')) return;
    if (introTimeline?.isActive()) introTimeline.progress(1);
    gsap.killTweensOf(scrollState);
    sizeRenderer();
    targetProgress = scrollState.progress = readProgress();
    updateScene();
  }

  function enableIntro(playEntrance) {
    if (renderer.getContext().isContextLost()) return;
    document.documentElement.classList.add('has-motion');
    introTrack.classList.add('has-animated-intro');
    sizeRenderer();
    targetProgress = scrollState.progress = readProgress();
    updateScene();

    if (playEntrance && targetProgress === 0) {
      wheelState.radius = initialMark.radius * 0.42;
      wheelState.rotation = -1.35;
      wheelState.opacity = 0;
      hint.style.opacity = 0;

      introTimeline = gsap.timeline({
        onComplete: () => gsap.to(hint, { opacity: 1, duration: 0.45, ease: 'power2.out' })
      });
      introTimeline
        .fromTo(
          titleLetters,
          { yPercent: 110, rotateZ: 3, opacity: 0 },
          { yPercent: 0, rotateZ: 0, opacity: 1, duration: 0.48, stagger: 0.068, ease: 'power3.out' },
          0
        )
        .fromTo(
          subtitles,
          { y: 12, opacity: 0, clipPath: 'inset(0 0 100% 0)' },
          { y: 0, opacity: 1, clipPath: 'inset(0 0 0% 0)', duration: 0.44, stagger: 0.08, ease: 'power3.out' },
          0.5
        )
        .to(
          wheelState,
          { opacity: 1, radius: initialMark.radius, rotation: 0, duration: 0.78, ease: 'power3.out' },
          0.62
        );
    }

    introTrack.classList.add('is-intro-ready');
    syncRendering();
  }

  const observer = new IntersectionObserver(([entry]) => {
    introVisible = entry.isIntersecting;
    syncRendering();
  });
  observer.observe(viewport);

  let resizeTimer;
  window.addEventListener('scroll', scrub, { passive: true });
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resizeIntro, 150);
  });

  function disableIntro() {
    document.documentElement.classList.remove('has-motion');
    if (!introTrack.classList.contains('has-animated-intro')) return;
    introTimeline?.kill();
    gsap.killTweensOf([scrollState, hint]);
    gsap.set([...titleLetters, ...subtitles], { clearProps: 'opacity,transform,clipPath' });
    for (const element of [lockup, mark, hero]) element.removeAttribute('style');
    hero.inert = false;
    introTrack.classList.remove('has-animated-intro', 'is-intro-ready');
    syncRendering();
  }

  motionPreference.addEventListener('change', event => {
    if (event.matches) {
      disableIntro();
    } else {
      enableIntro(false);
    }
  });
  canvas.addEventListener('webglcontextlost', disableIntro);
  canvas.addEventListener('webglcontextrestored', () => {
    if (!motionPreference.matches) enableIntro(false);
  });

  enableIntro(true);
  document.fonts?.ready.then(() => {
    if (introTimeline?.isActive()) {
      sizeRenderer();
      wheelState.x = initialMark.x;
      wheelState.y = initialMark.y;
      return;
    }
    resizeIntro();
  });
}

// =====================================================================
// 2. LUSION-INSPIRED WEBGL FLUID SIMULATION CANVAS (#fluid-bg)
// =====================================================================
function initializeFluidBackground(motionPreference) {
  const canvas = document.getElementById('fluid-bg');
  const introTrack = document.getElementById('intro-track');
  if (!canvas || !window.THREE || motionPreference.matches) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  } catch {
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  const gl = renderer.getContext();
  const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const quadScene = new THREE.Scene();

  // Check if float/half-float FBOs are renderable on this GPU/driver
  function createPingPong(w, h) {
    const type = renderer.capabilities.isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const opts = {
      type,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false
    };
    const rt1 = new THREE.WebGLRenderTarget(w, h, opts);
    const rt2 = new THREE.WebGLRenderTarget(w, h, opts);
    renderer.setRenderTarget(rt1);
    const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    renderer.setRenderTarget(null);
    if (!complete) {
      rt1.dispose();
      rt2.dispose();
      return null;
    }
    return {
      read: rt1,
      write: rt2,
      swap() {
        const tmp = this.read;
        this.read = this.write;
        this.write = tmp;
      },
      resize(nw, nh) {
        this.read.setSize(nw, nh);
        this.write.setSize(nw, nh);
      }
    };
  }

  const simW = Math.max(128, Math.floor(window.innerWidth / 4));
  const simH = Math.max(128, Math.floor(window.innerHeight / 4));
  const velFBO = renderer.capabilities.isWebGL2 ? createPingPong(simW, simH) : null;
  const dyeFBO = velFBO ? createPingPong(simW, simH) : null;
  const usePingPong = Boolean(velFBO && dyeFBO);

  const baseVert = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position,1.0);}';

  // Pointer & velocity state (zero-allocation in loop)
  const pointer = { x: 0.5, y: 0.5, prevX: 0.5, prevY: 0.5, dx: 0, dy: 0, moved: false };
  const scalarRipple = new THREE.Vector3(1.0, 1.0, 1.0);

  window.addEventListener('pointermove', (e) => {
    const nx = e.clientX / window.innerWidth;
    const ny = 1.0 - e.clientY / window.innerHeight;
    pointer.dx = (nx - pointer.x) * 14.0;
    pointer.dy = (ny - pointer.y) * 14.0;
    pointer.x = nx;
    pointer.y = ny;
    pointer.moved = true;
  }, { passive: true });

  // Shader passes
  let splatMat, advectMat, curlMat, displayMat, fallbackMat;
  const mesh = new THREE.Mesh(quadGeo, null);
  quadScene.add(mesh);

  const curlGLSL = `
    vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
    vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
    vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
    vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
    float snoise(vec3 v){
      const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
      vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
      vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
      vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
      i=mod289(i);
      vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
      float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
      vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
      vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);
      vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
      vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));
      vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
      vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
      vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
      p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
      vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
      return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
    }
  `;

  if (usePingPong) {
    splatMat = new THREE.ShaderMaterial({
      uniforms: {
        uTarget: { value: null },
        uPoint: { value: new THREE.Vector2(0.5, 0.5) },
        uValue: { value: new THREE.Vector3() },
        uRadius: { value: 0.004 },
        uAspect: { value: window.innerWidth / window.innerHeight }
      },
      vertexShader: baseVert,
      fragmentShader: `
        uniform sampler2D uTarget;uniform vec2 uPoint;uniform vec3 uValue;uniform float uRadius;uniform float uAspect;
        varying vec2 vUv;
        void main(){
          vec2 p=vUv-uPoint;p.x*=uAspect;
          vec3 splat=exp(-dot(p,p)/uRadius)*uValue;
          vec3 base=texture2D(uTarget,vUv).xyz;
          gl_FragColor=vec4(base+splat,1.0);
        }
      `
    });

    curlMat = new THREE.ShaderMaterial({
      uniforms: {
        uVel: { value: null },
        uTime: { value: 0 },
        uScrollVel: { value: 0 }
      },
      vertexShader: baseVert,
      fragmentShader: `
        uniform sampler2D uVel;uniform float uTime;uniform float uScrollVel;
        varying vec2 vUv;
        ${curlGLSL}
        void main(){
          vec2 v=texture2D(uVel,vUv).xy;
          float n1=snoise(vec3(vUv*2.2,uTime*0.18));
          float n2=snoise(vec3(vUv*2.2+vec2(4.3,1.7),uTime*0.18));
          vec2 curl=vec2(n2,-n1)*0.028;
          v+=curl+vec2(0.0,uScrollVel*0.003);
          gl_FragColor=vec4(clamp(v,-3.0,3.0),0.0,1.0);
        }
      `
    });

    advectMat = new THREE.ShaderMaterial({
      uniforms: {
        uVelocity: { value: null },
        uSource: { value: null },
        uTexel: { value: new THREE.Vector2(1 / simW, 1 / simH) },
        uDt: { value: 0.016 },
        uDissipation: { value: 0.985 }
      },
      vertexShader: baseVert,
      fragmentShader: `
        uniform sampler2D uVelocity;uniform sampler2D uSource;uniform vec2 uTexel;uniform float uDt;uniform float uDissipation;
        varying vec2 vUv;
        void main(){
          vec2 coord=vUv-uDt*texture2D(uVelocity,vUv).xy*uTexel*28.0;
          vec4 res=texture2D(uSource,clamp(coord,0.002,0.998));
          gl_FragColor=res*uDissipation;
        }
      `
    });

    displayMat = new THREE.ShaderMaterial({
      uniforms: {
        uDye: { value: null },
        uVel: { value: null },
        uTexel: { value: new THREE.Vector2(1 / simW, 1 / simH) },
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) }
      },
      vertexShader: baseVert,
      fragmentShader: `
        uniform sampler2D uDye;uniform sampler2D uVel;uniform vec2 uTexel;uniform float uTime;uniform vec2 uResolution;
        varying vec2 vUv;
        ${curlGLSL}
        void main(){
          vec2 stepUv=uTexel*2.8;
          float hC=texture2D(uDye,vUv).r;
          float hL=texture2D(uDye,vUv-vec2(stepUv.x,0.0)).r;
          float hR=texture2D(uDye,vUv+vec2(stepUv.x,0.0)).r;
          float hD=texture2D(uDye,vUv-vec2(0.0,stepUv.y)).r;
          float hU=texture2D(uDye,vUv+vec2(0.0,stepUv.y)).r;
          vec2 vel=texture2D(uVel,vUv).xy;

          // Continuous slow water swell across the white pool
          float n1=snoise(vec3(vUv*2.4,uTime*0.14));
          float n2=snoise(vec3(vUv*4.2+vec2(n1*0.35),uTime*0.20));
          float swellDx=n1*0.38+sin(vUv.x*9.0+uTime*0.55)*0.12;
          float swellDy=n2*0.38+cos(vUv.y*7.5-uTime*0.42)*0.12;

          float dx=(hL-hR)*4.8+vel.x*0.22+swellDx;
          float dy=(hD-hU)*4.8+vel.y*0.22+swellDy;

          vec3 normal=normalize(vec3(dx,dy,0.45));
          vec3 lightDir=normalize(vec3(0.45,0.75,0.8));
          vec3 halfVec=normalize(lightDir+vec3(0.0,0.0,1.0));

          float diff=dot(normal,lightDir);
          float spec=pow(max(dot(normal,halfVec),0.0),14.0);

          // Caustic interference pattern (pure colorless light bands)
          float causticWave=abs(sin((vUv.x*5.0+dx*0.65)*3.14159+uTime*0.35)*cos((vUv.y*4.0+dy*0.65)*3.14159-uTime*0.28));
          float caustic=pow(1.0-causticWave,4.0)*0.22;

          // Subtle refracted architectural grid beneath the water surface
          vec2 refractedPx=(vUv+normal.xy*0.018)*uResolution;
          vec2 gridDist=abs(fract(refractedPx/72.0)-0.5);
          float gridLine=smoothstep(0.475,0.5,max(gridDist.x,gridDist.y))*0.055;

          // Clear water shadow troughs + bright caustic crests on pure white
          float shadow=smoothstep(0.93,0.42,diff)*0.165;
          float wakeBoost=clamp(length(vel)*0.18+hC*0.22,0.0,0.22);

          vec3 baseWhite=vec3(1.0)-vec3(gridLine);
          vec3 waterShadow=vec3(0.835,0.865,0.905);
          vec3 col=mix(baseWhite,waterShadow,clamp(shadow+wakeBoost*0.45,0.0,0.24));
          col=clamp(col+vec3(caustic*0.45+spec*0.35),0.0,1.0);
          gl_FragColor=vec4(col,1.0);
        }
      `
    });
  } else {
    fallbackMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uMouse: { value: new THREE.Vector2(0.5, 0.5) },
        uScrollVel: { value: 0 },
        uAspect: { value: window.innerWidth / window.innerHeight },
        uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) }
      },
      vertexShader: baseVert,
      fragmentShader: `
        uniform float uTime;uniform vec2 uMouse;uniform float uScrollVel;uniform float uAspect;uniform vec2 uResolution;
        varying vec2 vUv;
        ${curlGLSL}
        float waterHeight(vec2 uv,float t){
          vec2 p=uv;p.x*=uAspect;
          vec2 m=uMouse;m.x*=uAspect;
          float n=snoise(vec3(uv*2.2,t*0.14))*0.55;
          float n2=snoise(vec3(uv*3.8+vec2(n*0.45),t*0.20))*0.35;
          float d=length(p-m);
          float ripple=exp(-d*3.4)*sin(d*24.0-t*3.2)*(0.55+clamp(abs(uScrollVel)*0.1,0.0,0.55));
          return n+n2+ripple;
        }
        void main(){
          float e=0.005;
          float hL=waterHeight(vUv-vec2(e,0.0),uTime);
          float hR=waterHeight(vUv+vec2(e,0.0),uTime);
          float hD=waterHeight(vUv-vec2(0.0,e),uTime);
          float hU=waterHeight(vUv+vec2(0.0,e),uTime);
          float dx=(hL-hR)*4.4;
          float dy=(hD-hU)*4.4;
          vec3 normal=normalize(vec3(dx,dy,0.45));
          vec3 lightDir=normalize(vec3(0.45,0.75,0.8));
          vec3 halfVec=normalize(lightDir+vec3(0.0,0.0,1.0));
          float diff=dot(normal,lightDir);
          float spec=pow(max(dot(normal,halfVec),0.0),14.0);
          float causticWave=abs(sin((vUv.x*5.0+dx*0.5)*3.14159+uTime*0.35)*cos((vUv.y*4.0+dy*0.5)*3.14159-uTime*0.28));
          float caustic=pow(1.0-causticWave,4.0)*0.22;
          vec2 refractedPx=(vUv+normal.xy*0.018)*uResolution;
          vec2 gridDist=abs(fract(refractedPx/72.0)-0.5);
          float gridLine=smoothstep(0.475,0.5,max(gridDist.x,gridDist.y))*0.055;
          float shadow=smoothstep(0.94,0.44,diff)*0.165;
          vec3 baseWhite=vec3(1.0)-vec3(gridLine);
          vec3 col=mix(baseWhite,vec3(0.835,0.865,0.905),shadow);
          col=clamp(col+vec3(caustic*0.45+spec*0.35),0.0,1.0);
          gl_FragColor=vec4(col,1.0);
        }
      `
    });
  }

  let isFluidActive = false;
  let fluidRaf = 0;
  const clock = new THREE.Clock();
  let ambientTimer = 0;

  function tickFluid() {
    if (!isFluidActive) {
      fluidRaf = 0;
      return;
    }
    const elapsed = clock.getElapsedTime();
    const scrollVel = window.__lenisVelocity || 0;

    if (usePingPong) {
      // Gentle periodic organic ambient splat so the white fluid never freezes
      ambientTimer += 0.016;
      if (pointer.moved || ambientTimer > 0.65 || Math.abs(scrollVel) > 0.4) {
        const isAmbient = !pointer.moved;
        const sx = isAmbient ? 0.5 + Math.cos(elapsed * 0.45) * 0.36 : pointer.x;
        const sy = isAmbient ? 0.5 + Math.sin(elapsed * 0.34) * 0.32 : pointer.y;
        const vx = isAmbient ? Math.sin(elapsed * 0.85) * 0.75 : pointer.dx * 1.4;
        const vy = isAmbient ? Math.cos(elapsed * 0.72) * 0.75 : pointer.dy * 1.4;

        splatMat.uniforms.uTarget.value = velFBO.read.texture;
        splatMat.uniforms.uPoint.value.set(sx, sy);
        splatMat.uniforms.uValue.value.set(vx, vy, 0);
        splatMat.uniforms.uRadius.value = isAmbient ? 0.018 : 0.008;
        mesh.material = splatMat;
        renderer.setRenderTarget(velFBO.write);
        renderer.render(quadScene, orthoCam);
        velFBO.swap();

        splatMat.uniforms.uTarget.value = dyeFBO.read.texture;
        splatMat.uniforms.uValue.value.copy(scalarRipple).multiplyScalar(isAmbient ? 0.68 : 0.95);
        mesh.material = splatMat;
        renderer.setRenderTarget(dyeFBO.write);
        renderer.render(quadScene, orthoCam);
        dyeFBO.swap();

        pointer.moved = false;
        if (isAmbient) ambientTimer = 0;
      }

      // Curl turbulence pass
      curlMat.uniforms.uVel.value = velFBO.read.texture;
      curlMat.uniforms.uTime.value = elapsed;
      curlMat.uniforms.uScrollVel.value = scrollVel;
      mesh.material = curlMat;
      renderer.setRenderTarget(velFBO.write);
      renderer.render(quadScene, orthoCam);
      velFBO.swap();

      // Advect velocity
      advectMat.uniforms.uVelocity.value = velFBO.read.texture;
      advectMat.uniforms.uSource.value = velFBO.read.texture;
      advectMat.uniforms.uDissipation.value = 0.98;
      mesh.material = advectMat;
      renderer.setRenderTarget(velFBO.write);
      renderer.render(quadScene, orthoCam);
      velFBO.swap();

      // Advect dye
      advectMat.uniforms.uVelocity.value = velFBO.read.texture;
      advectMat.uniforms.uSource.value = dyeFBO.read.texture;
      advectMat.uniforms.uDissipation.value = 0.986;
      mesh.material = advectMat;
      renderer.setRenderTarget(dyeFBO.write);
      renderer.render(quadScene, orthoCam);
      dyeFBO.swap();

      // Display pass onto white canvas
      displayMat.uniforms.uDye.value = dyeFBO.read.texture;
      displayMat.uniforms.uVel.value = velFBO.read.texture;
      displayMat.uniforms.uTime.value = elapsed;
      mesh.material = displayMat;
      renderer.setRenderTarget(null);
      renderer.render(quadScene, orthoCam);
    } else {
      fallbackMat.uniforms.uTime.value = elapsed;
      fallbackMat.uniforms.uMouse.value.set(pointer.x, pointer.y);
      fallbackMat.uniforms.uScrollVel.value = scrollVel;
      mesh.material = fallbackMat;
      renderer.setRenderTarget(null);
      renderer.render(quadScene, orthoCam);
    }

    fluidRaf = requestAnimationFrame(tickFluid);
  }

  function syncFluidActivation() {
    const threshold = introTrack ? introTrack.offsetHeight * 0.58 : -1;
    const shouldRun = window.scrollY > threshold;
    if (shouldRun !== isFluidActive) {
      isFluidActive = shouldRun;
      canvas.classList.toggle('is-active', shouldRun);
      if (shouldRun && !fluidRaf) {
        fluidRaf = requestAnimationFrame(tickFluid);
      }
    }
  }

  window.addEventListener('scroll', syncFluidActivation, { passive: true });
  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    const aspect = window.innerWidth / window.innerHeight;
    if (splatMat) splatMat.uniforms.uAspect.value = aspect;
    if (fallbackMat) {
      fallbackMat.uniforms.uAspect.value = aspect;
      fallbackMat.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
    }
    if (displayMat) {
      displayMat.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
    }
    if (usePingPong) {
      const nw = Math.max(128, Math.floor(window.innerWidth / 4));
      const nh = Math.max(128, Math.floor(window.innerHeight / 4));
      velFBO.resize(nw, nh);
      dyeFBO.resize(nw, nh);
      if (displayMat) displayMat.uniforms.uTexel.value.set(1 / nw, 1 / nh);
    }
  });
  syncFluidActivation();
}

// =====================================================================
// 4. LENIS INERTIAL SCROLL + SLOW GSAP SCROLLTRIGGER CHOREOGRAPHY
// =====================================================================
function initializeMobileNavigation(lenisInstance) {
  const button = document.getElementById('mobile-menu-btn');
  const overlay = document.getElementById('mobile-nav-overlay');
  if (!button || !overlay) return;
  const closeButton = overlay.querySelector('.mobile-nav-close');
  const main = document.querySelector('main');
  const footer = document.querySelector('footer');
  const mobileLayout = window.matchMedia('(max-width: 768px)');
  const root = document.documentElement;

  function setMenuOpen(open, restoreFocus = false) {
    button.classList.toggle('active', open);
    button.setAttribute('aria-expanded', String(open));
    overlay.classList.toggle('active', open);
    overlay.inert = !open;
    if (main) main.inert = open;
    if (footer) footer.inert = open;
    root.classList.toggle('mobile-nav-open', open);

    if (open && closeButton) closeButton.focus();
    if (restoreFocus) button.focus();
  }

  const menuIsOpen = () => button.getAttribute('aria-expanded') === 'true';

  button.addEventListener('click', () => setMenuOpen(!menuIsOpen()));
  closeButton?.addEventListener('click', () => setMenuOpen(false, true));
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) setMenuOpen(false, true);
    const link = event.target.closest('a[href^="#"]');
    if (link) {
      setMenuOpen(false);
      if (lenisInstance) {
        event.preventDefault();
        lenisInstance.scrollTo(link.getAttribute('href'), { duration: 1.6 });
      }
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menuIsOpen()) setMenuOpen(false, true);
  });
  mobileLayout.addEventListener('change', (event) => {
    if (!event.matches && menuIsOpen()) setMenuOpen(false);
  });
  overlay.inert = true;
  root.classList.add('has-mobile-nav');
}

function initializeSlowExperience(motionPreference) {
  const dock = document.getElementById('main-nav');

  // Lenis slow inertia scroll
  let lenis = null;
  if (window.Lenis && !motionPreference.matches) {
    lenis = new Lenis({
      lerp: 0.068,
      smoothWheel: true,
      wheelMultiplier: 0.86
    });
    lenis.on('scroll', (e) => {
      window.__lenisVelocity = e.velocity || 0;
      if (window.ScrollTrigger) ScrollTrigger.update();
    });
    if (window.gsap) {
      gsap.ticker.add((time) => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
    }
  }

  initializeMobileNavigation(lenis);

  // Smooth anchor scrolling via Lenis
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    if (anchor.closest('.mobile-nav-overlay')) return;
    anchor.addEventListener('click', (e) => {
      const target = anchor.getAttribute('href');
      if (!target || target === '#') return;
      if (lenis) {
        e.preventDefault();
        lenis.scrollTo(target, { duration: 1.75 });
      }
    });
  });

  const navBrand = document.getElementById('nav-brand');
  const navEatTime = document.getElementById('nav-eat-time');

  const syncDock = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    if (dock) {
      dock.classList.toggle('is-scrolled', window.scrollY > 40);
      dock.style.setProperty('--scroll-progress', ratio.toFixed(4));
    }
    if (navBrand) {
      navBrand.style.setProperty('--scroll-deg', (ratio * 270).toFixed(1));
    }
  };
  syncDock();
  window.addEventListener('scroll', syncDock, { passive: true });
  window.addEventListener('resize', syncDock, { passive: true });

  if (navEatTime) {
    const updateEatClock = () => {
      try {
        navEatTime.textContent = new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Africa/Addis_Ababa',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        }).format(new Date());
      } catch {
        navEatTime.textContent = '09:00';
      }
    };
    updateEatClock();
    setInterval(updateEatClock, 30000);
  }

  if (dock && !motionPreference.matches && window.matchMedia('(pointer: fine)').matches) {
    const dockItems = Array.from(dock.querySelectorAll('.dock-orb, .nav-dock-btn')).map((el) => ({
      el,
      scale: 1,
      lift: 0,
      spread: 0,
      targetScale: 1,
      targetLift: 0,
      targetSpread: 0
    }));
    let waveRaf = 0;

    function tickDockWave() {
      let moving = false;
      for (const item of dockItems) {
        item.scale += (item.targetScale - item.scale) * 0.22;
        item.lift += (item.targetLift - item.lift) * 0.22;
        item.spread += (item.targetSpread - item.spread) * 0.22;

        item.el.style.setProperty('--dock-scale', item.scale.toFixed(4));
        item.el.style.setProperty('--dock-lift', `${item.lift.toFixed(2)}px`);
        item.el.style.setProperty('--dock-spread', `${item.spread.toFixed(2)}px`);

        if (
          Math.abs(item.targetScale - item.scale) > 0.0008 ||
          Math.abs(item.targetLift - item.lift) > 0.02 ||
          Math.abs(item.targetSpread - item.spread) > 0.02
        ) {
          moving = true;
        }
      }

      if (moving) {
        waveRaf = requestAnimationFrame(tickDockWave);
      } else {
        waveRaf = 0;
      }
    }

    dock.addEventListener('pointermove', (e) => {
      const pointerX = e.clientX;
      const sigma = 98;
      for (const item of dockItems) {
        const rect = item.el.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const dist = pointerX - centerX;
        const influence = Math.exp(-(dist * dist) / (2 * sigma * sigma));
        item.targetScale = 1 + influence * 0.12;
        item.targetLift = -influence * 6;
        item.targetSpread = influence * 4;
      }
      if (!waveRaf) waveRaf = requestAnimationFrame(tickDockWave);
    }, { passive: true });

    dock.addEventListener('pointerleave', () => {
      for (const item of dockItems) {
        item.targetScale = 1;
        item.targetLift = 0;
        item.targetSpread = 0;
      }
      if (!waveRaf) waveRaf = requestAnimationFrame(tickDockWave);
    }, { passive: true });
  }

  // Dedicated /projects exhibition category filters, 3D tilt & multi-plate lightbox
  const filterButtons = Array.from(document.querySelectorAll('.gallery-filter-btn'));
  const chronicleEntries = Array.from(document.querySelectorAll('.chronicle-entry'));
  if (filterButtons.length && chronicleEntries.length) {
    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.dataset.filter || 'all';
        filterButtons.forEach((other) => {
          const isSelected = other === btn;
          other.classList.toggle('is-active', isSelected);
          other.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        });
        chronicleEntries.forEach((entry) => {
          const matches = filter === 'all' || entry.dataset.category === filter;
          entry.classList.toggle('is-hidden', !matches);
        });
        requestAnimationFrame(() => {
          if (window.ScrollTrigger) window.ScrollTrigger.refresh();
          if (window.gsap) {
            chronicleEntries.forEach((entry) => {
              if (entry.classList.contains('is-hidden')) return;
              entry.querySelectorAll('[data-slow-reveal]').forEach((el) => {
                const rect = el.getBoundingClientRect();
                if (rect.top < window.innerHeight * 0.96 && rect.bottom > 0) {
                  gsap.to(el, { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out', overwrite: true });
                }
              });
            });
          }
        });
      });
    });
  }

  const diptychTriggers = Array.from(document.querySelectorAll('.diptych-trigger'));
  if (diptychTriggers.length && !motionPreference.matches && window.matchMedia('(pointer: fine)').matches) {
    diptychTriggers.forEach((trigger) => {
      trigger.addEventListener('mousemove', (e) => {
        const rect = trigger.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
        const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
        trigger.style.setProperty('--tilt-rx', `${(-ny * 5.5).toFixed(2)}deg`);
        trigger.style.setProperty('--tilt-ry', `${(nx * 5.5).toFixed(2)}deg`);
      });
      trigger.addEventListener('mouseleave', () => {
        trigger.style.setProperty('--tilt-rx', '0deg');
        trigger.style.setProperty('--tilt-ry', '0deg');
      });
    });
  }

  const lightbox = document.getElementById('gallery-lightbox');
  const lightboxCloseBtn = document.getElementById('lightbox-close-btn');
  const lightboxPrevBtn = document.getElementById('lightbox-prev-btn');
  const lightboxNextBtn = document.getElementById('lightbox-next-btn');
  const lightboxCounter = document.getElementById('lightbox-counter');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxTitle = document.getElementById('lightbox-title');
  const lightboxDesc = document.getElementById('lightbox-desc');
  let lastLightboxTrigger = null;
  let activeLightboxIndex = 0;

  function getVisibleTriggers() {
    return diptychTriggers.filter((trigger) => {
      const entry = trigger.closest('.chronicle-entry');
      return !entry || !entry.classList.contains('is-hidden');
    });
  }

  function renderLightboxAt(idx, { focusClose = false } = {}) {
    const pool = getVisibleTriggers();
    if (!lightbox || !lightboxImg || !pool.length) return;
    activeLightboxIndex = ((idx % pool.length) + pool.length) % pool.length;
    const trigger = pool[activeLightboxIndex];
    const src = trigger.dataset.lightboxSrc;
    if (!src) return;

    lightboxImg.src = src;
    lightboxImg.alt = trigger.dataset.lightboxCaption || trigger.dataset.lightboxTitle || 'Club photograph';
    if (lightboxTitle) lightboxTitle.textContent = trigger.dataset.lightboxTitle || '';
    if (lightboxDesc) lightboxDesc.textContent = trigger.dataset.lightboxCaption || '';
    if (lightboxCounter) {
      lightboxCounter.textContent = `${String(activeLightboxIndex + 1).padStart(2, '0')} / ${String(pool.length).padStart(2, '0')}`;
    }

    const multi = pool.length > 1;
    if (lightboxPrevBtn) lightboxPrevBtn.hidden = !multi;
    if (lightboxNextBtn) lightboxNextBtn.hidden = !multi;

    if (lightbox.hidden) {
      lightbox.hidden = false;
      document.body.style.overflow = 'hidden';
      if (lenis) lenis.stop();
    }
    if (focusClose) lightboxCloseBtn?.focus();
  }

  function openLightbox(trigger) {
    const pool = getVisibleTriggers();
    const startIdx = Math.max(0, pool.indexOf(trigger));
    lastLightboxTrigger = trigger;
    renderLightboxAt(startIdx, { focusClose: true });
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.style.overflow = '';
    if (lenis) lenis.start();
    if (lightboxImg) lightboxImg.src = '';
    lastLightboxTrigger?.focus();
    lastLightboxTrigger = null;
  }

  diptychTriggers.forEach((trigger) => {
    trigger.addEventListener('click', () => openLightbox(trigger));
  });
  lightboxPrevBtn?.addEventListener('click', () => renderLightboxAt(activeLightboxIndex - 1));
  lightboxNextBtn?.addEventListener('click', () => renderLightboxAt(activeLightboxIndex + 1));
  lightboxCloseBtn?.addEventListener('click', closeLightbox);
  lightbox?.addEventListener('click', (e) => {
    if (e.target === lightbox || e.target.classList.contains('lightbox-stage')) closeLightbox();
  });
  document.addEventListener('keydown', (e) => {
    if (!lightbox || lightbox.hidden) return;
    if (e.key === 'Escape') closeLightbox();
    else if (e.key === 'ArrowLeft') renderLightboxAt(activeLightboxIndex - 1);
    else if (e.key === 'ArrowRight') renderLightboxAt(activeLightboxIndex + 1);
  });

  // Dedicated /team interactive constellation, dual view, cursor preview lens, and dossier drawer
  const leadershipPayloadEl = document.getElementById('leadership-payload');
  if (leadershipPayloadEl) {
    let teamMembers = [];
    try {
      teamMembers = JSON.parse(leadershipPayloadEl.textContent || '[]');
    } catch {
      teamMembers = [];
    }

    const totalTeam = teamMembers.length;
    const finePointer = window.matchMedia('(pointer: fine)');
    const constellationEl = document.getElementById('team-constellation');
    const constellationNodes = Array.from(document.querySelectorAll('.constellation-node'));
    const readoutNum = document.getElementById('readout-num');
    const coreNum = document.getElementById('core-num');
    const readoutRole = document.getElementById('readout-role');
    const readoutName = document.getElementById('readout-name');
    const readoutFocus = document.getElementById('readout-focus');
    const readoutOpenBtn = document.getElementById('readout-open-btn');

    function selectConstellationMember(index) {
      if (!teamMembers.length) return;
      const idx = ((index % totalTeam) + totalTeam) % totalTeam;
      const member = teamMembers[idx];
      constellationNodes.forEach((node) => {
        node.classList.toggle('is-selected', Number(node.dataset.memberIndex) === idx);
      });
      if (readoutNum) readoutNum.textContent = `${member.num} / ${String(totalTeam).padStart(2, '0')}`;
      if (coreNum) coreNum.textContent = member.num;
      if (readoutRole) readoutRole.textContent = member.role || '';
      if (readoutName) {
        readoutName.textContent = member.displayName || 'Officer To Be Announced';
        readoutName.classList.toggle('is-vacant', Boolean(member.isVacant));
      }
      if (readoutFocus) readoutFocus.textContent = member.focus || '';
      if (readoutOpenBtn) readoutOpenBtn.dataset.memberIndex = String(idx);
    }

    constellationNodes.forEach((node) => {
      const idx = Number(node.dataset.memberIndex || 0);
      node.addEventListener('mouseenter', () => selectConstellationMember(idx));
      node.addEventListener('focus', () => selectConstellationMember(idx));
      node.addEventListener('click', () => {
        selectConstellationMember(idx);
        openTeamDrawer(idx, node);
      });
    });

    if (constellationEl && finePointer.matches && !motionPreference.matches) {
      constellationEl.addEventListener('mousemove', (e) => {
        const rect = constellationEl.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        constellationEl.style.setProperty('--orbit-px', `${(nx * 10).toFixed(2)}deg`);
        constellationEl.style.setProperty('--orbit-py', `${(-ny * 10).toFixed(2)}deg`);
      });
      constellationEl.addEventListener('mouseleave', () => {
        constellationEl.style.setProperty('--orbit-px', '0deg');
        constellationEl.style.setProperty('--orbit-py', '0deg');
      });
    }

    // Interactive 3D perspective tilt + directional spotlight on unboxed portraits
    if (finePointer.matches && !motionPreference.matches) {
      document.querySelectorAll('.team-tilt-surface').forEach((surface) => {
        surface.addEventListener('mousemove', (e) => {
          const rect = surface.getBoundingClientRect();
          const x = (e.clientX - rect.left) / Math.max(1, rect.width);
          const y = (e.clientY - rect.top) / Math.max(1, rect.height);
          surface.style.setProperty('--rx', `${((0.5 - y) * 9).toFixed(2)}deg`);
          surface.style.setProperty('--ry', `${((x - 0.5) * 9).toFixed(2)}deg`);
          surface.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
          surface.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
        });
        surface.addEventListener('mouseleave', () => {
          surface.style.setProperty('--rx', '0deg');
          surface.style.setProperty('--ry', '0deg');
        });
      });
    }

    // Cursor-tracking floating portrait portal for Kinetic Roster Index
    const viewAtelier = document.getElementById('team-view-atelier');
    const viewIndex = document.getElementById('team-view-index');
    const modeButtons = Array.from(document.querySelectorAll('.team-mode-btn'));
    const cursorLens = document.getElementById('team-cursor-lens');
    const cursorLensImg = document.getElementById('cursor-lens-img');
    const cursorLensFallback = document.getElementById('cursor-lens-fallback');
    const cursorLensInitials = document.getElementById('cursor-lens-initials');
    const cursorLensRole = document.getElementById('cursor-lens-role');
    const cursorLensName = document.getElementById('cursor-lens-name');

    let lensVisible = false;
    let lensTargetX = -999;
    let lensTargetY = -999;
    let lensX = -999;
    let lensY = -999;
    let lensRaf = 0;

    function tickCursorLens() {
      const dx = lensTargetX - lensX;
      const dy = lensTargetY - lensY;
      lensX += dx * 0.18;
      lensY += dy * 0.18;
      const tilt = Math.max(-7, Math.min(7, dx * 0.14));
      if (cursorLens) {
        cursorLens.style.setProperty('--lens-x', `${lensX.toFixed(1)}px`);
        cursorLens.style.setProperty('--lens-y', `${lensY.toFixed(1)}px`);
        cursorLens.style.setProperty('--lens-tilt', `${tilt.toFixed(2)}deg`);
      }
      if (lensVisible && (Math.abs(dx) > 0.3 || Math.abs(dy) > 0.3)) {
        lensRaf = requestAnimationFrame(tickCursorLens);
      } else {
        lensRaf = 0;
      }
    }

    function hideCursorLens() {
      lensVisible = false;
      cursorLens?.classList.remove('is-visible');
      if (lensRaf) {
        cancelAnimationFrame(lensRaf);
        lensRaf = 0;
      }
    }

    if (viewIndex && cursorLens && finePointer.matches && !motionPreference.matches) {
      viewIndex.querySelectorAll('.roster-row').forEach((row) => {
        row.addEventListener('mouseenter', (e) => {
          const photo = row.dataset.photo || '';
          const role = row.dataset.role || '';
          const name = row.dataset.name || '';
          const initials = row.dataset.initials || 'IB';
          if (photo && cursorLensImg && cursorLensFallback) {
            cursorLensImg.src = photo;
            cursorLensImg.alt = `${name} — ${role}`;
            cursorLensImg.hidden = false;
            cursorLensFallback.hidden = true;
          } else if (cursorLensImg && cursorLensFallback) {
            cursorLensImg.hidden = true;
            cursorLensImg.src = '';
            cursorLensFallback.hidden = false;
            if (cursorLensInitials) cursorLensInitials.textContent = initials;
          }
          if (cursorLensRole) cursorLensRole.textContent = role;
          if (cursorLensName) cursorLensName.textContent = name;

          const startX = Math.min(window.innerWidth - 244, Math.max(16, e.clientX + 26));
          const startY = Math.min(window.innerHeight - 320, Math.max(72, e.clientY - 120));
          if (!lensVisible) {
            lensX = startX;
            lensY = startY;
          }
          lensTargetX = startX;
          lensTargetY = startY;
          lensVisible = true;
          cursorLens.classList.add('is-visible');
          if (!lensRaf) lensRaf = requestAnimationFrame(tickCursorLens);
        });
      });

      viewIndex.addEventListener('mousemove', (e) => {
        if (!lensVisible) return;
        lensTargetX = Math.min(window.innerWidth - 244, Math.max(16, e.clientX + 26));
        lensTargetY = Math.min(window.innerHeight - 320, Math.max(72, e.clientY - 120));
        if (!lensRaf) lensRaf = requestAnimationFrame(tickCursorLens);
      });

      viewIndex.addEventListener('mouseleave', hideCursorLens);
    }

    modeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.teamMode || 'atelier';
        const showAtelier = mode === 'atelier';
        modeButtons.forEach((other) => {
          const active = other === btn;
          other.classList.toggle('is-active', active);
          other.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        if (viewAtelier) viewAtelier.hidden = !showAtelier;
        if (viewIndex) viewIndex.hidden = showAtelier;
        hideCursorLens();

        requestAnimationFrame(() => {
          if (window.ScrollTrigger) window.ScrollTrigger.refresh();
          if (showAtelier && window.gsap) {
            viewAtelier?.querySelectorAll('[data-slow-reveal]').forEach((el) => {
              const rect = el.getBoundingClientRect();
              if (rect.top < window.innerHeight * 0.96 && rect.bottom > 0) {
                gsap.to(el, { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out', overwrite: true });
              }
            });
          }
        });
      });
    });

    // Slide-over officer dossier drawer
    const teamDrawer = document.getElementById('team-spotlight-drawer');
    const teamDrawerClose = document.getElementById('team-drawer-close');
    const teamDrawerImg = document.getElementById('team-drawer-img');
    const teamDrawerFallback = document.getElementById('team-drawer-fallback');
    const teamDrawerInitials = document.getElementById('team-drawer-initials');
    const teamDrawerNum = document.getElementById('team-drawer-num');
    const teamDrawerRole = document.getElementById('team-drawer-role');
    const teamDrawerName = document.getElementById('team-drawer-name');
    const teamDrawerFocus = document.getElementById('team-drawer-focus');
    const teamDrawerBio = document.getElementById('team-drawer-bio');
    const teamDrawerStatus = document.getElementById('team-drawer-step-status');
    const teamDrawerPrev = document.getElementById('team-drawer-prev');
    const teamDrawerNext = document.getElementById('team-drawer-next');
    let activeDrawerIndex = 0;
    let lastTeamTrigger = null;

    function populateTeamDrawer(index) {
      if (!totalTeam) return;
      activeDrawerIndex = ((index % totalTeam) + totalTeam) % totalTeam;
      const member = teamMembers[activeDrawerIndex];
      selectConstellationMember(activeDrawerIndex);

      if (member.hasPhoto && member.photo && teamDrawerImg && teamDrawerFallback) {
        teamDrawerImg.src = member.photo;
        teamDrawerImg.alt = `${member.displayName} — ${member.role}`;
        teamDrawerImg.hidden = false;
        teamDrawerFallback.hidden = true;
      } else if (teamDrawerImg && teamDrawerFallback) {
        teamDrawerImg.hidden = true;
        teamDrawerImg.src = '';
        teamDrawerFallback.hidden = false;
        if (teamDrawerInitials) teamDrawerInitials.textContent = member.initials || 'IB';
      }

      if (teamDrawerNum) teamDrawerNum.textContent = member.num;
      if (teamDrawerRole) teamDrawerRole.textContent = member.role || '';
      if (teamDrawerName) {
        teamDrawerName.textContent = member.displayName || 'Officer To Be Announced';
        teamDrawerName.classList.toggle('is-vacant', Boolean(member.isVacant));
      }
      if (teamDrawerFocus) teamDrawerFocus.textContent = member.focus || '';
      if (teamDrawerBio) {
        const extra = [member.grade, member.committee].filter(Boolean).join(' · ');
        teamDrawerBio.textContent = member.bio
          || (extra ? `${extra}. Mentored alongside the Rotary Club of Bahir Dar.` : `Coordinates directly with fellow student members across club initiatives at the BDU STEM Center alongside the Rotary Club of Bahir Dar.`);
      }
      if (teamDrawerStatus) {
        teamDrawerStatus.textContent = `${member.num} / ${String(totalTeam).padStart(2, '0')}`;
      }
    }

    function openTeamDrawer(index, triggerEl) {
      if (!teamDrawer || !totalTeam) return;
      lastTeamTrigger = triggerEl || document.activeElement;
      populateTeamDrawer(index);
      hideCursorLens();
      teamDrawer.classList.add('active');
      teamDrawer.setAttribute('aria-hidden', 'false');
      if (lenis) lenis.stop();
      teamDrawerClose?.focus();
    }

    function closeTeamDrawer() {
      if (!teamDrawer || !teamDrawer.classList.contains('active')) return;
      teamDrawer.classList.remove('active');
      teamDrawer.setAttribute('aria-hidden', 'true');
      if (lenis) lenis.start();
      lastTeamTrigger?.focus?.();
      lastTeamTrigger = null;
    }

    readoutOpenBtn?.addEventListener('click', () => {
      openTeamDrawer(Number(readoutOpenBtn.dataset.memberIndex || 0), readoutOpenBtn);
    });
    document.querySelectorAll('[data-drawer-open]').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        openTeamDrawer(Number(trigger.dataset.drawerOpen || 0), trigger);
      });
    });
    teamDrawerPrev?.addEventListener('click', () => populateTeamDrawer(activeDrawerIndex - 1));
    teamDrawerNext?.addEventListener('click', () => populateTeamDrawer(activeDrawerIndex + 1));
    teamDrawerClose?.addEventListener('click', closeTeamDrawer);
    teamDrawer?.addEventListener('click', (e) => {
      if (e.target === teamDrawer) closeTeamDrawer();
    });
    document.addEventListener('keydown', (e) => {
      if (!teamDrawer?.classList.contains('active')) return;
      if (e.key === 'Escape') closeTeamDrawer();
      else if (e.key === 'ArrowLeft') populateTeamDrawer(activeDrawerIndex - 1);
      else if (e.key === 'ArrowRight') populateTeamDrawer(activeDrawerIndex + 1);
    });
  }

  if (!window.gsap || !window.ScrollTrigger || motionPreference.matches) return;
  gsap.registerPlugin(ScrollTrigger);

  // Active dock button highlighting
  [
    { section: '#about-section', link: '#nav-about' },
    { section: '#projects-section', link: '#nav-what-we-do' },
    { section: '#contact-section', link: '#nav-contact' }
  ].forEach(({ section, link }) => {
    const el = document.querySelector(section);
    const navLink = document.querySelector(link);
    if (!el || !navLink) return;
    ScrollTrigger.create({
      trigger: el,
      start: 'top 48%',
      end: section === '#contact-section' ? 'max' : 'bottom 48%',
      onToggle: (self) => navLink.classList.toggle('is-active', self.isActive)
    });
  });

  function bindBidirectionalReveal(triggerEl, targetEl, {
    start = 'top 92%',
    end = 'bottom 6%',
    enterFrom = { y: 34, opacity: 0 },
    enterTo = { y: 0, opacity: 1 },
    enterBackFrom = { y: -28, opacity: 0 },
    leaveTo = { y: -22, opacity: 0 },
    leaveBackTo = { y: 28, opacity: 0 },
    duration = 0.9,
    delay = 0
  } = {}) {
    if (!triggerEl || !targetEl) return;
    gsap.set(targetEl, enterFrom);

    ScrollTrigger.create({
      trigger: triggerEl,
      start,
      end,
      onEnter: () => gsap.fromTo(targetEl, enterFrom, { ...enterTo, duration, delay, ease: 'power3.out', overwrite: true }),
      onLeave: () => gsap.to(targetEl, { ...leaveTo, duration: 0.42, ease: 'power2.in', overwrite: true }),
      onEnterBack: () => gsap.fromTo(targetEl, enterBackFrom, { ...enterTo, duration, delay: delay * 0.8, ease: 'power3.out', overwrite: true }),
      onLeaveBack: () => gsap.to(targetEl, { ...leaveBackTo, duration: 0.42, ease: 'power2.in', overwrite: true })
    });
  }

  // Bidirectional editorial reveals (animate scrolling down and scrolling back up)
  gsap.utils.toArray('[data-slow-reveal]').forEach((el) => {
    bindBidirectionalReveal(el, el);
  });

  // Slow Cardless Elliptical Horizontal Orbit Exhibition
  const track = document.getElementById('projects-track');
  const chapters = gsap.utils.toArray('.initiative-chapter');
  const prevBtn = document.getElementById('proj-prev');
  const nextBtn = document.getElementById('proj-next');
  const viewportEl = document.querySelector('.projects-runway-viewport');

  let currentChapter = 0;
  let runwayTrigger = null;

  function syncChapterUi(progress) {
    if (!chapters.length) return;
    const clamped = Math.max(0, Math.min(1, progress));
    const idx = Math.min(chapters.length - 1, Math.round(clamped * (chapters.length - 1)));
    currentChapter = idx;

    prevBtn?.classList.toggle('is-edge', idx === 0);
    nextBtn?.classList.toggle('is-edge', idx === chapters.length - 1);
  }

  function renderCircularOrbit(progress) {
    if (!chapters.length || !track) return;
    const clamped = Math.max(0, Math.min(1, progress));
    const activeFloat = clamped * (chapters.length - 1);
    const stepRad = Math.PI / 2;
    const w = window.innerWidth;
    const rx = Math.min(635, w * 0.51);

    const userAngle = -activeFloat * 0.65;
    const camX = Math.sin(userAngle) * 34;
    viewportEl?.style.setProperty('--cam-origin-x', `${(50 - Math.sin(activeFloat * 0.9) * 5).toFixed(2)}%`);
    track.style.setProperty('--cam-x', `${camX.toFixed(2)}px`);
    track.style.setProperty('--cam-yaw', `${(-Math.sin(activeFloat * 0.9) * 3.5).toFixed(2)}deg`);

    chapters.forEach((chapter, index) => {
      const delta = index - activeFloat;
      const theta = delta * stepRad;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const frontMix = (cosT + 1) * 0.5;

      const x = sinT * rx;
      const scale = 0.36 + 0.66 * Math.pow(frontMix, 1.55);
      const rotY = sinT * 12;

      const absDeg = Math.abs(delta * 90);
      const opacity = absDeg > 128
        ? 0
        : (absDeg > 90 ? Math.max(0, (128 - absDeg) / 38) * 0.38 : 0.38 + 0.62 * Math.pow(Math.max(0, cosT), 0.9));
      const rawFocus = Math.max(0, 1 - Math.min(1, Math.abs(delta) / 1.05));
      const focus = rawFocus * rawFocus * (3 - 2 * rawFocus);

      chapter.style.setProperty('--focus', focus.toFixed(4));
      chapter.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px), -50%, ${(cosT * 90).toFixed(1)}px) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      chapter.style.opacity = opacity.toFixed(3);
      chapter.style.zIndex = Math.round(10 + frontMix * 20).toString();
      chapter.style.pointerEvents = Math.abs(delta) < 0.48 ? 'auto' : 'none';
      chapter.style.visibility = opacity > 0.01 ? 'visible' : 'hidden';
    });
  }

  function goToChapter(index) {
    const target = Math.max(0, Math.min(chapters.length - 1, index));
    if (runwayTrigger) {
      const ratio = chapters.length > 1 ? target / (chapters.length - 1) : 0;
      const targetY = runwayTrigger.start + (runwayTrigger.end - runwayTrigger.start) * ratio;
      if (lenis) lenis.scrollTo(targetY, { duration: 1.55 });
      else window.scrollTo({ top: targetY, behavior: 'smooth' });
    } else if (viewportEl && chapters[target]) {
      viewportEl.scrollTo({ left: chapters[target].offsetLeft - 18, behavior: 'smooth' });
    }
  }

  syncChapterUi(0);
  prevBtn?.addEventListener('click', () => goToChapter(currentChapter - 1));
  nextBtn?.addEventListener('click', () => goToChapter(currentChapter + 1));

  gsap.utils.toArray('[data-ceremony-reveal]').forEach((frame) => {
    const curtain = frame.querySelector('.ceremony-curtain');
    const photo = frame.querySelector('.ceremony-img');
    const isFront = frame.classList.contains('ceremony-frame-front');

    if (curtain) {
      bindBidirectionalReveal(frame, curtain, {
        start: 'top 90%',
        end: 'bottom 8%',
        enterFrom: { clipPath: 'inset(14% 0 0 0)', opacity: 0.12 },
        enterTo: { clipPath: 'inset(0% 0 0 0)', opacity: 1 },
        enterBackFrom: { clipPath: 'inset(0 0 14% 0)', opacity: 0.12 },
        leaveTo: { clipPath: 'inset(0 0 10% 0)', opacity: 0 },
        leaveBackTo: { clipPath: 'inset(14% 0 0 0)', opacity: 0 },
        duration: 1.0,
        delay: isFront ? 0.12 : 0
      });
    }

    if (photo) {
      gsap.fromTo(
        photo,
        { scale: 1.05 },
        {
          scale: 1.0,
          ease: 'none',
          scrollTrigger: {
            trigger: frame,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true
          }
        }
      );
    }
  });

  const mm = gsap.matchMedia();

  mm.add('(min-width: 769px)', () => {
    const ceremonyFrames = gsap.utils.toArray('[data-ceremony-parallax]');
    const ceremonyStage = document.getElementById('moments-stage');
    if (ceremonyStage && ceremonyFrames.length) {
      ceremonyFrames.forEach((frame) => {
        const isFast = frame.dataset.ceremonyParallax === 'fast';
        gsap.fromTo(
          frame,
          { y: isFast ? 46 : 16 },
          {
            y: isFast ? -36 : -16,
            ease: 'none',
            scrollTrigger: {
              trigger: ceremonyStage,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.85
            }
          }
        );
      });
    }

    const projTitleLeft = document.getElementById('proj-title-left');
    const projTitleRight = document.getElementById('proj-title-right');
    const projStage = document.getElementById('exhibition-title-stage');
    if (projTitleLeft && projTitleRight && projStage) {
      gsap.fromTo(
        projTitleLeft,
        { x: -10 },
        {
          x: 24,
          ease: 'none',
          scrollTrigger: {
            trigger: projStage,
            start: 'top 25%',
            end: 'bottom top',
            scrub: 0.75
          }
        }
      );

      gsap.fromTo(
        projTitleRight,
        { x: 10 },
        {
          x: -24,
          ease: 'none',
          scrollTrigger: {
            trigger: projStage,
            start: 'top 25%',
            end: 'bottom top',
            scrub: 0.75
          }
        }
      );
    }

    const diptychCurtains = gsap.utils.toArray('[data-diptych-curtain]');
    diptychCurtains.forEach((curtain) => {
      const innerImg = curtain.querySelector('.diptych-img');
      gsap.fromTo(
        curtain,
        { clipPath: 'inset(15% 0% 0% 0% round 2px)', opacity: 0.25 },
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

      if (innerImg) {
        gsap.fromTo(
          innerImg,
          { scale: 1.06 },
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

    const diptychPlates = gsap.utils.toArray('[data-diptych-plate]');
    diptychPlates.forEach((plate, idx) => {
      if (plate.classList.contains('is-solo')) return;
      const isLead = idx % 2 === 0;
      gsap.fromTo(
        plate,
        { y: isLead ? 22 : -14 },
        {
          y: isLead ? -16 : 26,
          ease: 'none',
          scrollTrigger: {
            trigger: plate.closest('.chronicle-diptych') || plate,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.85
          }
        }
      );
    });

    gsap.utils.toArray('.atelier-numeral').forEach((numeral) => {
      gsap.fromTo(
        numeral,
        { y: 28 },
        {
          y: -28,
          ease: 'none',
          scrollTrigger: {
            trigger: numeral.closest('.atelier-leader') || numeral,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true
          }
        }
      );
    });

    let onResizeOrbit = null;
    if (track && chapters.length) {
      const orbitState = { progress: 0 };

      const tween = gsap.to(orbitState, {
        progress: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: '#projects-section',
          pin: '.projects-pin-wrap',
          start: 'top top',
          end: () => `+=${Math.max(2400, chapters.length * 740)}`,
          scrub: 1.25,
          invalidateOnRefresh: true,
          anticipatePin: 1,
          onUpdate: () => {
            syncChapterUi(orbitState.progress);
            renderCircularOrbit(orbitState.progress);
          },
          onRefresh: () => {
            syncChapterUi(orbitState.progress);
            renderCircularOrbit(orbitState.progress);
          }
        }
      });

      onResizeOrbit = () => renderCircularOrbit(orbitState.progress);
      window.addEventListener('resize', onResizeOrbit);

      renderCircularOrbit(0);
      runwayTrigger = tween.scrollTrigger;
    }

    return () => {
      runwayTrigger = null;
      if (onResizeOrbit) window.removeEventListener('resize', onResizeOrbit);
      [projTitleLeft, projTitleRight, ...ceremonyFrames, ...diptychCurtains, ...diptychPlates].forEach((el) => {
        if (!el) return;
        el.style.removeProperty('transform');
        el.style.removeProperty('clip-path');
        el.style.removeProperty('opacity');
      });
      if (track) {
        track.style.removeProperty('--cam-x');
        track.style.removeProperty('--cam-yaw');
      }
      viewportEl?.style.removeProperty('--cam-origin-x');
      chapters.forEach((chapter) => {
        chapter.style.removeProperty('--focus');
        chapter.style.removeProperty('transform');
        chapter.style.removeProperty('opacity');
        chapter.style.removeProperty('z-index');
        chapter.style.removeProperty('pointer-events');
        chapter.style.removeProperty('visibility');
      });
    };
  });

  mm.add('(max-width: 768px)', () => {
    if (!viewportEl) return;
    const onSwipe = () => {
      const max = Math.max(1, viewportEl.scrollWidth - viewportEl.clientWidth);
      syncChapterUi(viewportEl.scrollLeft / max);
    };
    viewportEl.addEventListener('scroll', onSwipe, { passive: true });
    return () => viewportEl.removeEventListener('scroll', onSwipe);
  });

  const alignInitialHash = (behavior = 'auto') => {
    const hash = window.location.hash;
    if (!hash || hash.length < 2) return;
    let targetEl = null;
    try {
      targetEl = document.querySelector(hash);
    } catch {
      targetEl = null;
    }
    if (!targetEl) return;
    if (lenis) {
      lenis.scrollTo(targetEl, behavior === 'smooth' ? { duration: 1.05 } : { immediate: true });
    } else {
      targetEl.scrollIntoView({ behavior });
    }
  };

  ScrollTrigger.sort();
  ScrollTrigger.refresh();
  requestAnimationFrame(() => alignInitialHash('auto'));
  window.addEventListener('load', () => {
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
    requestAnimationFrame(() => alignInitialHash('auto'));
  });
}

// =====================================================================
// INITIALIZE ALL SYSTEMS
// =====================================================================
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
initializeSlowExperience(motionPreference);
initializeFluidBackground(motionPreference);

if (window.THREE && window.gsap) {
  if (motionPreference.matches) {
    document.documentElement.classList.remove('has-motion');
    const startOnMotion = (event) => {
      if (event.matches) return;
      motionPreference.removeEventListener('change', startOnMotion);
      initializeIntro(motionPreference);
    };
    motionPreference.addEventListener('change', startOnMotion);
  } else {
    initializeIntro(motionPreference);
  }
} else {
  document.documentElement.classList.remove('has-motion');
}
