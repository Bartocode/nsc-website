/* NSC — procedural 3D Summit Vest (Three.js)
   Built from code: quilted shell, armholes, collar, hood with faux-fur trim,
   zipper, pockets and embroidered ibex decals. Swap for a scanned .glb later. */
import * as THREE from 'three';
import { RoomEnvironment } from 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/environments/RoomEnvironment.js';

const TAU = Math.PI * 2;
const H = 1.42, Y0 = -0.78;            // torso height + bottom
const NECK_Y = Y0 + H;                  // 0.64
const COLLAR_H = 0.2;
const SE = 2 / 2.5;                     // superellipse exponent (boxy torso)

// v, half-width, half-depth
const PROF = [[0, .5, .33], [.15, .505, .335], [.4, .5, .33], [.62, .525, .342], [.8, .535, .336], [.89, .505, .312], [.95, .405, .268], [1, .235, .205]];
const CH = [0, .15, .3, .45, .6, .75, .9, 1];   // quilt channel seams

function prof(v, k) {
  v = Math.min(1, Math.max(0, v));
  let i = 0; while (i < PROF.length - 2 && v > PROF[i + 1][0]) i++;
  const p0 = PROF[Math.max(i - 1, 0)], p1 = PROF[i], p2 = PROF[i + 1], p3 = PROF[Math.min(i + 2, PROF.length - 1)];
  const d = p2[0] - p1[0], t = (v - p1[0]) / d;
  const m1 = (p2[k] - p0[k]) / (p2[0] - p0[0] || 1) * d, m2 = (p3[k] - p1[k]) / (p3[0] - p1[0] || 1) * d;
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1[k] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[k] + (t3 - t2) * m2;
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wrap = (a) => { a = ((a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a; };

// armhole: normalized distance (1 = edge)
const HOLE_V = .728, HOLE_H = .218;
function holeW(v) { return .56 + .14 * (v - HOLE_V) / HOLE_H; }
function holeDist(th, v) {
  const ds = Math.min(Math.abs(wrap(th - Math.PI / 2)), Math.abs(wrap(th + Math.PI / 2)));
  const dv = (v - HOLE_V) / HOLE_H;
  return Math.sqrt((ds / holeW(v)) ** 2 + dv * dv);
}

function quilt(v) {
  let i = 0; while (i < CH.length - 2 && v > CH[i + 1]) i++;
  const f = (v - CH[i]) / (CH[i + 1] - CH[i]);
  const amp = i === CH.length - 2 ? .55 : 1;
  return Math.pow(Math.max(0, Math.sin(Math.PI * f)), .5) * amp;
}

// torso surface point; inset>0 pulls inward (lining), puffK scales quilting
function torso(th, v, inset = 0, puffK = 1, out = new THREE.Vector3()) {
  const a = prof(v, 1), b = prof(v, 2);
  const s = Math.sin(th), c = Math.cos(th);
  let x = a * Math.sign(s) * Math.pow(Math.abs(s), SE);
  let z = b * Math.sign(c) * Math.pow(Math.abs(c), SE);
  // horizontal normal of the superellipse (approx)
  let nx = x / (a * a), nz = z / (b * b); const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
  let p = quilt(v) * .048 * puffK;
  const hd = holeDist(th, v);
  p *= sstep(1.02, 1.35, hd);                       // flatten at armhole binding
  p *= sstep(0, .035, v);                            // flatten at hem
  p *= sstep(.012, .07, Math.abs(wrap(th)));         // flatten at zipper
  const zip = -.012 * Math.exp(-((wrap(th) / .03) ** 2));
  const d = p + zip - inset;
  x += nx * d; z += nz * d;
  z += .028 * Math.sin(Math.PI * Math.min(v, 1)) * (z > 0 ? 1 : .3); // chest volume
  return out.set(x, Y0 + H * v, z);
}

// collar surface (stand collar) h in [0,1]
function collar(th, h, inset = 0, out = new THREE.Vector3()) {
  const a = .235 + .03 * h, b = .205 + .03 * h;
  const s = Math.sin(th), c = Math.cos(th);
  let x = a * Math.sign(s) * Math.pow(Math.abs(s), .9);
  let z = b * Math.sign(c) * Math.pow(Math.abs(c), .9);
  const r = Math.hypot(x, z) || 1;
  let p = Math.pow(Math.max(0, Math.sin(Math.PI * h)), .5) * .03 * sstep(.012, .06, Math.abs(wrap(th)));
  const d = p - inset;
  x += x / r * d; z += z / r * d;
  z += .028 * Math.sin(Math.PI) * 0;
  return out.set(x, NECK_Y - .015 + COLLAR_H * h, z + .004);
}

// hood: ellipsoid around a virtual head, opening faces forward
const HOOD_C = new THREE.Vector3(0, .95, -.15), HOOD_R = new THREE.Vector3(.29, .37, .35);
const HOOD_A0 = .92, HOOD_CUT = .78, HOOD_CUT_A = 1.95;
const hoodRot = new THREE.Matrix4().makeRotationX(-.08);
function hood(al, be, off = 0, out = new THREE.Vector3()) {
  const k = 1 + off;
  out.set(HOOD_R.x * k * Math.sin(al) * Math.cos(be), HOOD_R.y * k * Math.sin(al) * Math.sin(be), HOOD_R.z * k * Math.cos(al));
  // quilt channels running parallel to the face opening + softer, less spherical crown
  const q = Math.pow(Math.max(0, Math.sin(Math.PI * ((al - HOOD_A0) / .55 % 1))), .5) * .022 * sstep(0, .7, Math.PI - al);
  const r = Math.hypot(out.x, out.y, out.z) || 1;
  out.multiplyScalar(1 + q / r);
  out.x *= .92 + .08 * Math.abs(Math.cos(be));         // flatter sides
  return out.applyMatrix4(hoodRot).add(HOOD_C);
}

/* -------- geometry builder for (u,v) parametric surfaces with numeric normals -------- */
function paramGeo(fn, nu, nv, keep, uvFn, flip = false) {
  const pos = [], nor = [], uv = [], idx = [];
  const P = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3();
  const e = 1e-3;
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv;
      fn(u, v, P);
      fn(u + e, v, A); A.sub(fn(u - e, v, B));
      fn(u, Math.min(1, v + e), B); const C = new THREE.Vector3(); fn(u, Math.max(0, v - e), C); B.sub(C);
      N.crossVectors(A, B).normalize(); if (flip) N.negate();
      pos.push(P.x, P.y, P.z); nor.push(N.x, N.y, N.z);
      const t = uvFn ? uvFn(u, v) : [u, v]; uv.push(t[0], t[1]);
    }
  }
  const row = nu + 1;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    if (keep && !keep((i + .5) / nu, (j + .5) / nv)) continue;
    const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
    flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/* -------- textures -------- */
async function svgImage(url, color) {
  const txt = await (await fetch(url)).text();
  const blob = new Blob([txt.replace(/currentColor/g, color)], { type: 'image/svg+xml' });
  const img = new Image(); img.src = URL.createObjectURL(blob);
  await img.decode();
  return img;
}

function makeShellMaps(ibex, logoColor, base, mobile) {
  const W = mobile ? 1024 : 2048, Hh = W / 2;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
  const g = cv.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, W, Hh);
  // fabric micro texture
  const id = g.getImageData(0, 0, W, Hh), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 7; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(id, 0, 0);
  // stitch lines on channel seams
  g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = W / 1024; g.setLineDash([W / 400, W / 600]);
  CH.slice(1, -1).forEach((v) => { const y = (1 - v) * Hh; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); });
  g.setLineDash([]);
  // bump canvas
  const bc = document.createElement('canvas'); bc.width = W; bc.height = Hh;
  const b = bc.getContext('2d'); b.fillStyle = '#000'; b.fillRect(0, 0, W, Hh);
  const put = (ctx, u, v, wUnits, img) => {
    const C = 2.8, w = (wUnits / C) * W, h = (wUnits * 339 / 438 / H) * Hh;
    ctx.drawImage(img, u * W - w / 2, (1 - v) * Hh - h / 2, w, h);
  };
  // chest (wearer's left) + back (upper right seen from behind)
  put(g, .5 / TAU, .795, .2, ibex.color); put(g, .5 / TAU, .795, .2, ibex.color); put(g, (Math.PI + .52) / TAU, .8, .27, ibex.color);
  put(b, .5 / TAU, .795, .2, ibex.white); put(b, (Math.PI + .52) / TAU, .8, .27, ibex.white);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const bump = new THREE.CanvasTexture(bc);
  return { map, bump };
}

function blobTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(.5, 'rgba(0,0,0,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export const COLORS = {
  arctic: { shell: '#efeee9', logo: '#0b0b0c', lining: '#2a2c30', rough: .52, coat: .12, sheen: .8 },
  onyx: { shell: '#0e0f11', logo: '#d4d7db', lining: '#08090a', rough: .34, coat: .4, sheen: .5 }
};

/* ============================================================ */
export async function createVest(container, opts = {}) {
  const mobile = Math.min(innerWidth, innerHeight) < 700;
  const o = Object.assign({ color: 'arctic', autoRotate: true, interactive: true, anchors: [], distance: 5.2, onFrame: null }, opts);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.75 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .55;

  const camera = new THREE.PerspectiveCamera(30, 1, .1, 50);
  const target = new THREE.Vector3(0, o.targetY ?? .22, 0);

  const key = new THREE.DirectionalLight(0xffffff, 2.1); key.position.set(-2.5, 3, 3.5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xbcd3ff, 2.6); rim.position.set(3, 2, -3); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xfff3e6, .6); fill.position.set(2, -1, 3); scene.add(fill);
  scene.add(new THREE.HemisphereLight(0xdfe8f0, 0x101214, .35));

  const vest = new THREE.Group(); scene.add(vest);

  /* ---- materials ---- */
  const [ibexBlack, ibexWhite, ibexLight] = await Promise.all([
    svgImage('assets/logo-ibex.svg', COLORS.arctic.logo), svgImage('assets/logo-ibex.svg', '#ffffff'), svgImage('assets/logo-ibex.svg', COLORS.onyx.logo)]);
  const maps = {
    arctic: makeShellMaps({ color: ibexBlack, white: ibexWhite }, COLORS.arctic.logo, COLORS.arctic.shell, mobile),
    onyx: makeShellMaps({ color: ibexLight, white: ibexWhite }, COLORS.onyx.logo, COLORS.onyx.shell, mobile)
  };
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: maps.arctic.map,
    roughness: .52, sheen: .8, sheenRoughness: .45, sheenColor: new THREE.Color('#ffffff'), clearcoat: .12, clearcoatRoughness: .5 });
  const trim = new THREE.MeshPhysicalMaterial({ color: COLORS.arctic.shell, roughness: .55, sheen: .6, sheenColor: new THREE.Color('#ffffff') });
  const lining = new THREE.MeshStandardMaterial({ color: COLORS.arctic.lining, roughness: .8, side: THREE.BackSide });
  const metal = new THREE.MeshStandardMaterial({ color: 0xc9cdd2, metalness: 1, roughness: .28 });
  const tape = new THREE.MeshStandardMaterial({ color: 0xcfd0cf, roughness: .6 });
  const welt = new THREE.MeshStandardMaterial({ color: 0xbdbcb7, roughness: .7 });

  const NU = mobile ? 180 : 300, NV = mobile ? 150 : 240;
  const keepTorso = (u, v) => holeDist(u * TAU, v) > 1;
  const torsoGeo = paramGeo((u, v, P) => torso(u * TAU, v, 0, 1, P), NU, NV, keepTorso);
  const torsoIn = paramGeo((u, v, P) => torso(u * TAU, v, .03, 0, P), NU >> 1, NV >> 1, keepTorso);
  vest.add(new THREE.Mesh(torsoGeo, shell));
  vest.add(new THREE.Mesh(torsoIn, lining));

  // collar
  const collarGeo = paramGeo((u, h, P) => collar(u * TAU, h, 0, P), NU >> 1, 30, null, (u, h) => [u, 1]);
  const collarMesh = new THREE.Mesh(collarGeo, trim); vest.add(collarMesh);
  vest.add(new THREE.Mesh(paramGeo((u, h, P) => collar(u * TAU, h, .028, P), NU >> 2, 8), lining));

  // hood
  const hoodFn = (u, w, P) => hood(HOOD_A0 + w * (Math.PI - HOOD_A0), u * TAU, 0, P);
  const keepHood = (u, w) => {
    const be = u * TAU, al = HOOD_A0 + w * (Math.PI - HOOD_A0);
    return !(Math.abs(wrap(be + Math.PI / 2)) < HOOD_CUT && al < HOOD_CUT_A);
  };
  vest.add(new THREE.Mesh(paramGeo(hoodFn, mobile ? 90 : 140, mobile ? 50 : 80, keepHood, null, true), trim));
  vest.add(new THREE.Mesh(paramGeo((u, w, P) => hood(HOOD_A0 + w * (Math.PI - HOOD_A0), u * TAU, -.07, P), 70, 40, keepHood, null, true), lining));

  /* ---- bindings / details (tubes) ---- */
  const tube = (pts, r, mat, closed = false, seg = 200) => {
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), seg, r, 10, closed), mat);
    vest.add(m); return m;
  };
  [Math.PI / 2, -Math.PI / 2].forEach((side) => {
    const pts = [];
    for (let k = 0; k < 96; k++) {
      const ph = k / 96 * TAU; const v = HOLE_V + HOLE_H * Math.sin(ph);
      const th = side + holeW(v) * Math.cos(ph);
      pts.push(torso(th, v, .014, 0));
    }
    tube(pts, .026, trim, true, 180);
  });
  const hem = []; for (let k = 0; k < 120; k++) hem.push(torso(k / 120 * TAU, .004, .012, 0));
  tube(hem, .026, trim, true, 240);
  const ctop = []; for (let k = 0; k < 90; k++) ctop.push(collar(k / 90 * TAU, 1, .012));
  tube(ctop, .022, trim, true, 160);

  // zipper (torso + collar)
  const zp = [];
  for (let k = 0; k <= 40; k++) zp.push(torso(0, k / 40, -.004, 0));
  for (let k = 1; k <= 8; k++) zp.push(collar(0, k / 8, -.006));
  tube(zp, .0075, metal, false, 260);
  [-1, 1].forEach((sd) => {
    const tp = []; for (let k = 0; k <= 40; k++) tp.push(torso(sd * .028, k / 40, -.003, 0));
    for (let k = 1; k <= 8; k++) tp.push(collar(sd * .03, k / 8, -.004));
    tube(tp, .006, tape, false, 200);
  });
  // zipper pull + NSC tab
  const pull = new THREE.Group();
  const tab = new THREE.Mesh(new THREE.BoxGeometry(.034, .075, .008), metal); tab.position.y = -.05; pull.add(tab);
  const slider = new THREE.Mesh(new THREE.BoxGeometry(.028, .028, .014), metal); pull.add(slider);
  const zt = collar(0, .55, -.022); pull.position.copy(zt); pull.rotation.x = -.12; vest.add(pull);

  // hand pockets (welts)
  [1, -1].forEach((sd) => {
    const pp = []; for (let k = 0; k <= 12; k++) { const t = k / 12; pp.push(torso(sd * (1.02 - .16 * t), .1 + .24 * t, -.012, .55)); }
    tube(pp, .006, welt, false, 40);
  });

  /* ---- faux fur trim ---- */
  const furPath = [];
  const bS = -Math.PI / 2 + HOOD_CUT, bE = 3 * Math.PI / 2 - HOOD_CUT;
  for (let k = 0; k <= 14; k++) furPath.push([HOOD_CUT_A - (HOOD_CUT_A - HOOD_A0) * k / 14, bS]);
  for (let k = 1; k <= 60; k++) furPath.push([HOOD_A0, bS + (bE - bS) * k / 60]);
  for (let k = 1; k <= 14; k++) furPath.push([HOOD_A0 + (HOOD_CUT_A - HOOD_A0) * k / 14, bE]);
  const furPts = furPath.map(([a, b]) => hood(a, b, .02));
  tube(furPts, .05, new THREE.MeshStandardMaterial({ color: 0x6d5844, roughness: 1 }), false, 160);
  const curve = new THREE.CatmullRomCurve3(furPts);
  const cone = new THREE.ConeGeometry(1, 1, 3, 1, true); cone.translate(0, .5, 0);
  const cc = []; const cp = cone.attributes.position;
  for (let i = 0; i < cp.count; i++) { const t = cp.getY(i); const s = .4 + .6 * t; cc.push(s, s, s); }
  cone.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
  const FUR = mobile ? 6000 : 15000;
  const fur = new THREE.InstancedMesh(cone, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), FUR);
  const pal = ['#e8dcc8', '#cdb592', '#b0926c', '#8a6e50', '#f2ead9', '#5c4733'].map((c) => new THREE.Color(c));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(),
    pos = new THREE.Vector3(), sc = new THREE.Vector3(), nrm = new THREE.Vector3(), fwd = new THREE.Vector3(0, .25, 1).normalize(), col = new THREE.Color();
  for (let i = 0; i < FUR; i++) {
    const t = Math.random();
    const base = curve.getPointAt(t);
    nrm.copy(base).sub(HOOD_C).normalize();
    pos.copy(base).addScaledVector(nrm, (Math.random() - .3) * .05);
    pos.x += (Math.random() - .5) * .05; pos.y += (Math.random() - .5) * .05; pos.z += (Math.random() - .5) * .04;
    dir.copy(nrm).multiplyScalar(.8).addScaledVector(fwd, .7).add(new THREE.Vector3((Math.random() - .5) * .6, (Math.random() - .5) * .6, (Math.random() - .5) * .5)).normalize();
    q.setFromUnitVectors(up, dir);
    const len = .05 + Math.random() * .085, w = .0035 + Math.random() * .0045;
    sc.set(w, len, w);
    m4.compose(pos, q, sc); fur.setMatrixAt(i, m4);
    const band = .5 + .5 * Math.sin(t * 90 + Math.random() * 1.5);
    col.copy(pal[Math.floor(Math.random() * pal.length)]).lerp(pal[band > .7 ? 4 : 2], .35);
    fur.setColorAt(i, col);
  }
  vest.add(fur);

  // ground shadow
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity: .7 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = Y0 - .14; scene.add(shadow);

  /* ---- color switching ---- */
  let current = null;
  function applyColor(name) {
    const C = COLORS[name] || COLORS.arctic;
    shell.map = maps[name].map;
    shell.color.set('#ffffff'); shell.sheenColor.set(name === 'onyx' ? '#3a3d42' : '#ffffff'); trim.sheenColor.set(name === 'onyx' ? '#3a3d42' : '#ffffff');
    shell.roughness = C.rough; shell.clearcoat = C.coat; shell.sheen = C.sheen;
    trim.color.set(C.shell); trim.roughness = C.rough + .03; trim.clearcoat = C.coat;
    lining.color.set(C.lining);
    tape.color.set(name === 'onyx' ? '#0b0c0d' : '#cfd0cf'); welt.color.set(name === 'onyx' ? '#060607' : '#bdbcb7');
    shell.needsUpdate = true; current = name;
  }
  applyColor(o.color);
  function setColor(name) {
    if (name === current) return;
    const s = { k: 1 };
    if (window.gsap) {
      gsap.to(vest.scale, { x: .94, y: .94, z: .94, duration: .25, ease: 'power2.in', onComplete: () => { applyColor(name); gsap.to(vest.scale, { x: 1, y: 1, z: 1, duration: .9, ease: 'elastic.out(1,.5)' }); } });
      gsap.fromTo(s, { k: 1 }, { k: 0, duration: .5 });
      yawVel += .12;
    } else applyColor(name);
  }

  /* ---- interaction: drag to rotate (horizontal), page can still scroll vertically on touch ---- */
  let yaw = o.startYaw || -.45, yawVel = 0, tilt = 0, tiltT = 0, dist = o.distance, distT = o.distance, dragging = false, lastX = 0, lastY = 0, idle = 0;
  let externalYaw = null;
  const el = renderer.domElement;
  if (o.interactive) {
    el.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; idle = 0; el.setPointerCapture(e.pointerId); o.onInteract && o.onInteract(); });
    el.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY;
      yawVel = dx * .009; yaw += yawVel;
      if (e.pointerType === 'mouse') tiltT = Math.max(-.35, Math.min(.35, tiltT + dy * .004));
    });
    const end = () => { dragging = false; };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  function zoom(dir) { distT = Math.max(2.9, Math.min(6.4, distT + dir * .7)); }

  /* ---- anchors for hotspots ---- */
  const anchorDefs = o.anchors.map((a) => {
    let p, n;
    if (a.part === 'torso') { p = torso(a.th, a.v, -.04, 1); const p2 = torso(a.th, a.v, -.2, 1); n = p2.clone().sub(p).normalize(); }
    else if (a.part === 'hood') { p = hood(a.al, a.be, .12); n = p.clone().sub(HOOD_C).normalize(); }
    else { p = new THREE.Vector3(...a.p); n = new THREE.Vector3(...a.n); }
    return { id: a.id, p, n };
  });
  const tmp = new THREE.Vector3(), tmpN = new THREE.Vector3(), camDir = new THREE.Vector3();

  /* ---- resize + loop ---- */
  let W = 1, Hh = 1;
  function resize() {
    W = container.clientWidth || 1; Hh = container.clientHeight || 1;
    renderer.setSize(W, Hh, false); camera.aspect = W / Hh;
    camera.setViewOffset ? camera.clearViewOffset() : 0;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container); resize();

  let running = true, paused = false, raf = 0, last = performance.now(), t0 = performance.now();
  const io = new IntersectionObserver((en) => { running = en[0].isIntersecting && !paused; if (running) { last = performance.now(); loop(); } }, { rootMargin: '100px' });
  io.observe(container);

  const CAP = +new URLSearchParams(location.search).get('fps') || 0; let lastR = 0;
  function loop() {
    cancelAnimationFrame(raf);
    if (!running) return;
    raf = requestAnimationFrame(loop);
    if (CAP && performance.now() - lastR < 1000 / CAP) return; lastR = performance.now();
    const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
    idle += dt;
    if (externalYaw !== null) {
      yaw += (externalYaw - yaw) * Math.min(1, dt * 8);
    } else if (!dragging) {
      yaw += yawVel; yawVel *= .93;
      if (o.autoRotate && idle > 2.5) yaw += dt * .32;
      if (Math.abs(yawVel) < .0005) tiltT *= .97;
    }
    tilt += (tiltT - tilt) * .08;
    dist += (distT - dist) * .08;
    vest.rotation.y = yaw;
    vest.position.y = Math.sin((now - t0) / 1600) * .018;
    const ph = .12 + tilt;
    camera.position.set(0, target.y + Math.sin(ph) * dist, Math.cos(ph) * dist);
    camera.lookAt(target);
    renderer.render(scene, camera);

    if (o.onFrame && anchorDefs.length) {
      camDir.copy(camera.position);
      const res = anchorDefs.map((a) => {
        tmp.copy(a.p).applyMatrix4(vest.matrixWorld);
        tmpN.copy(a.n).transformDirection(vest.matrixWorld);
        const facing = tmpN.dot(tmp.clone().sub(camera.position).normalize()) < -.15;
        tmp.project(camera);
        return { id: a.id, x: (tmp.x * .5 + .5) * W, y: (-tmp.y * .5 + .5) * Hh, visible: facing };
      });
      o.onFrame(res);
    }
  }
  loop();

  return {
    canvas: el, setColor, zoom,
    setYaw(v) { externalYaw = v; },
    releaseYaw() { yaw = externalYaw ?? yaw; externalYaw = null; },
    get yaw() { return yaw; },
    setDistance(d) { distT = d; },
    nudge(v) { yawVel += v; },
    pause(b) { paused = b; running = !b; if (!b) { last = performance.now(); loop(); } else cancelAnimationFrame(raf); },
    renderOnce() { running = true; loop(); running = false; cancelAnimationFrame(raf); }
  };
}
