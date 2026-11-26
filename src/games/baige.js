import * as THREE from 'three';
import { standardScene, makeYurt, makeGrass, makeHorse, animateHorse, makePerson, mat, label } from '../world.js';
import { rider } from '../hub.js';

const A = 60, RR = 36, L = 4 * A + 2 * Math.PI * RR, S0 = A, LAPS = 2, HW = 6;
function at(s) {
  s = ((s % L) + L) % L;
  if (s < 2 * A) return { x: -A + s, z: -RR, dx: 1, dz: 0, nx: 0, nz: -1, curve: false };
  s -= 2 * A;
  if (s < Math.PI * RR) { const t = -Math.PI / 2 + s / RR; return { x: A + RR * Math.cos(t), z: RR * Math.sin(t), dx: -Math.sin(t), dz: Math.cos(t), nx: Math.cos(t), nz: Math.sin(t), curve: true }; }
  s -= Math.PI * RR;
  if (s < 2 * A) return { x: A - s, z: RR, dx: -1, dz: 0, nx: 0, nz: 1, curve: false };
  s -= 2 * A; const t = Math.PI / 2 + s / RR;
  return { x: -A + RR * Math.cos(t), z: RR * Math.sin(t), dx: -Math.sin(t), dz: Math.cos(t), nx: Math.cos(t), nz: Math.sin(t), curve: true };
}
const P = (s, d, y = 0) => { const a = at(s); return new THREE.Vector3(a.x + a.nx * d, y, a.z + a.nz * d); };

const DIFF = { easy: 13.2, mid: 14.8, hard: 16 };

