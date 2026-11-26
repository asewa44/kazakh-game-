import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { standardScene, makeYurt, makeFence, makeGrass, makeAsyk, makePerson, makeHorse, animateHorse, mat, label } from './world.js';

export class Hub {
  constructor(renderer, onPick) {
    this.renderer = renderer; this.onPick = onPick;
    const { scene } = standardScene(renderer); this.scene = scene;
    this.camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 2000);
    this.camera.position.set(34, 18, 42);
    this.controls = new OrbitControls(this.camera, renderer.domElement);
    this.controls.target.set(0, 1, 0); this.controls.enableDamping = true; this.controls.maxPolarAngle = 1.42; this.controls.minDistance = 8; this.controls.maxDistance = 110;
    this.controls.autoRotate = true; this.controls.autoRotateSpeed = 0.35;
    this.zones = [];
    // yurts in a ring
    const ys = [[-14, -12, 4.2], [-4, -20, 5], [8, -16, 4], [18, -6, 3.6], [-22, 0, 3.8], [-18, 12, 3.4]];
    ys.forEach(([x, z, r]) => { const y = makeYurt(r); y.position.set(x, 0, z); y.lookAt(0, 0, 0); scene.add(y); });
    // asyk arena
    const sand = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.3, 0.25, 40), mat('#e3c991')); sand.position.set(-6, 0.12, 8); sand.receiveShadow = true; scene.add(sand);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.05, 4, 48), mat('#fff8e6')); ring.rotation.x = Math.PI / 2; ring.position.set(-6, 0.26, 8); scene.add(ring);
    for (let i = 0; i < 6; i++) { const a = makeAsyk(); a.scale.setScalar(0.5); a.position.set(-7.2 + i * 0.48, 0.42, 8); scene.add(a); }
    this.zone('asyk', sand, new THREE.Vector3(-6, 0, 8));
    // archery lane
    const lane = new THREE.Mesh(new THREE.BoxGeometry(6, 0.1, 22), mat('#d8d27a')); lane.position.set(16, 0.05, 12); lane.receiveShadow = true; scene.add(lane);
    scene.add(makeFence([new THREE.Vector3(13, 0, 1), new THREE.Vector3(13, 0, 23)], { step: 2.5 }));
    scene.add(makeFence([new THREE.Vector3(19, 0, 1), new THREE.Vector3(19, 0, 23)], { step: 2.5 }));
    const tgt = targetMesh(); tgt.position.set(16, 0, 3); scene.add(tgt);
    const archer = makePerson(); archer.position.set(16, 0, 21); archer.rotation.y = Math.PI; scene.add(archer);
    this.zone('archery', lane, new THREE.Vector3(16, 0, 12));
    // race track segment with horses
    this.horses = [];
    const cols = ['#7a4a26', '#3a2a20', '#c9a27a'];
    cols.forEach((c, i) => { const h = makeHorse(c); h.add(rider(['#2b5b78', '#9b2f24', '#3b6b3e'][i])); h.userData.ang = i * 0.5; scene.add(h); this.horses.push(h); });
    const track = new THREE.Mesh(new THREE.RingGeometry(40, 46, 80), mat('#b99a62')); track.rotation.x = -Math.PI / 2; track.position.y = 0.03; track.receiveShadow = true; scene.add(track);
    this.zone('baige', track, new THREE.Vector3(43, 0, 0));
    // togyz table
    const tbl = new THREE.Group(); tbl.position.set(4, 0, 2);
    const carpet = new THREE.Mesh(new THREE.BoxGeometry(5, 0.06, 3.6), mat('#9b2f24')); carpet.position.y = 0.03; tbl.add(carpet);
    const board = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.25, 1.4), mat('#8a5a32')); board.position.y = 0.2; board.castShadow = true; tbl.add(board);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 12), mat('#4a2c18')); hole.position.set(-1.6 + i * 0.4, 0.34, r ? 0.35 : -0.35); tbl.add(hole); }
    scene.add(tbl); this.zone('togyz', carpet, new THREE.Vector3(4, 0, 2));
    // labels
    const L = [['asyk', 'Асық ату', -6, 8], ['archery', 'Садақ ату', 16, 1], ['baige', 'Бәйге', 43, -6], ['togyz', 'Тоғызқұмалақ', 4, 2]];
    this.labels = L.map(([id, t, x, z]) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: label(t, { w: 384, font: 44 }), depthTest: false })); s.scale.set(4.8, 1.2, 1); s.position.set(x, 4.2, z); s.userData.zone = id; scene.add(s); this.zones.push({ id, mesh: s }); return s; });
    makeGrass(scene, 2600, 240, (x, z) => Math.hypot(x + 6, z - 8) < 6 || (x > 12 && x < 20 && z > 0 && z < 24) || (Math.hypot(x, z) > 39 && Math.hypot(x, z) < 47));
    scene.add(makeFence(circlePts(50, 48), { step: 3 }));
    this.ray = new THREE.Raycaster(); this.fly = null; this.time = 0;
    this._click = e => this.click(e); this._down = e => (this.downAt = [e.clientX, e.clientY]);
    renderer.domElement.addEventListener('pointerup', this._click); renderer.domElement.addEventListener('pointerdown', this._down);
  }
  zone(id, mesh, center) { this.zones.push({ id, mesh, center }); mesh.userData.zone = id; }
  click(e) {
    if (!this.active || !this.downAt || Math.hypot(e.clientX - this.downAt[0], e.clientY - this.downAt[1]) > 5) return;
    const p = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    this.ray.setFromCamera(p, this.camera);
    const hit = this.ray.intersectObjects(this.zones.map(z => z.mesh), false)[0];
    if (hit) this.focus(hit.object.userData.zone, true);
  }
  focus(id, pick) {
    const z = this.zones.find(z => z.id === id && z.center); if (!z) return;
    const to = z.center.clone(), from = this.controls.target.clone(), cfrom = this.camera.position.clone();
    const dir = cfrom.clone().sub(from).setY(0).normalize();
    const cto = to.clone().add(dir.multiplyScalar(14)).setY(8);
    this.fly = { t: 0, from, to, cfrom, cto, done: pick ? () => this.onPick(id) : null };
    this.controls.autoRotate = false;
  }
  resetView() { this.fly = { t: 0, from: this.controls.target.clone(), to: new THREE.Vector3(0, 1, 0), cfrom: this.camera.position.clone(), cto: new THREE.Vector3(34, 18, 42) }; this.controls.autoRotate = true; }
  update(dt) {
    this.time += dt;
    this.horses.forEach((h, i) => { h.userData.ang += dt * (0.16 + i * 0.012); const a = h.userData.ang, r = 42 + i * 1.5; h.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); h.rotation.y = -a - Math.PI / 2; animateHorse(h, 9, dt); });
    this.labels.forEach((s, i) => (s.position.y = 4.2 + Math.sin(this.time * 2 + i) * 0.15));
    if (this.fly) {
      const f = this.fly; f.t = Math.min(1, f.t + dt * 0.9); const k = f.t * f.t * (3 - 2 * f.t);
      this.controls.target.lerpVectors(f.from, f.to, k); this.camera.position.lerpVectors(f.cfrom, f.cto, k);
      if (f.t >= 1) { this.fly = null; f.done?.(); }
    }
    this.controls.update();
  }
  resize() { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }
}

