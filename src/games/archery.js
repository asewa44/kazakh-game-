import * as THREE from 'three';
import { standardScene, makeYurt, makeFence, makeGrass, makePerson, mat, label } from '../world.js';
import { targetMesh } from '../hub.js';

export const MODES = { train: { dists: [20], wind: 0.6 }, champ: { dists: [20, 35, 50], wind: 1.5 }, wind: { dists: [35, 50], wind: 4 } };
const TR = 1.0, TY = 2.5, PER = 5;

export class Archery {
  constructor(ctx) {
    this.ctx = ctx;
    const { scene } = standardScene(); this.scene = scene;
    this.camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 2000);
    const lane = new THREE.Mesh(new THREE.BoxGeometry(10, 0.06, 72), mat('#d6d37c')); lane.position.set(0, 0.03, -28); lane.receiveShadow = true; scene.add(lane);
    for (const x of [-5.2, 5.2]) scene.add(makeFence([new THREE.Vector3(x, 0, 6), new THREE.Vector3(x, 0, -62)], { step: 3 }));
    for (let d = 10; d <= 55; d += 5) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: label(d + ' м', { w: 192, h: 96, font: 50 }) })); s.scale.set(1.1, 0.55, 1); s.position.set(5.6, 1.7, -d); scene.add(s); const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), mat('#2a1d14')); post.position.set(5.6, 0.7, -d); scene.add(post); }
    this.target = targetMesh(TR); this.target.scale.set(1, 1, 1); scene.add(this.target);
    this.target.userData.face.position.y = TY;
    // wind flag
    this.flag = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 6), mat('#eee')); pole.position.y = 3; this.flag.add(pole);
    this.cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8, 8, 2), mat('#b5452f', { side: THREE.DoubleSide })); this.cloth.geometry.translate(0.7, 0, 0); this.cloth.position.y = 5.5; this.flag.add(this.cloth);
    this.flag.position.set(-4.4, 0, -14); scene.add(this.flag);
    [[-16, -20], [-18, -40], [16, -30], [17, -8]].forEach(([x, z], i) => { const y = makeYurt(4 + (i % 2)); y.position.set(x, 0, z); y.lookAt(0, 0, -25); scene.add(y); });
    makeGrass(scene, 2500, 160, (x, z) => Math.abs(x) < 5.5 && z < 8 && z > -66);
    this.shooter = makePerson({ coat: '#8e2b22', hat: '#5a3a22' }); this.shooter.position.set(0, 0, 0); this.shooter.rotation.y = Math.PI; scene.add(this.shooter);
    const U = this.shooter.userData; U.arms[1].rotation.x = -Math.PI / 2; // left arm forward with bow
    this.bow = new THREE.Group();
    const limb = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.025, 6, 24, Math.PI * 0.8), mat('#5a3418')); limb.rotation.z = Math.PI / 2 - Math.PI * 0.4; this.bow.add(limb);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.18), mat('#d9b45a')); grip.position.x = 0.62; this.bow.add(grip);
    const tip = Math.sin(Math.PI * 0.4) * 0.62, tipx = Math.cos(Math.PI * 0.4) * 0.62;
    this.strGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(tipx, tip, 0), new THREE.Vector3(tipx, 0, 0), new THREE.Vector3(tipx, -tip, 0)]);
    this.bow.add(new THREE.Line(this.strGeo, new THREE.LineBasicMaterial({ color: '#f4ead2' })));
    this.bow.rotation.y = Math.PI / 2; this.bow.position.set(-0.32, 1.52, -0.75); this.bow.userData.tipx = tipx; this.bow.userData.tip = tip; scene.add(this.bow);
    this.nocked = makeArrow(); scene.add(this.nocked);
    this.arrows = []; this.mouse = new THREE.Vector2(0, 0.05); this.ray = new THREE.Raycaster(); this.camFollow = false;
    this._mm = e => { this.mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); };
    this._md = e => { if (e.button === 0 && e.target === ctx.canvas) this.draw(true); };
    this._mu = e => { if (e.button === 0) this.draw(false); };
    addEventListener('pointermove', this._mm); addEventListener('pointerdown', this._md); addEventListener('pointerup', this._mu);
  }
  start({ mode = 'champ' } = {}) {
    this.cfg = MODES[mode]; this.round = 0; this.score = 0; this.hits = []; this.arrows.forEach(a => this.scene.remove(a.m)); this.arrows = [];
    this.newRound();
  }
  newRound() { this.dist = this.cfg.dists[this.round]; this.left = PER; this.target.position.z = -this.dist; this.hits = []; this.newArrow(); this.hud(); this.pill(this.roundText()); }
  roundText() { const ru = this.ctx.lang === 'ru'; return this.round === 0 ? (ru ? `Первая стрела — ${this.dist} метров` : `Бірінші жебе — ${this.dist} метр`) : (ru ? `Раунд ${this.round + 1} — ${this.dist} метров` : `${this.round + 1}-раунд — ${this.dist} метр`); }
  newArrow() { this.wind = (Math.random() * 2 - 1) * this.cfg.wind; this.power = 0; this.drawing = false; this.state = 'aim'; this.holdT = 0; this.nocked.visible = true; this.cloth.rotation.y = this.wind > 0 ? 0 : Math.PI; this.camFollow && (this.camPos = null); }
  hud() {
    const t = this.ctx.t;
    this.ctx.hud.innerHTML = `
      <div class="card hbox" style="left:16px;top:60px;min-width:190px"><div class="eyebrow">${t('round').toUpperCase()} ${this.round + 1}/${this.cfg.dists.length} · ${this.dist} м</div>
        <div class="big" id="ar-score">${this.score}</div><div>${t('score')}</div>
        <div style="margin-top:8px;color:var(--mut)">${t('arrows')}: <b style="color:var(--ink)">${this.left}/${PER}</b></div>
        <div style="margin-top:4px;color:var(--mut)">${t('wind')}: <b style="color:var(--ink)" id="ar-wind"></b></div></div>
      <div class="card inset"><div class="eyebrow">${t('target').toUpperCase()}</div><canvas id="ar-inset" width="300" height="300"></canvas></div>
      <div class="card power"><span class="lbl">${t('pull')}</span><div class="bar"><i id="pw" style="width:0%"></i></div><span class="pct" id="pwp">0%</span></div>
      <svg class="cross" id="ar-cross" viewBox="0 0 30 30"><circle cx="15" cy="15" r="9" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M15 0v9M15 21v9M0 15h9M21 15h9" stroke="#fff" stroke-width="1.6"/><circle cx="15" cy="15" r="1.6" fill="#f1d48c"/></svg>
      <div class="keys" style="bottom:86px">${t('archKeys')}</div><div class="pill" id="ar-pill" style="opacity:0"></div>`;
    this.drawInset();
  }
  pill(txt) { const p = this.ctx.hud.querySelector('#ar-pill'); if (!p) return; p.textContent = txt; p.style.opacity = 1; clearTimeout(this.pt); this.pt = setTimeout(() => (p.style.opacity = 0), 2600); }
  drawInset() {
    const c = this.ctx.hud.querySelector('#ar-inset'); if (!c) return; const x = c.getContext('2d');
    const cols = ['#f4efe2', '#f4efe2', '#2a2a2a', '#2a2a2a', '#2b6fb5', '#2b6fb5', '#c8402e', '#c8402e', '#f1c232', '#f1c232'];
    x.fillStyle = '#c9a46a'; x.fillRect(0, 0, 300, 300);
    for (let i = 0; i < 10; i++) { x.beginPath(); x.arc(150, 150, 140 * (1 - i / 10), 0, 7); x.fillStyle = cols[i]; x.fill(); x.strokeStyle = '#0004'; x.stroke(); }
    this.hits.forEach((h, i) => { x.beginPath(); x.arc(150 + h.x / TR * 140, 150 - h.y / TR * 140, 7, 0, 7); x.fillStyle = i === this.hits.length - 1 ? '#3fe08a' : '#111'; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke(); });
  }
  draw(on) {
    if (this.state !== 'aim' && on) return;
    if (on) { this.drawing = true; this.ctx.sfx('creak'); }
    else if (this.drawing) { this.drawing = false; if (this.power > 0.08) this.shoot(); else this.power = 0; }
  }
  keydown(e) { if (e.code === 'KeyC') this.camFollow = !this.camFollow; if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) this.draw(true); } }
  keyup(e) { if (e.code === 'Space') this.draw(false); }
  aimPoint() {
    const sway = this.holdT > 2 ? (this.holdT - 2) * 0.006 : 0, t = performance.now() / 1000;
    const m = this.mouse.clone().add(new THREE.Vector2(Math.sin(t * 2.3) * (0.002 + sway), Math.cos(t * 1.7) * (0.002 + sway)));
    this.ray.setFromCamera(m, this.camera);
    const r = this.ray.ray, tt = (-this.dist - r.origin.z) / r.direction.z; return r.origin.clone().addScaledVector(r.direction, tt);
  }
  shoot() {
    const o = this.bowNock(), aim = this.aimPoint(), dir = aim.sub(o).normalize(), sp = 26 + this.power * 44;
    const m = makeArrow(); m.position.copy(o); this.scene.add(m);
    this.arrows.push({ m, v: dir.multiplyScalar(sp), fly: true });
    this.cur = this.arrows.at(-1); this.nocked.visible = false; this.state = 'fly'; this.left--; this.power = 0; this.ctx.sfx('twang');
  }
  bowNock() { return new THREE.Vector3(-0.32, 1.52, -0.75 + 0.05); }
  update(dt) {
    if (!this.cfg) return;
    if (this.drawing) { this.power = Math.min(1, this.power + dt / 1.1); this.holdT += dt; }
    // bow string & arm
    const pull = this.power * 0.5, tx = this.bow.userData.tipx, ty = this.bow.userData.tip;
    this.strGeo.setFromPoints([new THREE.Vector3(tx, ty, 0), new THREE.Vector3(tx - 0.05 - pull, 0, 0), new THREE.Vector3(tx, -ty, 0)]);
    this.shooter.userData.arms[0].rotation.x = -Math.PI / 2 + 0.15; this.shooter.userData.arms[0].rotation.z = -0.5; this.shooter.userData.arms[0].position.z = -pull * 0.6;
    if (this.state === 'aim') { const a = this.aimPoint(), o = this.bowNock(); this.nocked.position.copy(o).add(new THREE.Vector3(0, 0, pull + 0.35)); this.nocked.lookAt(a); }
    const cloth = this.cloth.geometry.attributes.position, t = performance.now() / 1000;
    for (let i = 0; i < cloth.count; i++) { const x = cloth.getX(i); cloth.setZ(i, Math.sin(x * 4 - t * (4 + Math.abs(this.wind) * 2)) * 0.12 * x); }
    cloth.needsUpdate = true;
    for (const a of this.arrows) if (a.fly) {
      a.v.y -= 9.8 * dt; a.v.x += this.wind * 0.55 * dt;
      const prev = a.m.position.clone(); a.m.position.addScaledVector(a.v, dt); a.m.lookAt(a.m.position.clone().add(a.v));
      const fz = -this.dist + 0.13;
      if (prev.z > fz && a.m.position.z <= fz) {
        const k = (prev.z - fz) / (prev.z - a.m.position.z), hp = prev.clone().lerp(a.m.position, k);
        const hx = hp.x, hy = hp.y - TY, r = Math.hypot(hx, hy);
        if (r < TR) { a.m.position.copy(hp); a.fly = false; const pts = Math.max(1, 10 - Math.floor(r / (TR / 10))); this.hit(pts, hx, hy, hp); continue; }
      }
      if (a.m.position.y < 0.05 || a.m.position.z < -70) { a.m.position.y = Math.max(a.m.position.y, 0.05); a.fly = false; this.hit(0); }
    }
    // camera
    const base = new THREE.Vector3(-1.7, 2.6, 4.2), look = new THREE.Vector3(0, TY - 0.2, -this.dist);
    let cp = base, cl = look;
    if (this.camFollow && this.cur?.fly) { cp = this.cur.m.position.clone().add(new THREE.Vector3(-0.6, 0.5, 2.5)); cl = this.cur.m.position.clone().add(new THREE.Vector3(0, 0, -8)); }
    if (!this.camPos) { this.camPos = cp.clone(); this.camLook = cl.clone(); }
    this.camPos.lerp(cp, Math.min(1, dt * 5)); this.camLook.lerp(cl, Math.min(1, dt * 5));
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook);
    const H = this.ctx.hud, pw = H.querySelector('#pw');
    if (pw) { pw.style.width = this.power * 100 + '%'; H.querySelector('#pwp').textContent = Math.round(this.power * 100) + '%'; const w = H.querySelector('#ar-wind'); w.textContent = `${this.wind > 0 ? '→' : '←'} ${Math.abs(this.wind).toFixed(1)} м/с`;
      const cr = H.querySelector('#ar-cross'); cr.style.left = (this.mouse.x + 1) / 2 * innerWidth + 'px'; cr.style.top = (1 - this.mouse.y) / 2 * innerHeight - 74 + 'px'; cr.style.display = this.state === 'aim' ? '' : 'none'; }
  }
  hit(pts, hx, hy, hp) {
    this.score += pts;
    if (pts) { this.hits.push({ x: hx, y: hy }); this.ctx.sfx(pts >= 9 ? 'win' : 'thud'); this.float(hp, '+' + pts); } else { this.pill(this.ctx.lang === 'ru' ? 'Промах!' : 'Тимеді!'); this.ctx.sfx('miss'); }
    const H = this.ctx.hud; H.querySelector('#ar-score').textContent = this.score; this.drawInset();
    setTimeout(() => {
      if (this.left > 0) { this.newArrow(); this.hud(); }
      else if (this.round < this.cfg.dists.length - 1) { this.round++; this.arrows.forEach(a => this.scene.remove(a.m)); this.arrows = []; this.newRound(); this.newArrow(); }
      else { const max = this.cfg.dists.length * PER * 10; this.ctx.finish({ game: 'archery', score: this.score, win: this.score >= max * 0.6, line: `${this.score} / ${max}` }); }
    }, 1100);
  }
  float(pos, txt) { const v = pos.clone().project(this.camera), el = document.createElement('div'); el.className = 'float'; el.textContent = txt; el.style.left = (v.x + 1) / 2 * innerWidth + 'px'; el.style.top = (1 - v.y) / 2 * innerHeight - 110 + 'px'; this.ctx.hud.appendChild(el); setTimeout(() => el.remove(), 1300); }
  resize() { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }
  dispose() { removeEventListener('pointermove', this._mm); removeEventListener('pointerdown', this._md); removeEventListener('pointerup', this._mu); }
}

function makeArrow() {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.8, 5), mat('#c9a46a')); shaft.rotation.x = Math.PI / 2; g.add(shaft);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 5), mat('#555', { metalness: 0.6 })); tip.rotation.x = Math.PI / 2; tip.position.z = 0.44; g.add(tip);
  for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.14), mat('#b5452f', { side: THREE.DoubleSide })); f.position.z = -0.34; f.rotation.set(Math.PI / 2, (i * Math.PI * 2) / 3, 0); f.position.x = Math.cos(i * 2.1) * 0.02; f.position.y = Math.sin(i * 2.1) * 0.02; g.add(f); }
  g.traverse(o => o.isMesh && (o.castShadow = true));
  return g;
}
