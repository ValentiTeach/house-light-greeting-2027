import { THREE, createStage, clamp, ease, lerp, smooth, rng } from './shared/stage.js';
import { showGreeting, roomAbove, mountShare, no3d, calm } from './shared/card.js';
import { mountSound, noise, nextNote, carol } from './shared/audio.js';
import { createWindows } from './rooms.js';
import { createYard, windowCenter, PX, PY } from './yard.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#stage'), intro = $('#intro'), greet = $('#greet'), story = $('#story');

// Мешканець (номер в атласі rooms.js) і те, що ми про нього знаємо
const STORIES = [
  [1, 'Тут кіт уже познайомився з ялинкою. Ялинка лежить.'],
  [7, 'Тут сперечаються, чи не зарано різати олів’є.'],
  [4, 'Тут бабуся дзвонить усім по черзі. Ви наступні.'],
  [2, 'Тут третю годину розплутують гірлянду.'],
  [5, 'Тут дочекалися.'],
  [3, 'Тут уперше зустрічають Новий рік у власній квартирі.'],
  [7, 'Тут накрили на одного більше. Про всяк випадок.'],
  [6, 'Тут діти вдають, що сплять.'],
  [1, 'Тут мандаринів уже немає. Кіт ні до чого.'],
  [4, 'Тут печуть пампухи, і про це знає весь під’їзд.'],
  [2, 'Тут учать «Щедрика» на сопілці. Сусіди терплять.'],
  [5, 'Тут танцюють на кухні.'],
];
const DIGITS = { 2: ['111', '001', '111', '100', '111'], 0: ['111', '101', '101', '101', '111'], 7: ['111', '001', '001', '010', '010'] };
const ENOUGH = 0.6;
const HINT = story.textContent;

mountSound($('#sound'));
mountShare([$('#share')]);

let stage;
try { stage = createStage(canvas, { fov: 28, near: 1, far: 260 }); } catch (e) { console.warn(e); no3d(greet, intro); }
if (stage) start(stage);