function rider(coat) { const p = makePerson({ coat }); p.scale.setScalar(0.72); p.position.set(-0.05, 1.45, 0); p.rotation.y = Math.PI / 2; p.userData.legs.forEach(l => (l.visible = false)); p.userData.arms.forEach(a => (a.rotation.x = -0.9)); return p; }
export { rider };

export function circlePts(r, n) { const a = []; for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; a.push(new THREE.Vector3(Math.cos(t) * r, 0, Math.sin(t) * r)); } return a; }

export function targetTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  const cols = ['#f4efe2', '#f4efe2', '#2a2a2a', '#2a2a2a', '#2b6fb5', '#2b6fb5', '#c8402e', '#c8402e', '#f1c232', '#f1c232'];
  x.fillStyle = '#c9a46a'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 10; i++) { x.beginPath(); x.arc(256, 256, 240 * (1 - i / 10), 0, 7); x.fillStyle = cols[i]; x.fill(); x.strokeStyle = '#0005'; x.lineWidth = 2; x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function targetMesh(size = 1.6) {
  const g = new THREE.Group(); const wood = mat('#6b3f22');
  const face = new THREE.Mesh(new THREE.CylinderGeometry(size, size, 0.25, 40), [mat('#c9a46a'), new THREE.MeshStandardMaterial({ map: targetTexture(), roughness: 0.9 }), mat('#c9a46a')]);
  face.rotation.x = Math.PI / 2; face.position.y = size + 0.9; face.castShadow = true; g.add(face);
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.14, size * 2 + 1, 0.14), wood); l.position.set(s * size * 0.6, (size * 2 + 1) / 2 - 0.1, -0.35); l.rotation.x = 0.15; l.castShadow = true; g.add(l); }
  g.userData.face = face; return g;
}
