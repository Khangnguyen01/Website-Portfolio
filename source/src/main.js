import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

/* ---------------------------------------------------------------------
   Scroll-reveal: fade/rise elements in as they enter the viewport.
   Elements marked "in" already in the HTML (above-the-fold hero content)
   skip the observer entirely so there's no first-paint flash.
   --------------------------------------------------------------------- */
function initReveal(){
  const els = document.querySelectorAll('.reveal:not(.in), .reveal-stagger:not(.in)');
  if(!els.length) return;
  const io = new IntersectionObserver((entries)=>{
    entries.forEach((en)=>{
      if(en.isIntersecting){ en.target.classList.add('in'); io.unobserve(en.target); }
    });
  }, { threshold:.12, rootMargin:'0px 0px -8% 0px' });
  els.forEach((el)=> io.observe(el));
}

/* ---------------------------------------------------------------------
   Scroll-progress bar: a thin gradient fill across the very top of the
   page tracking how far through the site the reader is.
   --------------------------------------------------------------------- */
function initScrollProgress(){
  const bar = document.getElementById('scrollProgress');
  if(!bar) return;
  let ticking = false;
  function update(){
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    bar.style.transform = `scaleX(${p})`;
    ticking = false;
  }
  addEventListener('scroll', () => { if(!ticking){ requestAnimationFrame(update); ticking = true; } }, { passive: true });
  addEventListener('resize', update);
  update();
}

/* ---------------------------------------------------------------------
   Selected-work category tabs: filters the project list down to one
   discipline at a time, so the section stays a manageable size no
   matter how many projects get added later.
   --------------------------------------------------------------------- */
function initProjectTabs(){
  const tabs=[...document.querySelectorAll('.proj-tab')];
  const items=[...document.querySelectorAll('#worklist li')];
  if(!tabs.length || !items.length) return;
  function show(cat){
    items.forEach((li)=> li.classList.toggle('show', li.dataset.cat===cat));
    tabs.forEach((t)=> t.classList.toggle('active', t.dataset.cat===cat));
  }
  tabs.forEach((t)=> t.addEventListener('click', ()=> show(t.dataset.cat)));
  show(tabs[0].dataset.cat);
}

/* ---------------------------------------------------------------------
   The signature hero visual: 92 "raw" data points scattered at random,
   settling onto a real fitted curve while that curve draws itself in —
   noise resolving into a decision, made literally out of a chart instead
   of abstract particle art. Plays once, the first time it scrolls into
   view; respects prefers-reduced-motion by jumping straight to the
   resolved state.
   --------------------------------------------------------------------- */