export class Baige {
  constructor(ctx) {
    this.ctx = ctx;
    const { scene, sun } = standardScene(); this.scene = scene; this.sun = sun;
    this.camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 2000);
    // track ribbon
    const N = 240, pos = [], idx = [];
    for (let i = 0; i <= N; i++) { const s = (i / N) * L; for (const d of [-HW - 1, HW + 1]) { const p = P(s, d, 0.04); pos.push(p.x, p.y, p.z); } if (i < N) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setIndex(idx); tg.computeVertexNormals();
    const track = new THREE.Mesh(tg, mat('#bf9e66', { side: THREE.DoubleSide })); track.receiveShadow = true; scene.add(track);
    // rails
    const white = mat('#fbfaf5');
    for (const d of [-HW - 1.2, HW + 1.2]) {
      const pts = []; for (let i = 0; i < 120; i++) pts.push(P((i / 120) * L, d, 1.05));
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 400, 0.07, 5, true), white); tube.castShadow = true; scene.add(tube);
      const n = Math.floor(L / 4), im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 1.1, 0.12), white, n), o = new THREE.Object3D();
      for (let i = 0; i < n; i++) { o.position.copy(P(i * 4, d, 0.55)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
      im.castShadow = true; scene.add(im);
    }
    // checkered start/finish
    const c = document.createElement('canvas'); c.width = 256; c.height = 32; const x = c.getContext('2d');
    for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#fff'; x.fillRect(i * 16, j * 16, 16, 16); }
    const ct = new THREE.CanvasTexture(c); ct.colorSpace = THREE.SRGBColorSpace;
    const fin = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 + 2, 1.6), new THREE.MeshBasicMaterial({ map: ct })); fin.rotation.set(-Math.PI / 2, 0, Math.PI / 2); fin.position.copy(P(S0, 0, 0.07)); scene.add(fin);
    for (const d of [-HW - 1.6, HW + 1.6]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 8), mat('#d9b45a')); pole.position.copy(P(S0, d, 4)); scene.add(pole); }
    const bl = new THREE.MeshBasicMaterial({ map: label('МӘРЕ · ФИНИШ', { w: 1024, h: 96, font: 60 }) });
    const banner = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.1, HW * 2 + 3.2), [bl, bl, mat('#0f2a22'), mat('#0f2a22'), mat('#0f2a22'), mat('#0f2a22')]);
    banner.position.copy(P(S0, 0, 7.4)); scene.add(banner);
    // distance markers
    for (let m = 100; m < L; m += 100) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: label(m + ' м', { w: 192, h: 96, font: 46 }) })); s.scale.set(1.6, 0.8, 1); s.position.copy(P(S0 + m, HW + 2.2, 1.8)); scene.add(s); }
    // aul and spectators
    const ys = [[0, -70], [-25, -75], [25, -72], [-110, 10], [110, -10], [0, 72], [40, 70]];
    ys.forEach(([x, z], i) => { const y = makeYurt(4 + (i % 3)); y.position.set(x, 0, z); y.lookAt(0, 0, 0); scene.add(y); });
    for (let i = 0; i < 14; i++) { const p = makePerson({ coat: ['#9b2f24', '#2b5b78', '#3b6b3e', '#d9b45a', '#6d2c1b'][i % 5] }); p.position.copy(P(S0 - 14 + i * 2, -HW - 3.5)); p.lookAt(P(S0 - 14 + i * 2, 0)); scene.add(p); }
    makeGrass(scene, 3000, 300, (x, z) => { const ax = Math.max(Math.abs(x) - A, 0); const dd = Math.hypot(ax, z); return Math.abs(dd - RR) < HW + 2; });
    this.names = ['Сен', 'Ерболат', 'Нұрсұлтан', 'Айдана'];
    this.cols = ['#c8402e', '#f1c232', '#2b6fb5', '#3fae8a'];
    this.riders = this.cols.map((c, i) => {
      const h = makeHorse(['#7a4a26', '#3a2a20', '#c9a27a', '#5a3a2a'][i]); h.add(rider(c)); scene.add(h);
      const num = new THREE.Sprite(new THREE.SpriteMaterial({ map: label(String(i + 1), { w: 96, h: 96, bg: c, fg: '#fff', font: 64 }) })); num.scale.set(0.7, 0.7, 1); num.position.y = 3.4; h.add(num);
      return { h, s: S0, d: -3 + i * 2, v: 0, prog: 0, done: false, time: 0, pref: -3 + i * 2, noise: Math.random() * 10 };
    });
    this.camMode = 0; this.keys = {};
  }
  start({ diff = 'mid' } = {}) {
    this.base = DIFF[diff];
    this.riders.forEach((r, i) => Object.assign(r, { s: S0 - 2, d: -4.5 + i * 3, v: 0, prog: 0, done: false, time: 0, place: 0, last: 0 }));
    this.me = this.riders[0]; this.stamina = 1; this.state = 'count'; this.t = 0; this.time = 0; this.finished = 0; this.cd = 3.999; this.lastCd = 0;
    this.camPos = null; this.hudBuild(); this.place();
  }
  hudBuild() {
    const t = this.ctx.t;
    this.ctx.hud.innerHTML = `<div class="card hbox" style="left:16px;top:60px;width:230px">
      <div style="display:flex;justify-content:space-between;align-items:baseline"><span class="big" id="bg-lap">1/${LAPS}</span><span style="color:var(--mut)" id="bg-time">0:00.0</span></div>
      <div style="color:var(--mut);font-size:12px">${t('lap')}</div>
      <div style="margin-top:8px"><span class="big" style="font-size:28px" id="bg-spd">0</span> км/сағ</div>
      <div style="margin:8px 0 4px;font-size:12px;color:var(--mut)">${t('stamina')}</div><div class="bar"><i id="bg-st" style="width:100%"></i></div>
      <ol class="stand" id="bg-stand"></ol></div>
      <div class="keys">${t('baigeKeys')}</div><div id="bg-cd"></div>`;
  }
  keydown(e) { this.keys[e.code] = true; if (e.code === 'KeyC') this.camMode = (this.camMode + 1) % 3; if (e.code === 'Space') e.preventDefault(); }
  keyup(e) { this.keys[e.code] = false; }
  place() {
    for (const r of this.riders) { const p = P(r.s, r.d); r.h.position.copy(p); const a = at(r.s); r.h.rotation.y = Math.atan2(-a.dz, a.dx); }
  }
  update(dt) {
    if (!this.riders) return;
    const K = this.keys, me = this.me;
    if (this.state === 'count') {
      this.cd -= dt; const n = Math.ceil(this.cd);
      if (n !== this.lastCd) { this.lastCd = n; const el = this.ctx.hud.querySelector('#bg-cd'); if (el) el.innerHTML = `<div class="count">${n > 0 ? n : this.ctx.lang === 'ru' ? 'Вперёд!' : 'Алға!'}</div>`; this.ctx.sfx(n > 0 ? 'beep' : 'go'); }
      if (this.cd <= 0) { this.state = 'race'; setTimeout(() => { const el = this.ctx.hud.querySelector('#bg-cd'); if (el) el.innerHTML = ''; }, 700); }
    }
    const racing = this.state === 'race' || this.state === 'after';
    if (racing) {
      this.time += dt;
      // player
      if (!me.done) {
        const whip = (K.ShiftLeft || K.ShiftRight) && this.stamina > 0.02;
        const vmax = whip ? 19.5 : 15.5;
        if (K.KeyW || K.ArrowUp) me.v += (whip ? 8 : 5.5) * dt; else me.v -= 1.6 * dt;
        if (K.KeyS || K.ArrowDown) me.v -= 10 * dt;
        if (me.v > vmax) me.v -= 6 * dt;
        this.stamina = THREE.MathUtils.clamp(this.stamina + (whip && (K.KeyW || K.ArrowUp) ? -0.28 : 0.09) * dt, 0, 1);
        const steer = (K.KeyA || K.ArrowLeft ? 1 : 0) - (K.KeyD || K.ArrowRight ? 1 : 0);
        me.d += steer * dt * 4.5 * Math.min(1, me.v / 4 + 0.3);
        me.steer = THREE.MathUtils.lerp(me.steer || 0, steer, dt * 6);
      } else me.v = Math.max(4, me.v - 4 * dt);
      // AI
      this.riders.slice(1).forEach((r, i) => {
        if (r.done) { r.v = Math.max(4, r.v - 4 * dt); return; }
        const tgt = this.base + i * 0.35 + Math.sin(this.time * 0.4 + r.noise) * 0.8 + (r.prog < me.prog - 25 ? 1.2 : 0) + (r.prog > me.prog + 40 ? -1 : 0);
        r.v += THREE.MathUtils.clamp(tgt - r.v, -3, 4) * dt;
        let want = at(r.s).curve ? -3.5 : r.pref * 0.6;
        for (const o of this.riders) if (o !== r && o.prog > r.prog && o.prog - r.prog < 4 && Math.abs(o.d - r.d) < 1.6) want = o.d + (o.d > -2 ? -2.2 : 2.2);
        r.d += THREE.MathUtils.clamp(want - r.d, -1, 1) * dt * 1.6;
      });
      for (const r of this.riders) {
        r.v = Math.max(0, r.v);
        if (Math.abs(r.d) > HW - 0.5) { r.d = Math.sign(r.d) * (HW - 0.5); r.v *= 1 - 1.5 * dt; if (r === me && r.v > 3) this.ctx.sfx('bump'); }
        for (const o of this.riders) if (o !== r) { const ds = o.s - r.s, dd = o.d - r.d; if (Math.abs(ds) < 2.2 && Math.abs(dd) < 1.1) { r.d -= Math.sign(dd || 1) * dt * 2; if (ds > 0 && ds < 2.2) r.v *= 1 - dt; } }
        const a = at(r.s), k = a.curve ? RR / (RR + r.d) : 1, ds = r.v * dt * k;
        r.s += ds; r.prog += ds;
        if (!r.done && r.prog >= L * LAPS) { r.done = true; r.time = this.time; r.place = ++this.finished; if (r === me) this.finishRace(); }
      }
    }
    for (const r of this.riders) {
      const a = at(r.s); r.h.position.copy(P(r.s, r.d));
      r.h.rotation.y = Math.atan2(-a.dz, a.dx) + (r === me ? (me.steer || 0) * 0.25 : 0);
      animateHorse(r.h, r.v, dt);
      if (r === me && r.v > 6 && Math.random() < dt * r.v * 0.12) this.ctx.sfx('hoof');
    }
    this.sun.position.set(me.h.position.x - 60, 70, me.h.position.z - 40); this.sun.target.position.copy(me.h.position);
    // camera
    const a = at(me.s), fwd = new THREE.Vector3(a.dx, 0, a.dz), side = new THREE.Vector3(a.nx, 0, a.nz), mp = me.h.position;
    let cp, look;
    if (this.camMode === 0) { cp = mp.clone().addScaledVector(fwd, -6.5).add(new THREE.Vector3(0, 3.6, 0)); look = mp.clone().addScaledVector(fwd, 5).setY(1.8); }
    else if (this.camMode === 1) { cp = mp.clone().addScaledVector(side, -12).addScaledVector(fwd, 2).setY(3.5); look = mp.clone().setY(1.5); }
    else { cp = mp.clone().addScaledVector(fwd, -0.4).setY(2.85); look = mp.clone().addScaledVector(fwd, 10).setY(2.2); }
    if (!this.camPos) this.camPos = cp.clone();
    this.camPos.lerp(cp, Math.min(1, dt * 4)); this.camera.position.copy(this.camPos); this.camera.lookAt(look);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 58 + me.v * 0.6, dt * 2); this.camera.updateProjectionMatrix();
    // hud
    const H = this.ctx.hud, q = s => H.querySelector(s);
    if (q('#bg-spd')) {
      q('#bg-spd').textContent = Math.round(me.v * 3.6);
      q('#bg-lap').textContent = `${Math.min(LAPS, Math.floor(me.prog / L) + 1)}/${LAPS}`;
      q('#bg-time').textContent = fmt(me.done ? me.time : this.time);
      q('#bg-st').style.width = this.stamina * 100 + '%';
      const order = [...this.riders].sort((x, y) => (x.done && y.done ? x.place - y.place : y.prog - x.prog));
      q('#bg-stand').innerHTML = order.map((r, i) => `<li><b style="width:14px">${i + 1}</b><span class="dot" style="background:${this.cols[this.riders.indexOf(r)]}"></span><span style="flex:1">${r === me ? this.ctx.t('you') : this.names[this.riders.indexOf(r)]}</span><span style="color:var(--mut)">${Math.min(100, Math.round((r.prog / (L * LAPS)) * 100))}%</span></li>`).join('');
    }
  }
  finishRace() {
    this.state = 'after'; const me = this.me, place = me.place;
    const score = Math.max(0, Math.round((5 - place) * 250 + Math.max(0, 120 - me.time) * 5));
    this.ctx.sfx(place === 1 ? 'win' : 'go');
    setTimeout(() => this.ctx.finish({ game: 'baige', score, win: place === 1, line: `${place}-${this.ctx.t('place')} · ${fmt(me.time)}` }), 1500);
  }
  resize() { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }
  dispose() {}
}
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