function start(stage) {
  const { scene, camera } = stage;
  const rand = rng(41);

  // Телефон: висока вежа, «20» над «27». Широкий екран: довгий будинок, «2027» в ряд.
  const tall = innerWidth / innerHeight < 0.9;
  const [cols, rows] = tall ? [9, 14] : [17, 9];
  const digits = new Set();
  const put = (ch, c0, r0) => DIGITS[ch].forEach((row, r) => [...row].forEach((v, c) => v === '1' && digits.add(`${c0 + c},${r0 + r}`)));
  if (tall) { put('2', 1, 1); put('0', 5, 1); put('2', 1, 7); put('7', 5, 7); } else [...'2027'].forEach((ch, i) => put(ch, 1 + i * 4, 2));

  scene.add(new THREE.HemisphereLight(0x9d9cff, 0x8a6fd0, 1.7));
  const moon = new THREE.DirectionalLight(0xcfd4ff, 1.5);
  moon.position.set(12, 18, 16);
  scene.add(moon);
  const warm = new THREE.PointLight(0xffb060, 0, 26, 1.4);
  warm.position.set(0, 3.5, 6);
  scene.add(warm);

  const yard = createYard(cols, rows);
  scene.add(yard.group);

  // ---------- Вікна ----------
  const slots = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const [x, y] = windowCenter(c, r, cols, rows);
    const who = rand() < 0.62 ? 1 + Math.floor(rand() * 7) : 0;
    slots.push({ c, r, x, y, digit: digits.has(`${c},${r}`), story: null, m: new THREE.Matrix4().makeTranslation(x, y, 0.03), room: [Math.floor(rand() * 5), rand(), who, rand()] });
  }
  // Історії розкидаємо рівномірно, мешканець у вікні відповідає тексту
  STORIES.forEach(([who, text], i) => {
    const s = slots[Math.floor((i + 0.2 + rand() * 0.6) * (slots.length / STORIES.length))];
    s.story = text;
    s.room[2] = who;
    if (who === 2) s.room[3] = 0.9;
  });
  const main = slots.length;
  // Торець: кілька сусідів засвітяться самі
  const turn = new THREE.Matrix4().makeRotationY(-Math.PI / 2);
  for (let r = 0; r < rows; r++) for (const z of [-1.1, -4.3]) {
    const y = windowCenter(0, r, cols, rows)[1];
    slots.push({ digit: false, m: new THREE.Matrix4().makeTranslation(-yard.W / 2 - 0.03, y, z).multiply(turn), room: [Math.floor(rand() * 5), rand(), Math.floor(rand() * 8), rand()] });
  }
  const win = createWindows(slots);
  scene.add(win.panes, win.halos);

  let lit = 0, finaleAt = null, finale = 0, lastStory = -9, told = false;
  const isLit = (i) => win.lit.array[i] < 1e5;
  const light = (i, delay = 0) => {
    if (isLit(i)) return false;
    win.lit.array[i] = stage.time + delay;
    win.lit.needsUpdate = true;
    if (i < main) lit++;
    return true;
  };
  const tell = (text) => {
    story.textContent = text;
    story.classList.remove('in');
    void story.offsetWidth;
    story.classList.add('in');
    lastStory = stage.time;
  };
  const touch = (i) => {
    if (finaleAt !== null) return;
    const s = slots[i];
    if (light(i)) {
      nextNote();
      noise({ freq: 2400, len: 0.03, gain: 0.12 });
      if (s.story && (stage.time - lastStory > 1.6 || !told)) { told = true; tell(s.story); }
      if (lit / main > ENOUGH) setTimeout(end, 900);
    } else if (s.story && story.textContent !== s.story) tell(s.story);
  };

  // ---------- Свайп по вікнах ----------
  const wall = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3();
  let prev = null;
  const at = (e) => {
    if (!stage.ray(e).ray.intersectPlane(wall, hit)) return;
    const a = prev || hit.clone(), n = Math.max(1, Math.ceil(a.distanceTo(hit) / 0.5));
    for (let k = 1; k <= n; k++) { // швидкий рух не має пропускати вікон
      const x = lerp(a.x, hit.x, k / n), y = lerp(a.y, hit.y, k / n);
      const c = Math.round(x / PX + (cols - 1) / 2);
      const r = Math.round(rows - 1 - ((y - windowCenter(0, rows - 1, cols, rows)[1]) / PY));
      if (c >= 0 && c < cols && r >= 0 && r < rows) touch(r * cols + c);
    }
    prev = (prev || new THREE.Vector3()).copy(hit);
  };
  const look = { x: 0, y: 0 };
  canvas.addEventListener('pointerdown', (e) => { prev = null; at(e); });
  canvas.addEventListener('pointermove', (e) => {
    look.x = (e.clientX / stage.w) * 2 - 1;
    look.y = (e.clientY / stage.h) * 2 - 1;
    if (e.buttons || e.pointerType === 'mouse') at(e); else prev = null;
  });
  for (const t of ['pointerup', 'pointerleave', 'pointercancel']) canvas.addEventListener(t, () => { prev = null; });
  canvas.addEventListener('keydown', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    const dark = slots.slice(0, main).map((_, i) => i).filter((i) => !isLit(i));
    if (dark.length) touch(dark[Math.floor(Math.random() * dark.length)]);
  });

  const end = () => {
    if (finaleAt !== null) return;
    // решта вікон спалахує хвилею від середини
    slots.forEach((s, i) => light(i, i < main ? Math.hypot(s.x, s.y - yard.H / 2) * 0.07 : 0.6 + rand() * 1.5));
    finaleAt = stage.time + (calm ? 0 : 1.9);
    intro.hidden = true;
    carol(8);
    setTimeout(() => showGreeting(greet), calm ? 100 : 2600);
  };
  $('#skip').addEventListener('click', end);
  $('#again').addEventListener('click', () => {
    win.lit.array.fill(1e6);
    win.lit.needsUpdate = true;
    lit = 0; finaleAt = null; told = false;
    greet.hidden = true; greet.classList.remove('on');
    intro.hidden = false;
    story.textContent = HINT;
    canvas.focus();
  });

  // ---------- Сніг ----------
  const N = calm ? 0 : 420;
  const snow = new Float32Array(N * 3), fall = Array.from({ length: N }, () => 0.7 + rand());
  const spanX = yard.W + 16, spanY = yard.H + 8;
  for (let i = 0; i < N; i++) snow.set([(rand() - 0.5) * spanX, rand() * spanY, 1 + rand() * 11], i * 3);
  const flakes = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xffffff, size: 0.13, transparent: true, opacity: 0.85 }));
  flakes.geometry.setAttribute('position', new THREE.BufferAttribute(snow, 3));
  flakes.frustumCulled = false;
  scene.add(flakes);

  // ---------- Камера ----------
  const A = {}, B = {};
  const mid = yard.H / 2;
  stage.onResize = () => {
    const hw = yard.W / 2, hh = mid;
    const p = stage.portrait;
    A.d = p ? stage.fit(hw + 0.5, hh + 1.2, 1, 0.74) : stage.fit(hw + 1, hh + 1.8, 0.64, 0.98);
    A.x = p ? 0 : 0.165;
    A.y = p ? 0.115 : 0.03;
    const free = p && roomAbove(greet, 50, 0.44);
    B.d = p ? stage.fit(hw + 0.3, hh + 0.9, 1, free.size) : A.d * 0.99;
    scene.fog = new THREE.Fog(0x5a46a6, A.d + 2, A.d + 55);
    B.x = p ? 0 : 0.165;
    B.y = p ? free.shift : 0.02;
  };
  const off = new THREE.Color(0x1b4a55), bulb = new THREE.Color(), porch = new THREE.Color(0x38306f), porchOn = new THREE.Color(0xffdf9a);
  let cx = 0, cy = 0;

  stage.run((dt, time) => {
    win.U.uTime.value = time;
    const target = finaleAt === null ? 0 : clamp((time - finaleAt) / 1.6);
    finale = target ? target : ease(finale, 0, 3, dt);
    const k = smooth(finale);
    win.U.uFinale.value = k;

    const share = lit / main;
    warm.intensity = ease(warm.intensity, share * 90, 2, dt);
    yard.bulbs.forEach((b, i) => {
      const on = clamp(share * 1.9 * yard.bulbs.length - i) * (0.72 + 0.28 * Math.sin(time * 2.4 + b.userData.k * 1.9));
      b.material.color.copy(bulb.copy(off).lerp(b.userData.on, on));
    });
    for (const l of yard.porchLights) l.material.color.copy(bulb.copy(porch).lerp(porchOn, clamp(share * 3)));
    yard.seat.rotation.x = calm ? 0 : Math.sin(time * 1.5) * 0.14;

    for (let i = 0; i < N; i++) {
      snow[i * 3 + 1] -= fall[i] * dt;
      snow[i * 3] += Math.sin(time * 0.7 + i) * 0.25 * dt;
      if (snow[i * 3 + 1] < 0) snow[i * 3 + 1] = spanY;
    }
    flakes.geometry.attributes.position.needsUpdate = true;

    // Легкий паралакс: зазирнути в кімнати під іншим кутом
    const drift = calm ? 0 : Math.sin(time * 0.16);
    cx = ease(cx, calm ? 0 : look.x * 0.5 + drift * 0.3, 2, dt);
    cy = ease(cy, calm ? 0 : look.y * 0.3, 2, dt);
    const d = lerp(A.d, B.d, k);
    const a = lerp(-0.2, -0.06, k) + cx * lerp(0.17, 0.1, k);
    camera.position.set(Math.sin(a) * d, mid + d * (0.02 - cy * 0.05), Math.cos(a) * d);
    camera.lookAt(0, mid, 0);
    stage.offset.x = lerp(A.x, B.x, k);
    stage.offset.y = lerp(A.y, B.y, k);
  });
}