function initNoiseChart(){
  const canvas = document.getElementById('noiseChart');
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DPR = Math.min(devicePixelRatio || 1, 2);
  const CSS_H = 260;

  function sizeCanvas(){
    const w = canvas.parentElement.clientWidth;
    canvas.width = Math.round(w * DPR);
    canvas.height = Math.round(CSS_H * DPR);
    canvas.style.height = CSS_H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  const W = () => canvas.width / DPR;
  const H = () => canvas.height / DPR;

  // The "true" trend: a gentle upward climb with light seasonality and one dip.
  function trendY(xNorm){
    const base = 0.62, trend = -0.34 * xNorm;
    const season = Math.sin(xNorm * Math.PI * 3.1) * 0.045 + Math.sin(xNorm * Math.PI * 7 + 1) * 0.018;
    const dip = -0.09 * Math.exp(-Math.pow((xNorm - 0.42) / 0.09, 2));
    return base + trend + season + dip;
  }

  const N = 92;
  const points = Array.from({ length: N }, (_, i) => {
    const xNorm = i / (N - 1);
    return {
      xNorm,
      targetYNorm: trendY(xNorm) + (Math.random() - 0.5) * 0.05,
      startYNorm: 0.14 + Math.random() * 0.76,
    };
  });

  function draw(settle, lineProgress){
    const w = W(), h = H();
    ctx.clearRect(0, 0, w, h);
    const padX = 4, padY = 26;
    const plotW = w - padX * 2, plotH = h - padY * 2;

    points.forEach((p) => {
      const y = p.startYNorm + (p.targetYNorm - p.startYNorm) * settle;
      const px = padX + p.xNorm * plotW, py = padY + y * plotH;
      ctx.globalAlpha = 0.22 + 0.55 * settle;
      ctx.fillStyle = '#8ecae6';
      ctx.beginPath(); ctx.arc(px, py, 2.1, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    if(lineProgress > 0){
      const steps = 140, upto = Math.floor(steps * lineProgress);
      const grad = ctx.createLinearGradient(padX, 0, padX + plotW, 0);
      grad.addColorStop(0, '#8ecae6'); grad.addColorStop(1, '#a78bfa');
      ctx.strokeStyle = grad; ctx.lineWidth = 2.25; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      for(let i = 0; i <= upto; i++){
        const xNorm = i / steps, y = trendY(xNorm);
        const px = padX + xNorm * plotW, py = padY + y * plotH;
        if(i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      if(upto > 0){
        const xNorm = upto / steps, y = trendY(xNorm);
        ctx.fillStyle = '#eef1f5';
        ctx.beginPath(); ctx.arc(padX + xNorm * plotW, padY + y * plotH, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  let played = false;
  function play(){
    if(played) return; played = true;
    if(reduceMotion){ draw(1, 1); return; }
    const DUR = 2200; let start = null;
    function frame(ts){
      if(!start) start = ts;
      const t = Math.min(1, (ts - start) / DUR);
      const settle = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const lineProgress = Math.max(0, Math.min(1, (t - 0.45) / 0.55));
      draw(settle, lineProgress);
      if(t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  sizeCanvas();
  draw(0, 0);
  addEventListener('resize', () => { sizeCanvas(); draw(played ? 1 : 0, played ? 1 : 0); });

  new IntersectionObserver((entries) => {
    entries.forEach((en) => { if(en.isIntersecting) play(); });
  }, { threshold: .35 }).observe(canvas);
}

/* ---------------------------------------------------------------------
   Pinned-hero mood shift: the portrait sits sticky in view while the
   copy scrolls past beneath it (pure CSS). This just toggles a class on
   the pin container once the About panel is mostly on screen, so the
   background wash crossfades from --bg to --bg-alt underneath the fixed
   portrait — the environment changing around a subject that doesn't move.
   --------------------------------------------------------------------- */
function initPinMood(){
  const pin = document.getElementById('pinHero');
  const aboutPanel = document.querySelector('.pin-panel--about');
  if(!pin || !aboutPanel) return;
  new IntersectionObserver((entries) => {
    entries.forEach((en) => pin.classList.toggle('mood-about', en.isIntersecting));
  }, { threshold: .35 }).observe(aboutPanel);
}

/* ---------------------------------------------------------------------
   Ambient 3D backdrop: a slowly drifting field of ice-blue → violet
   particles plus a few large translucent wireframe shapes, fixed behind
   the whole page (not tied to any one section). Idles continuously,
   nudged gently by mouse position and scroll — kept deliberately quiet
   (small, low-opacity, no hard edges) so it reads as atmosphere behind
   the content rather than competing with it.
   --------------------------------------------------------------------- */
function initBackground3D(){
  const mount = document.getElementById('bg3d');
  if(!mount) return;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const colorA = new THREE.Color('#8ecae6');
  const colorB = new THREE.Color('#a78bfa');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 100);
  camera.position.set(0, 0, 9);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.setSize(innerWidth, innerHeight);
  mount.appendChild(renderer.domElement);

  function dotTexture(){
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  const dot = dotTexture();

  const group = new THREE.Group();
  scene.add(group);

  // particle field
  const N = 2600;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  for(let i = 0; i < N; i++){
    const r = 5 + Math.random() * 9, theta = Math.random() * Math.PI * 2, phi = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.6;
    pos[i * 3 + 2] = r * Math.cos(phi) * 0.7 - 3;
    const mixed = colorA.clone().lerp(colorB, Math.random());
    col[i * 3] = mixed.r; col[i * 3 + 1] = mixed.g; col[i * 3 + 2] = mixed.b;
  }
  // basePos is the immutable "rest" layout; pos is the live buffer the GPU
  // reads, nudged each frame by disp (a decaying push away from the cursor)
  // so the field visibly parts around the pointer instead of sitting inert.
  const basePos = pos.slice();
  const disp = new Float32Array(N * 3);
  const RIPPLE_R = 2.6, RIPPLE_R2 = RIPPLE_R * RIPPLE_R;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size: 0.05, map: dot, vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const points = new THREE.Points(geo, mat);
  group.add(points);

  // a few large, quiet wireframe shapes drifting at different depths
  const floaters = [];
  function addFloater(geometry, x, y, z, scale, speed, color){
    const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.16 });
    const mesh = new THREE.LineSegments(new THREE.WireframeGeometry(geometry), m);
    mesh.position.set(x, y, z); mesh.scale.setScalar(scale);
    group.add(mesh);
    floaters.push({ mesh, speed, basePos: mesh.position.clone(), phase: Math.random() * Math.PI * 2 });
  }
  addFloater(new THREE.IcosahedronGeometry(1, 0), -4.2, 1.4, -4, 1.6, 0.05, colorA);
  addFloater(new THREE.TorusGeometry(1, 0.35, 8, 40), 4.6, -1.2, -6, 1.3, -0.04, colorB);
  addFloater(new THREE.OctahedronGeometry(1, 0), 2.6, 2.6, -3, 1.0, 0.07, colorA);

  scene.fog = new THREE.FogExp2(0x0a0d12, 0.045);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.7, 0.15);
  composer.addPass(bloom);

  let mouseX = 0, mouseY = 0, hasMouse = false;
  addEventListener('mousemove', (e) => {
    mouseX = e.clientX / innerWidth - 0.5; mouseY = e.clientY / innerHeight - 0.5;
    hasMouse = true;
  });
  const rayVec = new THREE.Vector3(), rayDir = new THREE.Vector3(), mouseWorld = new THREE.Vector3(), mouseLocal = new THREE.Vector3();

  function layout(){
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  }
  addEventListener('resize', layout);

  const clock = new THREE.Clock();
  function render(){
    const t = clock.getElapsedTime();
    group.rotation.y = t * 0.028 + scrollY * 0.00006;
    group.rotation.x = Math.sin(t * 0.12) * 0.06;
    floaters.forEach((f) => {
      f.mesh.rotation.x += f.speed * 0.5;
      f.mesh.rotation.y += f.speed;
      f.mesh.position.y = f.basePos.y + Math.sin(t * 0.3 + f.phase) * 0.4;
    });
    camera.position.x += (mouseX * 0.6 - camera.position.x) * 0.03;
    camera.position.y += (-mouseY * 0.4 - camera.position.y) * 0.03;
    camera.lookAt(0, 0, -2);

    // ripple the particle field away from the cursor, in the group's local
    // space so it tracks correctly under the group's own rotation
    if(hasMouse && !reduceMotion){
      rayVec.set(mouseX * 2, -mouseY * 2, 0.5).unproject(camera);
      rayDir.copy(rayVec).sub(camera.position).normalize();
      if(Math.abs(rayDir.z) > 1e-4){
        const dist = (0 - camera.position.z) / rayDir.z;
        if(dist > 0){
          mouseWorld.copy(camera.position).addScaledVector(rayDir, dist);
          group.worldToLocal(mouseLocal.copy(mouseWorld));
          const mx = mouseLocal.x, my = mouseLocal.y;
          for(let i = 0; i < N; i++){
            const i3 = i * 3;
            const dx = basePos[i3] - mx, dy = basePos[i3 + 1] - my;
            const d2 = dx * dx + dy * dy;
            if(d2 < RIPPLE_R2){
              const d = Math.sqrt(d2) || 0.0001;
              const force = (1 - d / RIPPLE_R) * 0.05;
              disp[i3] += (dx / d) * force;
              disp[i3 + 1] += (dy / d) * force;
            }
          }
        }
      }
    }
    for(let i = 0; i < N * 3; i += 3){
      disp[i] *= 0.92; disp[i + 1] *= 0.92; disp[i + 2] *= 0.92;
      pos[i] = basePos[i] + disp[i]; pos[i + 1] = basePos[i + 1] + disp[i + 1]; pos[i + 2] = basePos[i + 2] + disp[i + 2];
    }
    geo.attributes.position.needsUpdate = true;

    composer.render();
  }

  if(reduceMotion){
    render();
  } else {
    (function loop(){ render(); requestAnimationFrame(loop); })();
  }
  layout();
}

/* ---------------------------------------------------------------------
   Small hand-built data visualizations scattered through the case
   studies and toolkit, in the same spirit as the hero chart. These three
   now illustrate real employers (Fintech, Mobile Gaming, E-commerce)
   rather than the self-projects, and none of the underlying employer
   data is public, so every one of them is explicitly labeled
   "illustrative" — the shapes represent the real mechanism described in
   the text (a drift spike getting caught, a payer-prediction score, a
   success/risk split) without implying a precise disclosed figure.
   --------------------------------------------------------------------- */
function easeOutCubic(t){ return 1 - Math.pow(1 - t, 3); }

function animateViz(canvas, drawFn, duration = 1400){
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduceMotion){ drawFn(1); return; }
  let start = null;
  function frame(ts){
    if(!start) start = ts;
    const t = Math.min(1, (ts - start) / duration);
    drawFn(easeOutCubic(t));
    if(t < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function drawDrift(canvas, p){
  const ctx = canvas.getContext('2d'); const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const padX = 10, padY = 14, plotW = w - padX * 2, plotH = h - padY * 2 - 10;
  const baseline = [.38, .37, .39, .38, .37, .39, .38, .37];
  const actual =   [.37, .38, .36, .40, .82, .46, .38, .37];
  const spikeIdx = 4;
  function xy(i, v, n){ return [padX + (i / (n - 1)) * plotW, padY + (1 - v) * plotH]; }
  function drawLine(pts, color, width, dash, alpha){
    ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.setLineDash(dash); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    const upto = Math.max(1, Math.floor(pts.length * p));
    pts.slice(0, upto).forEach((v, i) => { const [x, y] = xy(i, v, pts.length); if(i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.stroke(); ctx.restore();
  }
  drawLine(baseline, 'rgba(238,241,245,.35)', 1.5, [4, 3], 0.8);
  drawLine(actual, '#8ecae6', 2, [], 0.9);
  const upto = Math.max(1, Math.floor(actual.length * p));
  if(upto > spikeIdx){
    const [sx, sy] = xy(spikeIdx, actual[spikeIdx], actual.length);
    ctx.fillStyle = '#f0a5c0';
    ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(238,241,245,.5)'; ctx.font = '9px monospace'; ctx.fillText('expected', padX, h - 4);
}

function drawGauge(canvas, p){
  const ctx = canvas.getContext('2d'); const w = canvas.width, h = canvas.height;
  const value = parseFloat(canvas.dataset.value || '0');
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2 + 6, r = Math.min(w, h) / 2 - 16;
  const start = -Math.PI * 0.75, full = Math.PI * 1.5;
  ctx.strokeStyle = 'rgba(238,241,245,.14)'; ctx.lineWidth = 10; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx, cy, r, start, start + full); ctx.stroke();
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#8ecae6'); grad.addColorStop(1, '#a78bfa');
  ctx.strokeStyle = grad; ctx.lineWidth = 10; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx, cy, r, start, start + full * (value / 100) * p); ctx.stroke();
  ctx.fillStyle = '#eef1f5'; ctx.textAlign = 'center'; ctx.font = '600 22px "Fraunces", serif';
  ctx.fillText((value * p).toFixed(1) + '%', cx, cy + 8);
}

function drawStack(canvas, p){
  const ctx = canvas.getContext('2d'); const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const segs = [
    { v: 46, color: '#8ecae6', label: 'Likely success' },
    { v: 31, color: '#a78bfa', label: 'Watch' },
    { v: 23, color: '#4a5568', label: 'Likely risk' },
  ];
  const barY = 18, barH = 26, padX = 6, barW = w - padX * 2;
  let x = padX;
  segs.forEach((s) => {
    const segW = (s.v / 100) * barW * p;
    ctx.fillStyle = s.color; ctx.fillRect(x, barY, segW, barH);
    x += segW;
  });
  ctx.font = '9px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(238,241,245,.7)';
  let ly = barY + barH + 18;
  segs.forEach((s) => {
    ctx.fillStyle = s.color; ctx.fillRect(padX, ly - 7, 7, 7);
    ctx.fillStyle = 'rgba(238,241,245,.65)'; ctx.fillText(`${s.label}  ${s.v}%`, padX + 12, ly);
    ly += 15;
  });
}

function drawRadar(canvas, p){
  const ctx = canvas.getContext('2d'); const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2 - 4, R = Math.min(w, h) / 2 - 30;
  const axes = [
    { label: 'Lang', v: 10 }, { label: 'Data', v: 9 }, { label: 'ML', v: 8 }, { label: 'BI', v: 6 },
  ];
  const max = 10, n = axes.length;
  ctx.strokeStyle = 'rgba(238,241,245,.14)'; ctx.lineWidth = 1;
  for(let ring = 1; ring <= 3; ring++){
    ctx.beginPath();
    for(let i = 0; i <= n; i++){
      const a = (i / n) * Math.PI * 2 - Math.PI / 2, rr = (R * ring) / 3;
      const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
      if(i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  axes.forEach((ax, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = 'rgba(238,241,245,.14)';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke();
    ctx.fillStyle = 'rgba(238,241,245,.6)'; ctx.font = '9px monospace'; ctx.textAlign = 'center';
    ctx.fillText(ax.label, cx + Math.cos(a) * (R + 14), cy + Math.sin(a) * (R + 14) + 3);
  });
  const grad = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  grad.addColorStop(0, 'rgba(142,202,230,.35)'); grad.addColorStop(1, 'rgba(167,139,250,.35)');
  ctx.beginPath();
  axes.forEach((ax, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2, rr = (ax.v / max) * R * p;
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    if(i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = '#8ecae6'; ctx.lineWidth = 1.5; ctx.stroke();
}

function initMiniViz(){
  const map = [
    ['.viz-drift', drawDrift],
    ['.viz-gauge', drawGauge],
    ['.viz-stack', drawStack],
    ['.viz-radar', drawRadar],
  ];
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if(!en.isIntersecting) return;
      const canvas = en.target;
      const [, drawFn] = map.find(([sel]) => canvas.matches(sel)) || [];
      if(drawFn){ animateViz(canvas, (p) => drawFn(canvas, p)); io.unobserve(canvas); }
    });
  }, { threshold: .4 });
  map.forEach(([sel, drawFn]) => {
    document.querySelectorAll(sel).forEach((canvas) => { drawFn(canvas, 0); io.observe(canvas); });
  });
}

/* ---------------------------------------------------------------------
   Dashboards carousel: one live Power BI embed on screen at a time,
   auto-advancing on a timer. Hovering (or focusing a control) pauses
   the timer so a report doesn't slide away mid-interaction; prev/next
   buttons and dots restart it from the new position instead of racing
   the running interval. Auto-advance is skipped for prefers-reduced-motion,
   but manual navigation still works.
   --------------------------------------------------------------------- */
function initDashCarousel(){
  const carousel = document.querySelector('.dash-carousel');
  const track = document.querySelector('.dash-track');
  if(!carousel || !track) return;
  const slides = [...track.children];
  const dots = [...document.querySelectorAll('.dash-dot')];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const AUTOPLAY_MS = 6000;
  let i = 0, timer = null;

  function render(){
    track.style.transform = `translateX(-${i * 100}%)`;
    dots.forEach((d, idx) => d.classList.toggle('active', idx === i));
  }
  function go(n){ i = (n + slides.length) % slides.length; render(); }
  function stop(){ if(timer){ clearInterval(timer); timer = null; } }
  function start(){ if(reduceMotion) return; stop(); timer = setInterval(() => go(i + 1), AUTOPLAY_MS); }

  carousel.querySelector('.dash-prev')?.addEventListener('click', () => { go(i - 1); start(); });
  carousel.querySelector('.dash-next')?.addEventListener('click', () => { go(i + 1); start(); });
  dots.forEach((d, idx) => d.addEventListener('click', () => { go(idx); start(); }));
  carousel.addEventListener('mouseenter', stop);
  carousel.addEventListener('mouseleave', start);

  render();
  start();
}

initReveal();
initScrollProgress();
initProjectTabs();
initNoiseChart();
initPinMood();
initBackground3D();
initMiniViz();
initDashCarousel();
