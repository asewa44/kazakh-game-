import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { standardScene, makeYurt, makeGrass, mat, label } from '../world.js';

// board: index 0..8 player (bottom, left→right), 9..17 opponent (top, right→left)
export function newState() { return { h: Array(18).fill(9), k: [0, 0], t: [-1, -1], turn: 0 }; }
const side = i => (i < 9 ? 0 : 1);
export function legal(st, p) { const r = []; for (let i = p * 9; i < p * 9 + 9; i++) if (st.h[i] > 0 && st.t[0] !== i && st.t[1] !== i) r.push(i); return r; }
export function move(st, i, steps) {
  const s = { h: st.h.slice(), k: st.k.slice(), t: st.t.slice(), turn: st.turn }, p = s.turn;
  let n = s.h[i]; s.h[i] = 0; let j = i;
  if (n === 1) { j = (i + 1) % 18; drop(s, j, steps); }
  else { drop(s, i, steps); n--; while (n-- > 0) { j = (j + 1) % 18; drop(s, j, steps); } }
  if (side(j) !== p && s.t[p] !== j && s.t[1 - p] !== j) {
    const c = s.h[j];
    if (c % 2 === 0) { s.k[p] += c; s.h[j] = 0; steps?.push({ cap: j, p }); }
    else if (c === 3 && s.t[p] < 0 && j % 9 !== 8 && s.t[1 - p] % 9 !== j % 9) { s.t[p] = j; s.k[p] += 3; s.h[j] = 0; steps?.push({ tuz: j, p }); }
  }
  s.turn = 1 - p;
  if (!legal(s, s.turn).length) { for (let q = 0; q < 18; q++) { s.k[1 - s.turn] += s.h[q]; s.h[q] = 0; } }
  return s;
}
function drop(s, j, steps) { if (s.t[0] === j) s.k[0]++; else if (s.t[1] === j) s.k[1]++; else s.h[j]++; steps?.push({ to: j }); }
export function over(s) { return s.k[0] >= 82 || s.k[1] >= 82 || s.h.every(x => x === 0) || !legal(s, s.turn).length; }
function evalAI(s, depth, p) {
  if (depth === 0 || over(s)) return s.k[p] - s.k[1 - p];
  const ms = legal(s, s.turn); let best = s.turn === p ? -1e9 : 1e9;
  for (const m of ms) { const v = evalAI(move(s, m), depth - 1, p); best = s.turn === p ? Math.max(best, v) : Math.min(best, v); }
  return best;
}

