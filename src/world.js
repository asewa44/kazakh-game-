import * as THREE from 'three';

export const rand = (a, b) => a + Math.random() * (b - a);
let seed = 7;
export const srand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export function mat(color, { flat, ...o } = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: !!flat, ...o });
}

export function makeSky(scene) {
  const g = new THREE.SphereGeometry(900, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color('#8fb3c9') }, mid: { value: new THREE.Color('#f3d9a8') }, bot: { value: new THREE.Color('#f7c27e') }, sun: { value: new THREE.Vector3(-0.6, 0.18, -0.78).normalize() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 top,mid,bot,sun; varying vec3 vP;
      void main(){ float h=vP.y; vec3 c = mix(mid, top, smoothstep(0.05,0.6,h)); c = mix(bot, c, smoothstep(-0.05,0.08,h));
        float s = max(dot(vP, sun),0.); c += vec3(1.,.8,.5)*pow(s,40.)*0.9 + vec3(1.,.7,.4)*pow(s,6.)*0.25; gl_FragColor=vec4(c,1.); }`
  });
  const sky = new THREE.Mesh(g, m); sky.renderOrder = -1; scene.add(sky);
  scene.fog = new THREE.Fog('#efd3a4', 160, 900);
  return sky;
}

export function makeLights(scene, size = 80) {
  scene.add(new THREE.HemisphereLight('#fff3dc', '#5a6b3a', 1.15));
  const sun = new THREE.DirectionalLight('#ffd9a0', 2.4);
  sun.position.set(-60, 70, -40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const c = sun.shadow.camera; c.left = c.bottom = -size; c.right = c.top = size; c.near = 1; c.far = 300;
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);
  return sun;
}

export function makeGround(scene, size = 1200) {
  const g = new THREE.PlaneGeometry(size, size, 120, 120);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position, col = [];
  const a = new THREE.Color('#6f9a3a'), b = new THREE.Color('#8fae4a'), c = new THREE.Color('#5d8732'), t = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), d = Math.hypot(x, z);
    const n = Math.sin(x * 0.05) * Math.cos(z * 0.04) + Math.sin(x * 0.013 + z * 0.02);
    if (d > 160) pos.setY(i, (n + 1) * Math.min((d - 160) / 60, 1) * 4);
    t.copy(a).lerp(n > 0 ? b : c, Math.abs(n) * 0.5 + srand() * 0.15);
    col.push(t.r, t.g, t.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  m.receiveShadow = true; scene.add(m);
  return m;
}

export function makeMountains(scene, r = 380, n = 26) {
  const grp = new THREE.Group();
  const rock = mat('#9aa7b8', { flat: true }), rock2 = mat('#8796aa', { flat: true }), snow = mat('#f4f1ea', { flat: true });
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + srand() * 0.2;
    const h = 60 + srand() * 90, w = 50 + srand() * 50;
    const m = new THREE.Mesh(new THREE.ConeGeometry(w, h, 5 + (i % 3)), i % 2 ? rock : rock2);
    const rr = r + srand() * 80;
    m.position.set(Math.cos(ang) * rr, h / 2 - 4, Math.sin(ang) * rr);
    m.rotation.y = srand() * 3;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.355, h * 0.32, 5 + (i % 3)), snow);
    cap.position.y = h * 0.34; m.add(cap);
    grp.add(m);
  }
  scene.add(grp); return grp;
}

function ornamentTexture(bg = '#b5452f', fg = '#f1d48c') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 32;
  const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 256, 32);
  x.strokeStyle = fg; x.lineWidth = 2.5;
  for (let i = 0; i < 8; i++) {
    const cx = i * 32 + 16; x.beginPath();
    x.moveTo(cx - 12, 22); x.bezierCurveTo(cx - 12, 6, cx - 2, 6, cx, 16); x.bezierCurveTo(cx + 2, 6, cx + 12, 6, cx + 12, 22);
    x.moveTo(cx - 6, 20); x.quadraticCurveTo(cx - 6, 12, cx - 1, 16); x.moveTo(cx + 6, 20); x.quadraticCurveTo(cx + 6, 12, cx + 1, 16);
    x.stroke();
  }
  x.fillStyle = fg; x.fillRect(0, 0, 256, 2); x.fillRect(0, 30, 256, 2);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(4, 1); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let ornTex;
export function makeYurt(r = 4) {
  ornTex ??= ornamentTexture();
  const g = new THREE.Group();
  const felt = mat('#f5efe2'), wood = mat('#8a5a32'), red = mat('#b5452f');
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * 0.55, 28, 1, true), felt);
  wall.position.y = r * 0.275; g.add(wall);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, r * 0.12, 28, 1, true), new THREE.MeshStandardMaterial({ map: ornTex, roughness: 0.8 }));
  band.position.y = r * 0.47; g.add(band);
  const roof = new THREE.Mesh(new THREE.SphereGeometry(r * 1.02, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.36), felt);
  roof.scale.y = 0.62; roof.position.y = r * 0.55 - r * 1.02 * Math.cos(Math.PI * 0.36) * 0.62 + 0.05; g.add(roof);
  const top = new THREE.Mesh(new THREE.TorusGeometry(r * 0.22, r * 0.04, 6, 20), wood);
  top.rotation.x = Math.PI / 2; top.position.y = r * 0.55 + r * 1.02 * 0.62 * (1 - Math.cos(Math.PI * 0.36)) + r * 0.02; g.add(top);
  for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(r * 0.44, r * 0.03, r * 0.03), wood); s.position.copy(top.position); s.rotation.y = i * Math.PI / 4; g.add(s); }
  const door = new THREE.Mesh(new THREE.BoxGeometry(r * 0.36, r * 0.46, r * 0.06), red);
  door.position.set(0, r * 0.23, r * 0.99); g.add(door);
  const dorn = new THREE.Mesh(new THREE.PlaneGeometry(r * 0.3, r * 0.08), new THREE.MeshStandardMaterial({ map: ornTex }));
  dorn.position.set(0, r * 0.34, r * 1.03); g.add(dorn);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

export function makeFence(points, { post = '#6b3f22', rail = '#8a5a32', step = 3, h = 1.2, closed = false } = {}) {
  const g = new THREE.Group(), pm = mat(post), rm = mat(rail);
  const pts = closed ? [...points, points[0]] : points;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], len = a.distanceTo(b), n = Math.max(1, Math.round(len / step));
    for (let k = 0; k < n; k++) {
      const p = a.clone().lerp(b, k / n);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, h * 1.1, 0.18), pm); m.position.set(p.x, h * 0.55, p.z); m.castShadow = true; g.add(m);
    }
    for (const y of [h * 0.45, h * 0.9]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, len), rm);
      r.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2); r.lookAt(b.x, y, b.z); r.castShadow = true; g.add(r);
    }
  }
  if (!closed) { const p = pts.at(-1); const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, h * 1.1, 0.18), pm); m.position.set(p.x, h * 0.55, p.z); g.add(m); }
  return g;
}

export function makeGrass(scene, count = 1500, area = 220, avoid = () => false) {
  const geo = new THREE.ConeGeometry(0.12, 0.45, 3); geo.translate(0, 0.22, 0);
  const m = new THREE.InstancedMesh(geo, mat('#7aa83e', { flat: true }), count);
  const d = new THREE.Object3D(); let i = 0;
  while (i < count) {
    const x = (srand() - 0.5) * area, z = (srand() - 0.5) * area;
    if (avoid(x, z)) continue;
    d.position.set(x, 0, z); d.rotation.set((srand() - 0.5) * 0.4, srand() * 3, (srand() - 0.5) * 0.4); d.scale.setScalar(0.6 + srand() * 1.2);
    d.updateMatrix(); m.setMatrixAt(i++, d.matrix);
  }
  scene.add(m); return m;
}

export function makePerson({ coat = '#9b2f24', hat = '#6b4a2a', trim = '#e8c66a', skin = '#e0b48a' } = {}) {
  const g = new THREE.Group();
  const cm = mat(coat), tm = mat(trim), sm = mat(skin), hm = mat(hat), dark = mat('#2a1d14');
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.38, 0.95, 10), cm); body.position.y = 1.15; g.add(body);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.45, 10), cm); skirt.position.y = 0.6; g.add(skirt);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.08, 10), tm); belt.position.y = 0.86; g.add(belt);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), sm); head.position.y = 1.83; g.add(head);
  const hatB = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.18, 12), hm); hatB.position.y = 1.98; g.add(hatB);
  const hatT = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8, 0, 6.3, 0, 1.4), mat('#b5452f')); hatT.position.y = 2.04; g.add(hatT);
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 6, 16), hm); brim.rotation.x = Math.PI / 2; brim.position.y = 1.92; g.add(brim);
  const legs = [];
  for (const s of [-1, 1]) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.45, 8), dark); l.position.set(0.13 * s, 0.22, 0); g.add(l); legs.push(l);
  }
  const arms = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(0.33 * s, 1.5, 0);
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.6, 8), cm); a.position.y = -0.3; pivot.add(a);
    const hnd = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), sm); hnd.position.y = -0.62; pivot.add(hnd);
    g.add(pivot); arms.push(pivot);
  }
  g.userData = { arms, legs, body, head };
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function makeHorse(color = '#7a4a26', mane = '#2a1a10') {
  const g = new THREE.Group(), bm = mat(color), mm = mat(mane), hoof = mat('#222');
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.25, 6, 12), bm); body.rotation.z = Math.PI / 2; body.position.y = 1.35; g.add(body);
  const neck = new THREE.Group(); neck.position.set(0.75, 1.55, 0); g.add(neck);
  const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.9, 10), bm); nk.position.set(0.2, 0.35, 0); nk.rotation.z = -0.65; neck.add(nk);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, 0.26), bm); head.position.set(0.62, 0.72, 0); head.rotation.z = -0.5; neck.add(head);
  const mn = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.8, 0.06), mm); mn.position.set(0.05, 0.45, 0); mn.rotation.z = -0.65; neck.add(mn);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 4), bm); e.position.set(0.42, 0.95, 0.08 * s); neck.add(e); }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.12, 0.85, 6), mm); tail.position.set(-1.1, 1.2, 0); tail.rotation.z = -0.5; g.add(tail);
  const legs = [];
  const lp = [[0.55, 0.22], [0.55, -0.22], [-0.6, 0.22], [-0.6, -0.22]];
  for (const [x, z] of lp) {
    const p = new THREE.Group(); p.position.set(x, 1.15, z);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 1.05, 6), bm); l.position.y = -0.52; p.add(l);
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.12, 6), hoof); h.position.y = -1.08; p.add(h);
    g.add(p); legs.push(p);
  }
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.7), mat('#b5452f')); saddle.position.set(0, 1.8, 0); g.add(saddle);
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.5, 0.9), mat('#d9b45a')); cloth.position.set(0, 1.6, 0); cloth.scale.set(1, 1, 0.98); g.add(cloth);
  g.userData = { legs, neck, tail, phase: Math.random() * 6 };
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function animateHorse(h, speed, dt) {
  const u = h.userData; u.phase += dt * (4 + speed * 0.6);
  const amp = Math.min(0.9, 0.15 + speed * 0.05), p = u.phase;
  const off = [0, 0.35, Math.PI, Math.PI + 0.35];
  u.legs.forEach((l, i) => (l.rotation.z = Math.sin(p + off[i]) * amp));
  u.neck.rotation.z = Math.sin(p * 2) * 0.06 * Math.min(1, speed / 6);
  u.tail.rotation.x = Math.sin(p * 1.3) * 0.2;
  h.children[0].position.y = 1.35 + Math.abs(Math.sin(p)) * 0.08 * Math.min(1, speed / 5);
}

export function makeAsyk(color = '#efe6cf') {
  const g = new THREE.SphereGeometry(0.5, 10, 8);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const pinch = 1 - 0.28 * Math.exp(-(x * x) * 10);
    p.setXYZ(i, x * 1.25, y * 0.7 * pinch, z * 0.85 * pinch + (y > 0 ? 0.05 : 0));
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.55, flatShading: true }));
  m.castShadow = true; return m;
}

export function standardScene(renderer, { yurts = true } = {}) {
  const scene = new THREE.Scene();
  makeSky(scene); const sun = makeLights(scene); makeGround(scene); makeMountains(scene);
  return { scene, sun };
}

export function label(text, { bg = '#0f2a22', fg = '#f1d48c', w = 256, h = 96, font = 54 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, w, h);
  x.fillStyle = fg; x.font = `700 ${font}px Montserrat, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
