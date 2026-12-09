/* NSC — hero: night alpine range, falling snow, ibex on the summit */
import * as THREE from 'three';

/* --- 2D gradient noise --- */
const perm = new Uint8Array(512);
(() => { const p = [...Array(256).keys()]; let s = 7; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; })();
const grad = (h, x, y) => { switch (h & 7) { case 0: return x + y; case 1: return -x + y; case 2: return x - y; case 3: return -x - y; case 4: return x; case 5: return -x; case 6: return y; default: return -y; } };
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
function noise(x, y) {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255; x -= Math.floor(x); y -= Math.floor(y);
  const u = fade(x), v = fade(y), a = perm[X] + Y, b = perm[X + 1] + Y;
  const l1 = grad(perm[a], x, y) + u * (grad(perm[b], x - 1, y) - grad(perm[a], x, y));
  const l2 = grad(perm[a + 1], x, y - 1) + u * (grad(perm[b + 1], x - 1, y - 1) - grad(perm[a + 1], x, y - 1));
  return (l1 + v * (l2 - l1)) * .7;
}
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const SUMMIT = new THREE.Vector2(0, -270);
function height(x, z) {
  let h = 0, amp = 1, f = .0055;
  for (let o = 0; o < 6; o++) { let n = 1 - Math.abs(noise(x * f + 13.1, z * f - 7.7)); n *= n; h += n * amp; amp *= .5; f *= 2.05; }
  h *= 46;
  const valley = ss(8, 120, Math.abs(x + Math.sin(z * .012) * 18)) ;
  h *= .18 + .82 * Math.max(valley, ss(-120, -230, z));
  const d = Math.hypot(x - SUMMIT.x, z - SUMMIT.y);
  h += 175 * Math.exp(-((d / 78) ** 2)) * (.85 + .15 * noise(x * .03, z * .03));
  h += 60 * Math.exp(-(((x + 150) / 60) ** 2 + ((z + 230) / 70) ** 2));
  h += 70 * Math.exp(-(((x - 170) / 70) ** 2 + ((z + 210) / 60) ** 2));
  return h - 12;
}

async function goatTexture() {
  const txt = await (await fetch('assets/logo-ibex.svg')).text();
  const img = new Image(); img.src = URL.createObjectURL(new Blob([txt.replace(/currentColor/g, '#000')], { type: 'image/svg+xml' }));
  await img.decode();
  const c = document.createElement('canvas'); c.width = 876; c.height = 678;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
  g.clearRect(0, c.height * .7, c.width, c.height);   // keep the ibex, drop the mountain
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glowTexture(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); stops.forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c);
}