const DEP = { easy: 1, mid: 2, hard: 3 };
export class Togyz {
  constructor(ctx) {
    this.ctx = ctx;
    const { scene } = standardScene(); this.scene = scene;
    this.camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 2000);
    this.camera.position.set(0, 11, 9.5);
    this.controls = new OrbitControls(this.camera, ctx.canvas); this.controls.target.set(0, 0.6, 0.4); this.controls.enableDamping = true; this.controls.maxPolarAngle = 1.25; this.controls.minDistance = 6; this.controls.maxDistance = 24; this.controls.enablePan = false;
    const carpet = new THREE.Mesh(new THREE.BoxGeometry(16, 0.08, 10), new THREE.MeshStandardMaterial({ map: carpetTex(), roughness: 1 })); carpet.position.y = 0.04; carpet.receiveShadow = true; scene.add(carpet);
    const board = new THREE.Mesh(new THREE.BoxGeometry(11, 0.45, 5.6), mat('#8a5a32')); board.position.y = 0.3; board.castShadow = board.receiveShadow = true; scene.add(board);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.3, 5.9), mat('#5a3418')); rim.position.y = 0.2; scene.add(rim);
    this.holes = []; this.hp = [];
    const hm = mat('#4a2c18');
    for (let i = 0; i < 18; i++) {
      const col = i < 9 ? i : 17 - i, x = -4.4 + col * 1.1, z = i < 9 ? 1.75 : -1.75;
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 20), hm.clone()); h.scale.z = 1.9; h.position.set(x, 0.53, z); h.userData.i = i; scene.add(h); this.holes.push(h); this.hp.push(new THREE.Vector3(x, 0.56, z));
      const n = new THREE.Sprite(new THREE.SpriteMaterial({ map: label(String(col + 1), { w: 64, h: 64, font: 40, bg: '#0f2a22' }) })); n.scale.set(0.32, 0.32, 1); n.position.set(x, 0.62, 3.25); if (i < 9) scene.add(n);
    }
    this.kz = [new THREE.Vector3(0, 0.56, 0.42), new THREE.Vector3(0, 0.56, -0.42)];
    for (const k of this.kz) { const m = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.06, 0.62), hm); m.position.copy(k).setY(0.53); scene.add(m); }
    this.counts = this.hp.map((p, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false })); s.scale.set(0.5, 0.5, 1); s.position.copy(p).add(new THREE.Vector3(0, 1.1, 0)); scene.add(s); return s; });
    const sg = new THREE.SphereGeometry(0.085, 8, 6); sg.scale(1, 0.8, 1.15);
    this.stones = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ color: '#efe6d2', roughness: 0.5 }), 162); this.stones.castShadow = true; scene.add(this.stones);
    [[-12, -8], [12, -8], [0, -14]].forEach(([x, z]) => { const y = makeYurt(4); y.position.set(x, 0, z); y.lookAt(0, 0, 0); scene.add(y); });
    makeGrass(scene, 1500, 120, (x, z) => Math.abs(x) < 8.5 && Math.abs(z) < 5.5);
    this.ray = new THREE.Raycaster(); this.hover = -1;
    this._mv = e => { this.mp = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); };
    this._ck = e => { if (e.target !== ctx.canvas) return; this._mv(e); const i = this.pick(); if (i >= 0) this.play(i); };
    addEventListener('pointermove', this._mv); ctx.canvas.addEventListener('click', this._ck);
  }
  start({ diff = 'mid' } = {}) { this.depth = DEP[diff]; this.s = newState(); this.busy = false; this.layout(); this.hudBuild(); }
  pick() {
    if (!this.mp || this.busy || this.s.turn !== 0) return -1;
    this.ray.setFromCamera(this.mp, this.camera); const h = this.ray.intersectObjects(this.holes.slice(0, 9))[0];
    const i = h ? h.object.userData.i : -1; return i >= 0 && legal(this.s, 0).includes(i) ? i : -1;
  }
  async play(i) {
    this.busy = true; const steps = []; const ns = move(this.s, i, steps);
    // animate sowing
    const tmp = { h: this.s.h.slice(), k: this.s.k.slice(), t: this.s.t.slice() };
    tmp.h[i] = 0; this.layout(tmp);
    for (const st of steps) {
      await wait(110);
      if (st.to !== undefined) { if (tmp.t[0] === st.to) tmp.k[0]++; else if (tmp.t[1] === st.to) tmp.k[1]++; else tmp.h[st.to]++; this.ctx.sfx('tap'); }
      if (st.cap !== undefined) { await wait(200); tmp.k[st.p] += tmp.h[st.cap]; tmp.h[st.cap] = 0; this.ctx.sfx('win'); this.flash(st.cap); }
      if (st.tuz !== undefined) { await wait(200); tmp.t[st.p] = st.tuz; tmp.k[st.p] += 3; tmp.h[st.tuz] = 0; this.ctx.sfx('win'); this.ctx.toast(this.ctx.t('tuzdyk') + '!'); }
      this.layout(tmp);
    }
    this.s = ns; this.layout(); this.hudBuild();
    if (over(this.s)) return this.end();
    if (this.s.turn === 1) { await wait(500); const m = this.ai(); this.busy = false; return this.play(m); }
    this.busy = false;
  }
  ai() {
    const ms = legal(this.s, 1); let best = -1e9, bm = ms[0];
    for (const m of ms) { const v = evalAI(move(this.s, m), this.depth - 1, 1) + Math.random() * (this.depth === 1 ? 6 : 0.5); if (v > best) { best = v; bm = m; } }
    return bm;
  }
  end() {
    const [a, b] = this.s.k, win = a > b;
    this.ctx.finish({ game: 'togyz', score: a, win, line: `${a} : ${b}` });
  }
  flash(i) { const m = this.holes[i].material; m.emissive.set('#d9b45a'); setTimeout(() => m.emissive.set('#000'), 400); }
  layout(st = this.s) {
    const o = new THREE.Object3D(); let n = 0;
    const put = (c, x, z, w, d) => { for (let q = 0; q < c && n < 162; q++) { const per = Math.max(1, Math.floor(w / 0.2)); const col = q % per, row = Math.floor(q / per) % Math.max(1, Math.floor(d / 0.2)), lay = Math.floor(q / (per * Math.max(1, Math.floor(d / 0.2)))); o.position.set(x - w / 2 + 0.1 + col * 0.2, 0.62 + lay * 0.13, z - d / 2 + 0.1 + row * 0.2); o.rotation.set(0, q * 1.3, 0); o.updateMatrix(); this.stones.setMatrixAt(n++, o.matrix); } };
    st.h.forEach((c, i) => put(c, this.hp[i].x, this.hp[i].z, 0.6, 1.4));
    st.k.forEach((c, p) => put(c, 0, this.kz[p].z, 9.2, 0.42));
    o.position.set(0, -5, 0); o.updateMatrix(); while (n < 162) this.stones.setMatrixAt(n++, o.matrix);
    this.stones.instanceMatrix.needsUpdate = true;
    st.h.forEach((c, i) => { const tz = st.t[0] === i || st.t[1] === i; const key = tz ? 'X' : String(c); if (this.counts[i].userData.k !== key) { this.counts[i].userData.k = key; this.counts[i].material.map?.dispose(); this.counts[i].material.map = label(key, { w: 96, h: 96, font: 52, bg: tz ? '#b5452f' : i < 9 ? '#173f35' : '#3a2a20' }); this.counts[i].material.needsUpdate = true; } });
  }
  hudBuild() {
    const t = this.ctx.t, s = this.s;
    this.ctx.hud.innerHTML = `<div class="card hbox" style="left:16px;top:60px;width:220px"><div class="eyebrow">ТОҒЫЗҚҰМАЛАҚ</div>
      <div style="display:flex;justify-content:space-between;align-items:end"><div><div class="big">${s.k[0]}</div><small>${t('you')} · ${t('kazan')}</small></div><div style="text-align:right"><div class="big" style="color:#e9a07a">${s.k[1]}</div><small>AI · ${t('kazan')}</small></div></div>
      <div class="bar" style="margin-top:10px"><i style="width:${(s.k[0] / 162) * 100}%"></i></div>
      <div style="margin-top:10px;font-weight:600;color:${s.turn === 0 ? 'var(--gold2)' : 'var(--mut)'}">${s.turn === 0 ? t('yourTurn') : t('aiTurn')}</div></div>
      <div class="keys">${t('clickHole')}</div>`;
  }
  update(dt) {
    this.controls.update();
    if (!this.s) return;
    const i = this.pick();
    if (i !== this.hover) { if (this.hover >= 0) this.holes[this.hover].material.emissive.set('#000'); this.hover = i; if (i >= 0) this.holes[i].material.emissive.set('#5a4a10'); this.ctx.canvas.style.cursor = i >= 0 ? 'pointer' : ''; }
  }
  resize() { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }
  dispose() { removeEventListener('pointermove', this._mv); this.ctx.canvas.removeEventListener('click', this._ck); this.controls.dispose(); this.ctx.canvas.style.cursor = ''; }
}
const wait = ms => new Promise(r => setTimeout(r, ms));
function carpetTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  x.fillStyle = '#8e2b22'; x.fillRect(0, 0, 512, 512); x.strokeStyle = '#e8c66a'; x.lineWidth = 6; x.strokeRect(20, 20, 472, 472); x.lineWidth = 3; x.strokeRect(36, 36, 440, 440);
  x.fillStyle = '#173f35'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.save(); x.translate(100 + i * 104, 100 + j * 104); x.rotate(Math.PI / 4); x.fillRect(-22, -22, 44, 44); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
