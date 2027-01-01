// Двір: будинок, дах, ялинка, гойдалка, лавка, ліхтар, сусідні будинки, сніг.
import { THREE, canvasTexture, rng } from './shared/stage.js';
import { WIN_W, WIN_H } from './rooms.js';

export const PX = 1.5, PY = 1.72;      // крок вікон
const BASE = 1.9;                      // перший поверх без вікон: під'їзди

const std = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
const SNOW = std(0xc9cff5);

export function createYard(cols, rows) {
  const rand = rng(12);
  const g = new THREE.Group();
  const W = cols * PX + 0.9, H = rows * PY + BASE + 0.6, D = 5.4;
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  // ---------- Панелі фасаду зі швами ----------
  const panel = (nx, ny) => {
    const t = canvasTexture(256, 292, (c, w, h) => {
      c.fillStyle = '#7d7fd0'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 1500; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(30,20,90,.08)'; c.fillRect((i * 97) % w, (i * 53) % h, 5, 5); }
      c.strokeStyle = '#5a59a8'; c.lineWidth = 7; c.strokeRect(0, 0, w, h);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(nx, ny);
    return std(0xffffff, { map: t });
  };
  const front = panel(cols, rows + 1.4), side = panel(4, rows + 1.4);
  add(box(W, H, D), [side, side, std(0x6c6ec0), SNOW, front, front], 0, H / 2, -D / 2);

  // Мозаїка на торці: сонце і хвилі, як на справжніх панельках
  const mosaic = canvasTexture(512, 1024, (c, w, h) => {
    const s = 32, cols2 = ['#ffb13d', '#ff7a59', '#ff5c8a', '#5fc7c0', '#3f63d8'];
    for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
      const r = Math.hypot(x + 16 - w / 2, y + 16 - h * 0.34);
      let col;
      if (r < 92) col = cols2[0];
      else if (r < 236 && Math.abs(Math.sin(Math.atan2(y - h * 0.34, x - w / 2) * 5)) > 0.55) col = cols2[1];
      else if (y > h * 0.66) col = cols2[3 + (Math.floor((y + Math.sin(x / 60) * 40) / 64) % 2)];
      else col = '#6f70c6';
      c.globalAlpha = 0.72 + rand() * 0.28;
      c.fillStyle = col; c.fillRect(x + 2, y + 2, s - 4, s - 4);
    }
  });
  add(new THREE.PlaneGeometry(D * 0.8, D * 1.6), std(0xffffff, { map: mosaic, transparent: true }), W / 2 + 0.02, H * 0.58, -D / 2, 0, Math.PI / 2);

  // ---------- Снігові підвіконня ----------
  const sill = new THREE.InstancedMesh(box(WIN_W + 0.16, 0.1, 0.24), SNOW, cols * rows);
  const m = new THREE.Matrix4();
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const [x, y] = cell(c, r);
    sill.setMatrixAt(r * cols + c, m.makeTranslation(x, y - WIN_H / 2 - 0.05, 0.1));
  }
  g.add(sill);

  // ---------- Під'їзди ----------
  const doors = cols > 12 ? [-W * 0.3, 0, W * 0.3] : [-W * 0.22, W * 0.22];
  const porchLights = [];
  for (const x of doors) {
    add(box(1.5, 1.45, 0.1), std(0x3c2f7e), x, 0.72, 0.05);
    add(box(0.05, 1.45, 0.12), std(0x241d58), x, 0.72, 0.06);
    add(box(2.3, 0.14, 1.2), std(0x6c6ec0), x, 1.66, 0.6);
    add(box(2.34, 0.14, 1.24), SNOW, x, 1.79, 0.6);
    add(box(2.1, 0.16, 1.1), std(0x6c6ec0), x, 0.08, 0.55);
    porchLights.push(add(new THREE.SphereGeometry(0.13, 12, 10), new THREE.MeshBasicMaterial({ color: 0x38306f }), x, 1.5, 0.35));
  }

  // ---------- Дах ----------
  add(box(W + 0.35, 0.42, D + 0.35), std(0x6c6ec0), 0, H + 0.1, -D / 2);
  add(box(W + 0.42, 0.2, D + 0.42), SNOW, 0, H + 0.38, -D / 2);
  for (const x of [-W * 0.32, W * 0.24]) {
    add(box(1.9, 1.3, 1.7), std(0x7476c6), x, H + 1, -D / 2);
    add(box(2.05, 0.2, 1.85), SNOW, x, H + 1.72, -D / 2);
  }
  const wire = std(0x2b2566);
  for (const [x, h] of [[-W * 0.1, 2.3], [W * 0.08, 1.7], [W * 0.4, 2.1], [-W * 0.44, 1.6]]) {
    add(new THREE.CylinderGeometry(0.03, 0.03, h, 5), wire, x, H + 0.4 + h / 2, -1.2);
    for (let i = 0; i < 4; i++) add(box(1.05 - i * 0.2, 0.035, 0.035), wire, x, H + h + 0.2 - i * 0.2, -1.2);
  }

  // ---------- Земля й замети ----------
  const ground = add(new THREE.CircleGeometry(240, 48), std(0x6a6cc0), 0, 0, 0, -Math.PI / 2);
  for (let i = 0; i < 26; i++) {
    const s = add(new THREE.SphereGeometry(1, 16, 10), SNOW, (rand() - 0.5) * (W + 12), -0.12, 1.2 + rand() * 7);
    s.scale.set(0.8 + rand() * 1.6, 0.25 + rand() * 0.3, 0.5 + rand() * 0.8);
  }

  // ---------- Ялинка ----------
  const tree = new THREE.Group();
  const bulbs = [];
  {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.7, 8), std(0x5b3a3a));
    trunk.position.y = 0.35;
    tree.add(trunk);
    const cols3 = [0xff4f6d, 0xffd35c, 0x6fd3ff, 0xffffff, 0xff9a3d];
    for (let i = 0; i < 5; i++) {
      const r = 1.55 - i * 0.28, h = 1.25, y = 1 + i * 0.68;
      const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 11), std(0x15705f, { flatShading: true }));
      c.position.y = y; c.rotation.y = i; tree.add(c);
      const s = new THREE.Mesh(new THREE.ConeGeometry(r * 0.56, h * 0.56, 11), std(0xd5daf8, { flatShading: true }));
      s.position.y = y + h * 0.235; s.rotation.y = i; tree.add(s);
      const n = 11 - i * 2;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * 6.283 + i * 0.5;
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), new THREE.MeshBasicMaterial({ color: 0x1b4a55 }));
        b.position.set(Math.cos(a) * r * 0.93, y - h * 0.42, Math.sin(a) * r * 0.93);
        b.userData = { on: new THREE.Color(cols3[(k + i) % 5]), k: k + i * 7 };
        tree.add(b);
        bulbs.push(b);
      }
    }
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), new THREE.MeshBasicMaterial({ color: 0x3a3a70 }));
    star.scale.set(0.8, 1.2, 0.35);
    star.position.y = 4.75;
    star.userData = { on: new THREE.Color(0xffe27a), k: 0 };
    tree.add(star);
    bulbs.push(star);
  }
  tree.position.set(cols > 12 ? -W * 0.17 : 0, 0, 4.3);
  g.add(tree);

  // ---------- Гойдалка ----------
  const red = std(0xe0506e), yellow = std(0xffc14a);
  const swing = new THREE.Group();
  for (const x of [-0.9, 0.9]) for (const z of [-0.55, 0.55]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.15, 8), red);
    leg.position.set(x, 1, z / 2); leg.rotation.x = -z * 0.48; swing.add(leg);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2, 8), yellow);
  bar.rotation.z = Math.PI / 2; bar.position.y = 2; swing.add(bar);
  const seat = new THREE.Group();
  seat.position.y = 2;
  for (const x of [-0.3, 0.3]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.35, 5), wire); r.position.set(x, -0.68, 0); seat.add(r); }
  const plank = new THREE.Mesh(box(0.8, 0.08, 0.34), yellow); plank.position.y = -1.36; seat.add(plank);
  const cover = new THREE.Mesh(box(0.8, 0.09, 0.34), SNOW); cover.position.y = -1.28; seat.add(cover);
  swing.add(seat);
  swing.position.set(cols > 12 ? W * 0.12 : W * 0.36, 0, 4.4);
  swing.rotation.y = -0.35;
  g.add(swing);

  // ---------- Лавка ----------
  const bench = new THREE.Group();
  const bx = (w, h, d, mat, x, y, z) => { const o = new THREE.Mesh(box(w, h, d), mat); o.position.set(x, y, z); bench.add(o); };
  bx(1.9, 0.1, 0.5, std(0x4f8f8a), 0, 0.5, 0); bx(1.9, 0.32, 0.08, std(0x4f8f8a), 0, 0.95, -0.24);
  bx(0.1, 0.5, 0.45, wire, -0.75, 0.25, 0); bx(0.1, 0.5, 0.45, wire, 0.75, 0.25, 0);
  bx(1.9, 0.12, 0.44, SNOW, 0, 0.6, 0.02); bx(1.9, 0.07, 0.12, SNOW, 0, 1.14, -0.24);
  bench.position.set(cols > 12 ? W * 0.31 : -W * 0.36, 0, 3.4);
  g.add(bench);

  // ---------- Ліхтар ----------
  const lx = cols > 12 ? W * 0.41 : W * 0.47, lz = 2.9;
  add(new THREE.CylinderGeometry(0.06, 0.09, 4.4, 8), wire, lx, 2.2, lz);
  add(box(0.9, 0.07, 0.07), wire, lx - 0.4, 4.4, lz);
  add(new THREE.ConeGeometry(0.3, 0.26, 14), wire, lx - 0.8, 4.34, lz);
  add(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe9b0 }), lx - 0.8, 4.18, lz);
  const coneTex = canvasTexture(64, 256, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,210,130,.34)'); gr.addColorStop(1, 'rgba(255,220,140,0)');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
  });
  add(new THREE.ConeGeometry(1.7, 4.1, 28, 1, true), new THREE.MeshBasicMaterial({ map: coneTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), lx - 0.8, 2.12, lz);
  const lamp = new THREE.PointLight(0xffc46b, 26, 11, 1.8);
  lamp.position.set(lx - 0.8, 3.9, lz + 0.2);
  g.add(lamp);

  // ---------- Район позаду ----------
  const far = new THREE.InstancedMesh(box(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), 22);
  const col = new THREE.Color(), q = new THREE.Quaternion();
  for (let i = 0; i < 22; i++) {
    const h = 6 + rand() * 15, z = -22 - rand() * 26;
    far.setMatrixAt(i, m.compose(new THREE.Vector3((i - 10.5) * 6.4 + rand() * 3, h / 2, z), q, new THREE.Vector3(5 + rand() * 5, h, 4)));
    far.setColorAt(i, col.set(z < -36 ? '#7455ad' : '#5344a0'));
  }
  g.add(far);

  return { group: g, W, H, D, bulbs, porchLights, seat, ground };

  function cell(c, r) { return [(c - (cols - 1) / 2) * PX, BASE + (rows - 1 - r + 0.5) * PY]; }
}

export const windowCenter = (c, r, cols, rows) => [(c - (cols - 1) / 2) * PX, BASE + (rows - 1 - r + 0.5) * PY];