export async function initHero(canvas) {
  const mobile = innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const FOG = new THREE.Color('#0a0c10');
  scene.background = FOG; scene.fog = new THREE.FogExp2(FOG, .0036);
  const camera = new THREE.PerspectiveCamera(mobile ? 62 : 48, 1, .5, 1400);

  /* sky dome */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#030405') }, hor: { value: new THREE.Color('#1f2a36') } },
    vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 hor; varying vec3 vp; float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);} void main(){ float t = clamp(vp.y*2.2,0.,1.); vec3 c = mix(hor, top, pow(t,.55)); vec2 g = floor(vp.xz/ (vp.y+.0001) * 260.); float s = step(.9965, h(g)) * smoothstep(.12,.5,vp.y); c += s*.55; gl_FragColor = vec4(c,1.); }'
  }));
  scene.add(sky);

  /* terrain */
  const SEG = mobile ? 150 : 260;
  const geo = new THREE.PlaneGeometry(900, 760, SEG, SEG); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -200);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const n = geo.attributes.normal, cols = new Float32Array(p.count * 3);
  const rock = new THREE.Color('#121418'), snow = new THREE.Color('#c9d3dc'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const s = ss(.62, .82, n.getY(i)) * ss(8, 40, p.getY(i) + noise(p.getX(i) * .08, p.getZ(i) * .08) * 14);
    c.copy(rock).lerp(snow, s); cols.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  scene.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .92, metalness: 0 })));

  /* lights: moon behind the summit gives rim light on ridges */
  const moon = new THREE.DirectionalLight(0xbcd3ff, 3.2); moon.position.set(-160, 260, -700); scene.add(moon);
  const front = new THREE.DirectionalLight(0x8090a8, .55); front.position.set(80, 120, 300); scene.add(front);
  scene.add(new THREE.HemisphereLight(0x324052, 0x050505, .5));

  /* glow + moon disc behind summit */
  const sumY = height(SUMMIT.x, SUMMIT.y);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture([[0, 'rgba(188,211,226,.55)'], [.35, 'rgba(120,150,175,.18)'], [1, 'rgba(0,0,0,0)']]), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  glow.scale.set(520, 520, 1); glow.position.set(SUMMIT.x - 10, sumY + 60, SUMMIT.y - 260); scene.add(glow);
  const disc = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture([[0, 'rgba(240,244,248,1)'], [.42, 'rgba(225,232,240,.95)'], [.5, 'rgba(200,215,230,.15)'], [1, 'rgba(0,0,0,0)']]), depthWrite: false, fog: false }));
  disc.scale.set(70, 70, 1); disc.position.set(SUMMIT.x + 28, sumY + 70, SUMMIT.y - 250); scene.add(disc);

  /* the ibex on the summit */
  const goat = new THREE.Mesh(new THREE.PlaneGeometry(1, 678 / 876), new THREE.MeshBasicMaterial({ map: await goatTexture(), transparent: true, alphaTest: .4, fog: false, color: 0x050607 }));
  const GS = 46; goat.scale.set(GS, GS, 1);
  goat.position.set(SUMMIT.x + 2, sumY - 3 + GS * (678 / 876) * (.5 - .7) * -1 - 2, SUMMIT.y + 6);
  scene.add(goat);

  /* snow */
  const COUNT = mobile ? 2200 : 6000, BOX = new THREE.Vector3(220, 120, 220);
  const sp = new Float32Array(COUNT * 3), sr = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) { sp.set([(Math.random() - .5) * BOX.x, Math.random() * BOX.y, (Math.random() - .5) * BOX.z], i * 3); sr[i] = Math.random(); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('rnd', new THREE.BufferAttribute(sr, 1));
  const snowMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { t: { value: 0 }, cam: { value: new THREE.Vector3() }, box: { value: BOX }, wind: { value: 0 }, px: { value: renderer.getPixelRatio() } },
    vertexShader: `uniform float t; uniform vec3 cam; uniform vec3 box; uniform float wind; uniform float px; attribute float rnd; varying float a;
      void main(){ vec3 p = position; float sp = 4. + rnd*7.;
        p.y = mod(p.y - t*sp, box.y); p.x += sin(t*.6 + rnd*40.)*3. + wind*t*6.;
        p.z += cos(t*.4 + rnd*30.)*2.;
        vec3 w = p - box*vec3(.5,0.,.5); w.x = mod(w.x - cam.x + box.x*.5, box.x) - box.x*.5 + cam.x; w.z = mod(w.z - cam.z + box.z*.5, box.z) - box.z*.5 + cam.z; w.y += cam.y - 40.;
        vec4 mv = modelViewMatrix*vec4(w,1.); gl_Position = projectionMatrix*mv;
        gl_PointSize = (1.2 + rnd*2.6) * px * (120./ -mv.z); a = smoothstep(260.,20.,-mv.z) * (.35 + rnd*.65); }`,
    fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(vec3(.92,.95,1.), a*smoothstep(.5,.0,d)); }'
  });
  scene.add(new THREE.Points(sg, snowMat));

  /* camera path */
  const start = { pos: new THREE.Vector3(0, 16, 110), look: new THREE.Vector3(0, 55, -270) };
  const end = { pos: new THREE.Vector3(-8, 70, -40), look: new THREE.Vector3(0, sumY + 10, -270) };
  const pos = new THREE.Vector3(), look = new THREE.Vector3(), lookT = new THREE.Vector3();
  let prog = 0, progT = 0, mx = 0, my = 0, tmx = 0, tmy = 0, gyroX = 0, gyroY = 0;
  addEventListener('pointermove', (e) => { tmx = e.clientX / innerWidth - .5; tmy = e.clientY / innerHeight - .5; });
  addEventListener('deviceorientation', (e) => { if (e.gamma == null) return; gyroX = Math.max(-.5, Math.min(.5, e.gamma / 60)); gyroY = Math.max(-.5, Math.min(.5, (e.beta - 45) / 80)); });

  function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();

  let active = true, raf = 0, t = 0, last = performance.now();
  const CAP = +new URLSearchParams(location.search).get('fps') || 0; let lastR = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active) return;
    if (CAP && now - lastR < 1000 / CAP) return; lastR = now;
    const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
    prog += (progT - prog) * Math.min(1, dt * 4);
    mx += ((tmx || gyroX) - mx) * dt * 2.5; my += ((tmy || gyroY) - my) * dt * 2.5;
    const e = prog * prog * (3 - 2 * prog);
    pos.lerpVectors(start.pos, end.pos, e); lookT.lerpVectors(start.look, end.look, e);
    pos.x += mx * 14; pos.y += -my * 6 + Math.sin(t * .4) * .6;
    look.copy(lookT); look.x += mx * 30;
    camera.position.copy(pos); camera.lookAt(look);
    snowMat.uniforms.t.value = t; snowMat.uniforms.cam.value.copy(pos); snowMat.uniforms.wind.value = mx * .8;
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);

  return {
    setProgress(v) { progT = v; },
    setActive(v) { if (v && !active) last = performance.now(); active = v; canvas.style.visibility = v ? 'visible' : 'hidden'; },
    renderNow() { const was = active; active = true; frame(performance.now()); active = was; cancelAnimationFrame(raf); },
    stop() { cancelAnimationFrame(raf); }
  };
}
