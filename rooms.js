// Вікна з кімнатами. За кожною шибкою справжня глибина: шейдер шукає, де промінь
// погляду торкається стіни, підлоги чи стелі. Геометрії на кімнату — два трикутники.
import { THREE, canvasTexture } from './shared/stage.js';

export const WIN_W = 1, WIN_H = 1.18;

// ---------- Мешканці: атлас 4 × 2 ----------
const atlas = canvasTexture(1024, 512, (c) => {
  const cell = (i, fn) => { c.save(); c.translate((i % 4) * 256, Math.floor(i / 4) * 256); c.beginPath(); c.rect(0, 0, 256, 256); c.clip(); fn(); c.restore(); };
  const f = (col) => { c.fillStyle = col; };
  const ell = (x, y, a, b, r = 0) => { c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); c.fill(); };
  const poly = (...p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); };
  // 0 — порожньо
  cell(1, () => { // кіт на підвіконні
    f('#2b1c33'); ell(128, 196, 44, 62); ell(128, 118, 34, 30);
    poly(98, 108, 102, 66, 126, 96); poly(158, 108, 154, 66, 130, 96);
    c.strokeStyle = '#2b1c33'; c.lineWidth = 15; c.lineCap = 'round';
    c.beginPath(); c.moveTo(160, 236); c.quadraticCurveTo(226, 236, 208, 170); c.stroke();
    f('#ffe27a'); ell(115, 118, 6, 8); ell(141, 118, 6, 8);
  });
  cell(2, () => { // ялинка
    f('#6b3f22'); c.fillRect(118, 222, 20, 34);
    [[54, 96, 40], [98, 156, 62], [150, 228, 84]].forEach(([a, b, w]) => { f('#0f7a4f'); poly(128, a - 24, 128 - w, b, 128 + w, b); });
    ['#ff4f6d', '#ffd35c', '#6fd3ff', '#fff'].forEach((col, k) => { f(col); for (let i = 0; i < 4; i++) { const y = 92 + i * 36 + k * 5; ell(128 + Math.sin(i * 2.3 + k * 1.7) * (y - 40) * 0.3, y, 6, 6); } });
    f('#ffd35c'); c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? 8 : 20; c.lineTo(128 + Math.sin(a) * r, 30 - Math.cos(a) * r); } c.fill();
  });
  cell(3, () => { // вазон
    f('#d8593f'); poly(88, 196, 168, 196, 156, 256, 100, 256); f('#1f8a5b');
    for (let i = 0; i < 7; i++) { c.save(); c.translate(128, 200); c.rotate((i - 3) * 0.36); ell(0, -66 - (i % 2) * 20, 17, 58); c.restore(); }
  });
  cell(4, () => { // бабуся з телефоном
    f('#7a2f63'); c.beginPath(); c.moveTo(48, 256); c.quadraticCurveTo(56, 150, 128, 150); c.quadraticCurveTo(200, 150, 208, 256); c.fill();
    f('#f2c3a2'); ell(128, 112, 36, 42); f('#e9e6f0'); ell(128, 84, 42, 28); ell(128, 50, 20, 18);
    f('#f2c3a2'); ell(172, 140, 13, 20, 0.5); f('#1d1a3e'); c.save(); c.translate(168, 112); c.rotate(0.15); c.fillRect(-7, -22, 14, 44); c.restore();
  });
  cell(5, () => { // двоє обіймаються
    f('#234a9c'); c.beginPath(); c.moveTo(20, 256); c.quadraticCurveTo(24, 134, 94, 130); c.quadraticCurveTo(150, 138, 150, 256); c.fill();
    f('#c7385f'); c.beginPath(); c.moveTo(112, 256); c.quadraticCurveTo(112, 160, 166, 156); c.quadraticCurveTo(228, 160, 232, 256); c.fill();
    f('#eab894'); ell(100, 92, 31, 37); ell(154, 118, 28, 33); f('#33203a'); ell(96, 70, 34, 24); f('#7c3a1e'); ell(162, 104, 32, 30); f('#eab894'); ell(150, 122, 22, 26);
    f('#234a9c'); ell(160, 196, 46, 15, 0.12);
  });
  cell(6, () => { // торшер
    f('#3a2636'); c.fillRect(124, 96, 8, 160); ell(128, 252, 36, 8);
    f('#fff0b8'); poly(94, 40, 162, 40, 188, 116, 68, 116);
  });
  cell(7, () => { // стіл: пляшка, мандарини, миска олів'є
    f('#fff'); c.fillRect(0, 196, 256, 60); f('#e3e0ee'); for (let i = 0; i < 8; i++) poly(i * 32, 256, i * 32 + 16, 232, i * 32 + 32, 256);
    f('#1f6a46'); c.fillRect(54, 118, 30, 80); c.fillRect(62, 84, 14, 40); f('#ffd35c'); c.fillRect(60, 78, 18, 20);
    f('#8fb7ff'); c.beginPath(); c.ellipse(138, 172, 42, 30, 0, 0, Math.PI); c.fill(); f('#f4f0c8'); ell(138, 168, 40, 13);
    f('#ff8a1f'); ell(200, 184, 16, 15); ell(228, 184, 16, 15); ell(214, 162, 16, 15);
  });
});

