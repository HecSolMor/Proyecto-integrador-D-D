/* hero-dragon.js · Dragón posado en la roca del hero de la portada.
   Canvas 2D, sin librerías. Uso: <canvas id="hero-dragon" class="hero-dragon" aria-hidden="true"></canvas> */
(function () {
  'use strict';

  const canvas = document.getElementById('hero-dragon');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');

  /* ---------- 1. Configuración ---------- */

  // La escena se dibuja en una caja de 676×520 anclada abajo a la derecha del hero.
  const BOX_W = 676, BOX_H = 520, FULL_WIDTH = 1440;
  const TONE = { far: '#2d2d2d', farBone: '#262626', membrane: '#212121', body: '#161616', rock: '#0e0e0e', eye: '#d4af37' };
  const EMBERS_PER_SECOND = 2.6;               // brasas que suben desde la base; 0 para quitarlas

  // Postura de reposo: nuca, inclinación de la cabeza (rad) y curva del cuello.
  const HEAD = { x: 300, y: 176, pitch: 0.18, scale: 1.14 };
  const NECK = { baseX: 394, baseY: 296, c1x: 424, c1y: 206, reach: 62, arch: 36 };

  // Alas: hombro, codo, muñeca, 4 dedos y unión con el cuerpo (x, y), plegada y desplegada.
  const WING_REST = [440, 264, 512, 180, 470, 82, 546, 40, 606, 86, 624, 168, 600, 246, 524, 304];
  const WING_OPEN = [440, 264, 528, 158, 474, 40, 562, 8, 626, 52, 640, 150, 614, 240, 524, 304];

  const TORSO = new Path2D('M350 306C350 276 376 250 414 250C462 252 520 292 548 362C556 380 546 400 520 406L452 400C430 388 410 376 396 372C376 366 358 344 350 306Z');
  const LEG_HIND = new Path2D('M498 300C462 296 432 326 432 362C432 376 438 386 448 392L440 394L404 398L388 396L398 402L380 404L396 407L384 412L410 412L470 412C500 414 540 400 548 368C554 334 534 302 498 300Z');
  const LEG_FORE = new Path2D('M362 282C384 276 406 292 408 318C409 334 400 346 394 356L386 392L390 406L362 408L338 413L354 402L332 404L352 396L338 392L360 387L366 372L356 340L350 312C348 298 352 286 362 282Z');
  const ROCK = new Path2D('M236 520L262 486L270 466L298 452L304 430L330 421L340 408L420 412L474 407L522 410L552 426L560 452L588 466L598 494L622 520Z');
  // Cabeza en coordenadas locales: origen en la nuca, +x hacia el hocico.
  const SKULL = new Path2D('M0 -17C12 -30 28 -37 43 -34L52 -27C66 -25 84 -22 100 -19C108 -19 116 -15 118 -8C119 -3 116 2 112 3L108 11L104 4L98 10L93 5L86 10L81 6L74 10L68 6L56 8L40 9C30 17 14 23 0 21Z');
  const HORNS = new Path2D('M24 -31C4 -48 -34 -62 -70 -56C-40 -48 -12 -33 4 -20ZM10 -24C-8 -34 -32 -40 -52 -34C-32 -32 -12 -24 0 -14ZM8 6C-8 4 -26 8 -40 18C-26 19 -8 21 4 19ZM4 16C-8 18 -20 24 -28 34C-16 32 -4 28 6 22Z');
  const JAW = new Path2D('M40 6L60 9L66 4L71 10L78 5L83 11L90 6L95 12L100 7L104 12C105 16 99 19 90 20C70 23 50 24 30 21C28 14 32 8 40 6Z');
  const EYE = { x: 47, y: -19 };

  /* ---------- 2. Utilidades ---------- */

  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const smooth = (x, a, b) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const rand = (a, b) => a + Math.random() * (b - a);

  function moved(path, matrix) {               // copia de un Path2D con una transformación aplicada
    const p = new Path2D();
    p.addPath(path, matrix);
    return p;
  }
  const FAR_FORE = moved(LEG_FORE, new DOMMatrix().translate(-24, -3));
  // Mandíbula entreabierta 1,7° alrededor de su bisagra, para que se vean los dientes.
  const JAW_OPEN = moved(JAW, new DOMMatrix().translate(38, 8).rotate(1.7).translate(-38, -8));

  function fill(path, tone) {
    ctx.fillStyle = tone;
    ctx.fill(path);
  }

  function bezier(c, u) {                      // punto y tangente unitaria de una Bézier cúbica
    const v = 1 - u;
    const x = v * v * v * c[0] + 3 * v * v * u * c[2] + 3 * v * u * u * c[4] + u * u * u * c[6];
    const y = v * v * v * c[1] + 3 * v * v * u * c[3] + 3 * v * u * u * c[5] + u * u * u * c[7];
    const tx = v * v * (c[2] - c[0]) + 2 * v * u * (c[4] - c[2]) + u * u * (c[6] - c[4]);
    const ty = v * v * (c[3] - c[1]) + 2 * v * u * (c[5] - c[3]) + u * u * (c[7] - c[5]);
    const len = Math.hypot(tx, ty) || 1;
    return { x, y, tx: tx / len, ty: ty / len };
  }

  // Cinta de grosor variable sobre una curva (cuello y cola), con púas en el lomo.
  // side = +1 / -1: lado de la curva donde queda el lomo. spike(u): altura de la púa. lean: hacia dónde se inclina.
  function ribbon(curve, w0, w1, side, spike, lean, sway) {
    const STEPS = 28, top = [], bottom = [];
    let end = null;
    for (let i = 0; i <= STEPS; i++) {
      const u = i / STEPS, p = bezier(curve, u);
      const nx = -p.ty * side, ny = p.tx * side;
      const off = sway ? sway(u) : 0;
      const half = lerp(w0, w1, Math.pow(u, 0.8)) / 2;
      const cx = p.x + nx * off, cy = p.y + ny * off;
      top.push(cx + nx * half, cy + ny * half);
      if (i % 2 === 0 && i < STEPS) {
        const h = spike(u);
        if (h > 0.5) top.push(cx + nx * (half + h) + p.tx * lean * h, cy + ny * (half + h) + p.ty * lean * h);
      }
      bottom.push(cx - nx * half, cy - ny * half);
      end = { x: cx, y: cy, tx: p.tx, ty: p.ty };
    }
    const path = new Path2D();
    path.moveTo(top[0], top[1]);
    for (let i = 2; i < top.length; i += 2) path.lineTo(top[i], top[i + 1]);
    for (let i = bottom.length - 2; i >= 0; i -= 2) path.lineTo(bottom[i], bottom[i + 1]);
    path.closePath();
    return { path, end };
  }

  // Segmento que se estrecha de A a B (huesos y garras). Siempre con el mismo sentido de giro,
  // así varios segmentos solapados en un mismo Path2D se rellenan como una unión.
  function taper(path, ax, ay, bx, by, wa, wb) {
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const nx = -(by - ay) / len, ny = (bx - ax) / len;
    path.moveTo(ax + nx * wa, ay + ny * wa);
    path.lineTo(bx + nx * wb, by + ny * wb);
    path.lineTo(bx - nx * wb, by - ny * wb);
    path.lineTo(ax - nx * wa, ay - ny * wa);
    path.closePath();
  }

  /* ---------- 3. Dibujo del dragón ---------- */

  function drawWing(open, matrix, membraneTone, boneTone) {
    const p = [];
    for (let i = 0; i < WING_REST.length; i += 2) {
      const pt = matrix.transformPoint({ x: lerp(WING_REST[i], WING_OPEN[i], open), y: lerp(WING_REST[i + 1], WING_OPEN[i + 1], open) });
      p.push(pt.x, pt.y);
    }
    const [sx, sy, ex, ey, wx, wy] = p;
    const membrane = new Path2D();
    membrane.moveTo(sx, sy);
    membrane.lineTo(ex, ey);
    membrane.lineTo(wx, wy);
    membrane.lineTo(p[6], p[7]);
    for (let i = 8; i < p.length; i += 2) {    // borde festoneado entre dedo y dedo
      const mx = (p[i - 2] + p[i]) / 2, my = (p[i - 1] + p[i + 1]) / 2;
      membrane.quadraticCurveTo(lerp(mx, wx, 0.38), lerp(my, wy, 0.38), p[i], p[i + 1]);
    }
    membrane.closePath();
    fill(membrane, membraneTone);

    const bones = new Path2D();
    taper(bones, sx, sy, ex, ey, 9, 7);
    taper(bones, ex, ey, wx, wy, 7, 5);
    for (let i = 6; i < p.length - 2; i += 2) taper(bones, wx, wy, p[i], p[i + 1], 3.6, 0.6);
    const fl = Math.hypot(wx - ex, wy - ey) || 1;
    taper(bones, wx, wy, wx + (wx - ex) / fl * 12 - 15, wy + (wy - ey) / fl * 12 - 10, 4.5, 0);
    fill(bones, boneTone);
  }

  // t = segundos transcurridos. Todo el movimiento sale de ondas seno: respiración, cabeceo, alas y cola.
  function drawDragon(t) {
    const hx = HEAD.x + Math.sin(t * 0.63) * 4;
    const hy = HEAD.y + Math.sin(t * 1.15) * 3.5;
    const pitch = HEAD.pitch + Math.sin(t * 0.8 + 1) * 0.04;
    const wing = 0.09 + Math.sin(t * 1.5) * 0.09;
    const shoulder = { x: WING_REST[0], y: WING_REST[1] };

    // Plano del fondo: ala y pata del otro lado, más claras para dar profundidad.
    const farWing = new DOMMatrix().translate(-66, 6).translate(shoulder.x, shoulder.y).rotate(-13).scale(0.9).translate(-shoulder.x, -shoulder.y);
    drawWing(wing * 0.92 + 0.04, farWing, TONE.far, TONE.farBone);
    fill(FAR_FORE, TONE.far);

    // Cola: dos ondas que viajan hacia la punta (un vaivén amplio y otro lento que lo desiguala).
    const tail = ribbon([518, 390, 612, 444, 672, 404, 632, 318], 44, 5, -1,
      (u) => 9 * (1 - u / 0.7) * smooth(u, 0.1, 0.22), 0.9,
      (u) => (Math.sin(t * 1.7 - u * 3.4) * 18 + Math.sin(t * 0.6 + u * 2) * 7) * Math.pow(u, 1.3));
    const e = tail.end;
    taper(tail.path, e.x - e.tx * 6, e.y - e.ty * 6, e.x + e.tx * 30, e.y + e.ty * 30, 12, 0);
    fill(tail.path, TONE.body);

    fill(TORSO, TONE.body);
    drawWing(wing, new DOMMatrix(), TONE.membrane, TONE.body);
    fill(ROCK, TONE.rock);
    fill(LEG_HIND, TONE.body);
    fill(LEG_FORE, TONE.body);

    // Cuello: Bézier desde los hombros hasta la nuca, entrando alineado con la cabeza.
    const cos = Math.cos(pitch), sin = Math.sin(pitch);
    const neckCurve = [NECK.baseX, NECK.baseY, NECK.c1x, NECK.c1y,
      hx + cos * NECK.reach, hy - sin * NECK.reach - NECK.arch, hx, hy];
    fill(ribbon(neckCurve, 86, 40, 1, (u) => (u > 0.05 && u < 0.84 ? 10 * Math.sqrt(Math.sin(Math.PI * u)) : 0), -0.6).path, TONE.body);

    // La cabeza mira a la izquierda: se refleja en x y se gira según la inclinación.
    const head = new DOMMatrix().translate(hx, hy).scale(-HEAD.scale, HEAD.scale).rotate(pitch * 180 / Math.PI);
    fill(moved(HORNS, head), TONE.body);
    fill(moved(JAW_OPEN, head), TONE.body);
    fill(moved(SKULL, head), TONE.body);

    const eye = head.transformPoint(EYE);
    ctx.fillStyle = TONE.eye;
    ctx.beginPath();
    ctx.ellipse(eye.x, eye.y, 4.6, 2, -pitch - 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  /* ---------- 4. Brasas ---------- */

  const embers = [];
  let emberDebt = 0;

  function updateEmbers(dt) {
    emberDebt += EMBERS_PER_SECOND * dt;
    for (; emberDebt >= 1; emberDebt--) {
      embers.push({ x: rand(40, BOX_W), y: BOX_H + 6, vx: rand(-10, 6), vy: -rand(20, 46), age: 0, life: rand(4.5, 8), size: rand(0.9, 1.7), seed: Math.random() * 6.28 });
    }
    const drag = Math.exp(-1.1 * dt);
    for (let i = embers.length - 1; i >= 0; i--) {
      const p = embers[i];
      p.age += dt;
      if (p.age >= p.life) { embers[i] = embers[embers.length - 1]; embers.pop(); continue; }
      p.vx = p.vx * drag + Math.sin(p.seed + p.age * 2.1) * 14 * dt;   // se mecen al subir
      p.vy = p.vy * drag - 16 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  // Halo difuso de cada brasa, pintado una sola vez en un canvas auxiliar y reutilizado.
  const GLOW = document.createElement('canvas');
  GLOW.width = GLOW.height = 32;
  const glowCtx = GLOW.getContext('2d');
  const glowFill = glowCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
  glowFill.addColorStop(0, 'rgba(212,175,55,0.5)');
  glowFill.addColorStop(1, 'rgba(212,175,55,0)');
  glowCtx.fillStyle = glowFill;
  glowCtx.fillRect(0, 0, 32, 32);

  function drawEmbers() {
    ctx.globalCompositeOperation = 'lighter';  // suma de luz: el halo aclara lo que tiene debajo
    ctx.fillStyle = '#f0d060';
    for (const p of embers) {
      const u = p.age / p.life;                // aparece rápido, se apaga despacio y parpadea
      ctx.globalAlpha = Math.min(1, u * 8) * (1 - u) * (0.65 + 0.35 * Math.sin(p.seed + p.age * 17));
      const r = p.size * 3.2;
      ctx.drawImage(GLOW, p.x - r, p.y - r, r * 2, r * 2);
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /* ---------- 5. Bucle, tamaño y pausa ---------- */

  let scale = 1, originX = 0, originY = 0, dpr = 1;
  let time = 0, last = 0, running = false, visible = false;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  function render(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const k = scale * dpr;
    ctx.setTransform(k, 0, 0, k, originX * dpr, originY * dpr);
    drawDragon(t);
    drawEmbers();
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;
    updateEmbers(dt);
    render(time);
    requestAnimationFrame(frame);
  }

  function setRunning(on) {
    on = on && !reduced.matches;
    if (on === running) return;
    running = on;
    if (on) { last = performance.now(); requestAnimationFrame(frame); }
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
    scale = Math.max(0.45, Math.min(box.height / BOX_H, box.width / FULL_WIDTH));
    originX = box.width - BOX_W * scale;
    originY = box.height - BOX_H * scale;
    if (!running) render(time);                // imagen fija (movimiento reducido o hero fuera de pantalla)
  }

  new ResizeObserver(resize).observe(canvas);
  // Solo se anima mientras el hero está en pantalla y el usuario no ha pedido reducir el movimiento.
  new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; setRunning(visible); }).observe(canvas);
  reduced.addEventListener('change', () => { setRunning(visible); resize(); });
})();
