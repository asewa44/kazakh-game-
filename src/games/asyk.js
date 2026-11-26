import * as THREE from 'three';
import { standardScene, makeYurt, makeFence, makeGrass, makeAsyk, makePerson, mat } from '../world.js';
import { circlePts } from '../hub.js';

const RING = 2.6, R = 0.3;
export const MODES = {
  learn: { n: 5, shots: 99, line: 5, osc: 0.8, layout: 'line' },
  sniper: { n: 6, shots: 5, line: 1.6, osc: 1.2, layout: 'line' },
  hard: { n: 10, shots: 6, line: 0, osc: 1.7, layout: 'circle' },
};

export class Asyk {
  constructor(ctx) {
    this.ctx = ctx;
    const { scene } = standardScene(); this.scene = scene;
    this.camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 2000);
    const sand = new THREE.Mesh(new THREE.CylinderGeometry(8, 8.4, 0.3, 60), mat('#e6cc94')); sand.position.y = 0.0; sand.receiveShadow = true; scene.add(sand);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(RING, 0.05, 4, 64), mat('#fffaf0')); ring.rotation.x = Math.PI / 2; ring.position.y = 0.16; scene.add(ring);
    const line = new THREE.Mesh(new THREE.BoxGeometry(3, 0.02, 0.08), mat('#fffaf0')); line.position.set(0, 0.16, 7); scene.add(line);
    scene.add(makeFence(circlePts(10.5, 22), { closed: true, step: 3 }));
    [[-14, -10], [0, -18], [14, -10], [-18, 6]].forEach(([x, z], i) => { const y = makeYurt(3.6 + (i % 2)); y.position.set(x, 0, z); y.lookAt(0, 0, 0); scene.add(y); });
    makeGrass(scene, 1800, 120, (x, z) => Math.hypot(x, z) < 8.6);
    this.thrower = makePerson({ coat: '#2b5b78' }); this.thrower.position.set(1.5, 0, 8.4); this.thrower.rotation.y = Math.PI; scene.add(this.thrower);
    this.aimGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]);
    this.aim = new THREE.Line(this.aimGeo, new THREE.LineDashedMaterial({ color: '#fff3c4', dashSize: 0.25, gapSize: 0.15 })); scene.add(this.aim);
  }
  start({ mode = 'learn', color = '#c8402e' } = {}) {
    this.mode = mode; this.cfg = MODES[mode]; this.color = color;
    (this.bodies || []).forEach(b => this.scene.remove(b.mesh));
    this.bodies = [];
    const n = this.cfg.n;
    for (let i = 0; i < n; i++) {
      const m = makeAsyk(); m.scale.setScalar(0.6);
      let x, z;
      if (this.cfg.layout === 'line') { x = (i - (n - 1) / 2) * 0.66; z = 0; }
      else { const a = (i / n) * Math.PI * 2; x = Math.cos(a) * 1.5; z = Math.sin(a) * 1.5; m.rotation.y = -a; }
      m.position.set(x, 0.36, z); this.scene.add(m);
      this.bodies.push({ mesh: m, p: new THREE.Vector2(x, z), v: new THREE.Vector2(), w: 0, mass: 1, out: false });
    }
    if (!this.saqa) { this.saqa = makeAsyk(color); this.saqa.scale.setScalar(0.72); this.scene.add(this.saqa); }
    this.saqa.material.color.set(color);
    this.s = { mesh: this.saqa, p: new THREE.Vector2(), v: new THREE.Vector2(), y: 0, vy: 0, w: 0, mass: 1.6 };
    this.score = 0; this.shots = this.cfg.shots; this.angle = 0; this.power = 0; this.charging = false; this.phase = 'aim'; this.t = 0; this.osc = 0;
    this.resetSaqa(); this.hud(); this.camPos = new THREE.Vector3(0, 3.4, 13); this.camLook = new THREE.Vector3(0, 0, 0);
  }
  resetSaqa() { this.s.p.set(0, 7.2); this.s.v.set(0, 0); this.s.y = 0; this.s.vy = 0; this.phase = 'aim'; this.power = 0; this.thrower.userData.arms[1].rotation.x = 0; }
  hud() {
    const t = this.ctx.t, left = this.bodies.filter(b => !b.out).length;
    this.ctx.hud.innerHTML = `
      <div class="card hbox" style="left:16px;top:60px;min-width:190px"><div class="eyebrow">АСЫҚ АТУ 3D</div>
        <div class="big" id="as-score">${this.score}</div><div>${t('score')}</div>
        <div style="margin-top:8px;color:var(--mut)">${t('shots')}: <b style="color:var(--ink)">${this.cfg.shots > 50 ? '∞' : this.shots}</b> · Асық: <b style="color:var(--ink)">${left}</b></div></div>
      <div class="card power p"><span class="lbl">${t('power')}</span><div class="bar"><i id="pw" style="width:0%"></i></div><span class="pct" id="pwp">0%</span>
        <span class="lbl">${t('angle')}</span><input type="range" id="ang" min="-30" max="30" value="${Math.round(this.angle * 57.3)}">
        <button class="btn" id="fire" style="min-height:36px;padding:6px 16px">${t('shoot')}</button></div>
      <div class="keys" style="bottom:86px">${t('asykKeys')}</div>`;
    const ang = this.ctx.hud.querySelector('#ang'); ang.oninput = () => (this.angle = ang.value / 57.3);
    const fire = this.ctx.hud.querySelector('#fire');
    fire.onpointerdown = e => { e.preventDefault(); this.charge(true); };
    fire.onpointerup = fire.onpointerleave = () => this.charging && this.charge(false);
  }
  charge(on) {
    if (this.phase !== 'aim') return;
    if (on) { this.charging = true; this.osc = 0; }
    else if (this.charging) { this.charging = false; this.throw(); }
  }
  throw() {
    const sp = 5 + this.power * 15, d = new THREE.Vector2(Math.sin(this.angle), -Math.cos(this.angle));
    this.s.v.copy(d.multiplyScalar(sp)); this.s.vy = 1.2 + this.power * 0.9; this.s.y = 0.6; this.s.w = 14;
    this.phase = 'fly'; this.t = 0; if (this.cfg.shots < 50) this.shots--;
    this.thrower.userData.arms[1].rotation.x = -2.2; this.ctx.sfx('whoosh'); this.hud();
  }
  keydown(e) {
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) this.charge(true); }
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.turn = -1;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') this.turn = 1;
  }
  keyup(e) { if (e.code === 'Space') this.charge(false); if (['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'].includes(e.code)) this.turn = 0; }
  update(dt) {
    if (!this.bodies) return;
    if (this.turn && this.phase === 'aim') { this.angle = THREE.MathUtils.clamp(this.angle + this.turn * dt * 0.5, -0.52, 0.52); const a = this.ctx.hud.querySelector('#ang'); if (a) a.value = Math.round(this.angle * 57.3); }
    if (this.charging) { this.osc += dt * this.cfg.osc; this.power = 1 - Math.abs(1 - (this.osc % 2)); }
    const pw = this.ctx.hud.querySelector('#pw'); if (pw) { pw.style.width = (this.power * 100).toFixed(0) + '%'; this.ctx.hud.querySelector('#pwp').textContent = (this.power * 100).toFixed(0) + '%'; }
    this.thrower.userData.arms[1].rotation.x = this.charging ? -0.6 - this.power * 1.2 : THREE.MathUtils.lerp(this.thrower.userData.arms[1].rotation.x, 0, dt * 2);
    // physics with substeps
    const all = [this.s, ...this.bodies.filter(b => !b.out)];
    const steps = 4, h = dt / steps;
    for (let k = 0; k < steps; k++) {
      for (const b of all) {
        if (b === this.s && this.phase === 'fly') {
          if (b.y > 0 || b.vy > 0) { b.vy -= 18 * h; b.y += b.vy * h; if (b.y <= 0) { b.y = 0; b.vy = Math.abs(b.vy) > 2 ? -b.vy * 0.25 : 0; b.v.multiplyScalar(0.82); this.ctx.sfx('tap'); } }
        }
        const sp = b.v.length();
        if (sp > 0) { const air = b === this.s && b.y > 0.05; const f = air ? 0.2 : (b === this.s ? 5 : 4.2); const ns = Math.max(0, sp - f * h); b.v.multiplyScalar(sp ? ns / sp : 0); b.p.addScaledVector(b.v, h); }
        b.w *= 1 - h * 1.5;
      }
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j];
        if ((a === this.s && a.y > 0.45) || (b === this.s && b.y > 0.45)) continue;
        const d = b.p.clone().sub(a.p), dist = d.length();
        if (dist < R * 2 && dist > 1e-4) {
          const n = d.divideScalar(dist), rel = a.v.clone().sub(b.v).dot(n);
          if (rel > 0) {
            const jimp = (1.85 * rel) / (1 / a.mass + 1 / b.mass);
            a.v.addScaledVector(n, -jimp / a.mass); b.v.addScaledVector(n, jimp / b.mass);
            a.w += (Math.random() - 0.5) * 30; b.w += (Math.random() - 0.5) * 40; if (rel > 1.5) this.ctx.sfx('knock');
          }
          const push = (R * 2 - dist) / 2; a.p.addScaledVector(n, -push); b.p.addScaledVector(n, push);
        }
      }
    }
    for (const b of all) { b.mesh.position.set(b.p.x, (b.y || 0) + 0.33, b.p.y); b.mesh.rotation.y += b.w * dt; if (b === this.s && b.y > 0) b.mesh.rotation.x += dt * 10; }
    // aim line
    this.aim.visible = this.phase === 'aim' && this.cfg.line > 0;
    if (this.aim.visible) { const o = new THREE.Vector3(this.s.p.x, 0.2, this.s.p.y), e = o.clone().add(new THREE.Vector3(Math.sin(this.angle), 0, -Math.cos(this.angle)).multiplyScalar(this.cfg.line)); this.aimGeo.setFromPoints([o, e]); this.aim.computeLineDistances(); }
    // camera
    const target = this.phase === 'fly' ? new THREE.Vector3(this.s.p.x * 0.5, 0, Math.min(this.s.p.y, 4) - 1) : new THREE.Vector3(0, 0, 0);
    const cpos = this.phase === 'fly' ? new THREE.Vector3(this.s.p.x * 0.4, 4.2, Math.max(this.s.p.y + 5.5, 6)) : new THREE.Vector3(Math.sin(this.angle) * -3, 3.4, 13);
    this.camPos.lerp(cpos, dt * 2.2); this.camLook.lerp(target, dt * 3); this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook);
    if (this.phase === 'fly') {
      this.t += dt;
      const moving = all.some(b => b.v.length() > 0.05) || this.s.y > 0;
      if ((!moving && this.t > 0.6) || this.t > 7) this.settle();
    }
  }
  settle() {
    let got = 0;
    for (const b of this.bodies) if (!b.out && b.p.length() > RING) { b.out = true; got++; this.float(b.mesh.position, '+10'); b.mesh.material = b.mesh.material.clone(); b.mesh.material.color.set('#f1d48c'); }
    if (got) { this.score += got * 10; this.ctx.sfx('win'); }
    const left = this.bodies.filter(b => !b.out).length;
    if (left === 0) { this.score += 20 + Math.max(0, this.cfg.shots < 50 ? this.shots * 5 : 0); this.hud(); return this.ctx.finish({ game: 'asyk', score: this.score, win: true, line: `${this.score} ${this.ctx.t('score').toLowerCase()}` }); }
    if (this.shots <= 0) { this.hud(); return this.ctx.finish({ game: 'asyk', score: this.score, win: false, line: `${this.score} ${this.ctx.t('score').toLowerCase()}` }); }
    this.resetSaqa(); this.hud();
  }
  float(pos, txt) {
    const v = pos.clone().project(this.camera); const el = document.createElement('div'); el.className = 'float'; el.textContent = txt;
    el.style.left = ((v.x + 1) / 2) * innerWidth + 'px'; el.style.top = ((1 - v.y) / 2) * innerHeight - 74 + 'px'; this.ctx.hud.appendChild(el); setTimeout(() => el.remove(), 1300);
  }
  resize() { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }
  dispose() {}
}