const vertex = `
attribute float aLit; attribute vec4 aRoom; attribute float aDigit;
varying vec2 vP; varying vec3 vDir; varying vec4 vRoom; varying float vLit, vDigit;
void main() {
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vec3 d = wp.xyz - cameraPosition;
  vec3 X = normalize(instanceMatrix[0].xyz), Y = normalize(instanceMatrix[1].xyz), Z = normalize(instanceMatrix[2].xyz);
  vDir = vec3(dot(d, X), dot(d, Y), dot(d, Z));
  vP = position.xy; vRoom = aRoom; vLit = aLit; vDigit = aDigit;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const fragment = `
uniform sampler2D uAtlas; uniform float uTime, uFinale;
varying vec2 vP; varying vec3 vDir; varying vec4 vRoom; varying float vLit, vDigit;
const float HW = ${(WIN_W / 2).toFixed(3)}, HH = ${(WIN_H / 2).toFixed(3)}, D = 1.15;

vec3 paper(float k) {
  if (k < 1.0) return vec3(1.0, 0.72, 0.34);
  if (k < 2.0) return vec3(1.0, 0.55, 0.48);
  if (k < 3.0) return vec3(0.60, 0.84, 0.72);
  if (k < 4.0) return vec3(1.0, 0.84, 0.52);
  return vec3(0.66, 0.70, 1.0);
}
float box(vec2 p, vec2 a, vec2 b) { vec2 s = step(a, p) * step(p, b); return s.x * s.y; }

void main() {
  vec3 d = normalize(vDir);
  // ---- де промінь торкається кімнати
  float tz = -D / min(d.z, -0.001);
  float tx = ((d.x > 0.0 ? HW : -HW) - vP.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x);
  float ty = ((d.y > 0.0 ? HH : -HH) - vP.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y);
  float t = min(tz, min(tx, ty));
  vec3 h = vec3(vP, 0.0) + d * t;
  vec3 wall = paper(vRoom.x + 0.5); // +0.5: інтерполяція ледь зсуває цілі числа
  float resident = floor(vRoom.z + 0.5);
  vec3 col;
  if (t == tz) {
    float stripe = step(0.5, fract(h.x * 7.0 + vRoom.y));
    col = wall * (0.86 + 0.14 * stripe);
    col = mix(col, vec3(1.0, 0.95, 0.85), box(h.xy, vec2(-0.3, 0.02), vec2(0.02, 0.3)) * step(0.5, vRoom.y));
    col = mix(col, wall * vec3(0.7, 0.45, 0.6), box(h.xy, vec2(-0.27, 0.05), vec2(-0.01, 0.27)) * step(0.5, vRoom.y));
  } else if (t == ty) {
    col = d.y < 0.0 ? vec3(0.62, 0.36, 0.22) * (0.85 + 0.15 * step(0.5, fract(h.x * 5.0))) : vec3(1.0, 0.95, 0.88);
  } else col = wall * 0.78;
  // лампа під стелею
  vec3 lamp = vec3(0.0, HH - 0.2, -D * 0.5);
  float dist = length(h - lamp);
  float glow = 0.5 + 0.75 / (1.0 + dist * dist * 3.0);
  // ---- мешканці стоять на третині глибини
  float ts = -0.34 / min(d.z, -0.001);
  vec3 s = vec3(vP, 0.0) + d * ts;
  vec2 suv = vec2(s.x + 0.5 + (vRoom.y - 0.5) * 0.22, (s.y + HH) / 0.98);
  if (resident > 0.5 && ts < t && suv.x > 0.01 && suv.x < 0.99 && suv.y > 0.0 && suv.y < 0.99) {
    vec2 cell = vec2(mod(resident, 4.0), 1.0 - floor(resident / 4.0));
    vec4 who = texture2D(uAtlas, (cell + suv) / vec2(4.0, 2.0));
    col = mix(col, who.rgb * 1.05, who.a);
    glow = mix(glow, 0.95, who.a);
  }
  // ---- гірлянда по краю шибки
  if (vRoom.w > 0.62) {
    float gy = HH - 0.17 - 0.1 * (1.0 - pow(abs(vP.x * 2.0), 2.0));
    float id = floor((vP.x + 0.5) * 9.0);
    vec2 q = vec2(fract((vP.x + 0.5) * 9.0) - 0.5, (vP.y - gy) * 9.0);
    vec3 bulb = mod(id, 3.0) < 1.0 ? vec3(1.0, 0.3, 0.45) : mod(id, 3.0) < 2.0 ? vec3(0.45, 0.85, 1.0) : vec3(1.0, 0.9, 0.4);
    float on = 0.6 + 0.4 * sin(uTime * 3.0 + id * 2.1);
    col = mix(col, bulb * 1.5 * on, smoothstep(0.4, 0.22, length(q)));
  } else {
    // штори
    float edge = 0.3 + 0.1 * vRoom.w + 0.05 * sin(vP.y * 3.0 + 1.0);
    float cur = smoothstep(edge, edge + 0.015, abs(vP.x));
    col = mix(col, mix(vec3(1.0, 0.92, 0.8), wall, 0.45) * (0.8 + 0.2 * sin(vP.x * 70.0)), cur * step(0.25, vRoom.w));
  }
  vec3 lit = col * glow * 1.12;

  // ---- темне скло: відблиск неба
  float sheen = smoothstep(0.03, 0.0, abs(fract(vP.x * 0.8 - vP.y * 0.55 + vRoom.y) - 0.5) - 0.12);
  vec3 dark = mix(vec3(0.075, 0.07, 0.25), vec3(0.17, 0.16, 0.45), (vP.y + HH) / (2.0 * HH)) + sheen * 0.05;

  // ---- вмикання: лампа моргає й розгоряється
  float age = uTime - vLit;
  float on = age < 0.0 ? 0.0 : age < 0.06 ? 0.9 : age < 0.14 ? 0.15 : age < 0.2 ? 0.8 : age < 0.26 ? 0.35 : mix(0.75, 1.0, smoothstep(0.26, 0.8, age));
  // ---- фінал: «2027» розгоряється, решта стихає
  vec3 number = mix(vec3(1.0, 0.68, 0.16), vec3(1.0, 0.93, 0.6), glow - 0.35) * 1.08;
  lit = mix(lit, mix(lit * vec3(0.50, 0.36, 0.52), mix(lit, number, 0.82), vDigit), uFinale);
  vec3 c = mix(dark, lit, on);

  // ---- рама
  float frame = max(step(HW - 0.055, abs(vP.x)), step(HH - 0.055, abs(vP.y)));
  frame = max(frame, step(abs(vP.x - 0.1), 0.024));
  frame = max(frame, step(abs(vP.y - 0.3), 0.024) * step(0.1, vP.x));
  c = mix(c, vec3(0.62, 0.62, 0.88) * (0.55 + 0.45 * on), frame);
  gl_FragColor = vec4(c, 1.0);
}`;

const haloFragment = `
uniform float uTime, uFinale; varying vec2 vP; varying float vLit, vDigit;
void main() {
  float on = smoothstep(0.0, 0.5, uTime - vLit);
  float r = length(vP / vec2(1.25, 1.35));
  float a = pow(max(0.0, 1.0 - r), 2.0) * on * mix(0.5, vDigit * 0.75, uFinale);
  gl_FragColor = vec4(vec3(1.0, 0.62, 0.25) * a, a);
}`;

/** slots: [{ m: Matrix4, room: [шпалери, випадок, мешканець, штора], digit }] */
export function createWindows(slots) {
  const U = { uTime: { value: 0 }, uFinale: { value: 0 }, uAtlas: { value: atlas } };
  const n = slots.length;
  const lit = new THREE.InstancedBufferAttribute(new Float32Array(n).fill(1e6), 1);
  const room = new THREE.InstancedBufferAttribute(new Float32Array(slots.flatMap((s) => s.room)), 4);
  const digit = new THREE.InstancedBufferAttribute(new Float32Array(slots.map((s) => +s.digit)), 1);

  const build = (w, h, mat, z) => {
    const g = new THREE.PlaneGeometry(w, h).translate(0, 0, z);
    g.setAttribute('aLit', lit);
    g.setAttribute('aRoom', room);
    g.setAttribute('aDigit', digit);
    const mesh = new THREE.InstancedMesh(g, mat, n);
    slots.forEach((s, i) => mesh.setMatrixAt(i, s.m));
    mesh.frustumCulled = false;
    return mesh;
  };
  const panes = build(WIN_W, WIN_H, new THREE.ShaderMaterial({ uniforms: U, vertexShader: vertex, fragmentShader: fragment }), 0);
  const halos = build(2.5, 2.7, new THREE.ShaderMaterial({
    uniforms: U, vertexShader: vertex, fragmentShader: haloFragment,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }), 0.3);
  return { panes, halos, lit, U };
}
