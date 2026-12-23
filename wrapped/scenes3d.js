/* 3D scenes (three.js). One renderer is shared by the home page and the stories; scenes are built on first use. */
import * as THREE from './vendor/three.module.min.js';

const TOWER_METERS = 330;
const H = 10; // height of one tower in scene units
const { sin, cos, min, max, PI, floor, abs, hypot } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// ---------- Shared pieces ----------

function studioEnvironment(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#4a4558');
  const panel = (color, power, w, h, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  panel('#ffffff', 7, 7, 2.5, 0, 6, 2);
  panel('#25f4ee', 4, 3, 7, -7, 0, 2);
  panel('#fe2c55', 4, 3, 7, 7, 0, 1);
  panel('#ffffff', 3, 5, 1, 0, 1, 8);
  panel('#7c35ea', 3, 9, 3, 0, -6, 0);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(scene, 0.03).texture;
  pmrem.dispose();
  return texture;
}

function frontLight(scene) {
  const light = new THREE.DirectionalLight('#ffffff', 2.4);
  light.position.set(-2, 3, 7);
  scene.add(light, new THREE.AmbientLight('#ffffff', 0.5));
}

function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y).lineTo(x + w - r, y).quadraticCurveTo(x + w, y, x + w, y + r).lineTo(x + w, y + h - r)
    .quadraticCurveTo(x + w, y + h, x + w - r, y + h).lineTo(x + r, y + h).quadraticCurveTo(x, y + h, x, y + h - r)
    .lineTo(x, y + r).quadraticCurveTo(x, y, x + r, y);
  return s;
}
function plate(w, h, r) {
  const g = new THREE.ShapeGeometry(roundedRect(w, h, r), 8), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
}
const puffy = (shape, depth, bevel) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 7, curveSegments: 20 }).center();

function heartGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.9).bezierCurveTo(-0.5, -0.5, -1, -0.12, -1, 0.35).bezierCurveTo(-1, 0.95, -0.25, 1.02, 0, 0.45)
    .bezierCurveTo(0.25, 1.02, 1, 0.95, 1, 0.35).bezierCurveTo(1, -0.12, 0.5, -0.5, 0, -0.9);
  return puffy(s, 0.16, 0.2);
}
function noteGeometry() {
  const s = new THREE.Shape();
  s.absellipse(-0.3, -0.62, 0.36, 0.28, 0, PI * 2, false, 0.3);
  const stem = new THREE.Shape();
  stem.moveTo(-0.08, -0.6).lineTo(0.08, -0.6).lineTo(0.08, 0.35).quadraticCurveTo(0.3, 0.15, 0.62, 0.15).lineTo(0.62, 0.42).quadraticCurveTo(0.2, 0.5, 0.08, 0.95).lineTo(-0.08, 0.95).lineTo(-0.08, -0.6);
  return puffy([s, stem], 0.14, 0.09);
}
function playGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.45, -0.6).lineTo(0.62, 0).lineTo(-0.45, 0.6).lineTo(-0.45, -0.6);
  return puffy(s, 0.2, 0.2);
}
function bubbleGeometry() {
  const s = roundedRect(1.5, 1.05, 0.42);
  const tail = new THREE.Shape();
  tail.moveTo(-0.45, -0.35).lineTo(-0.55, -0.85).lineTo(0.05, -0.45).lineTo(-0.45, -0.35);
  return puffy([s, tail], 0.14, 0.14);
}

// ---------- Home: phones with the real story images ----------

function homeScene({ env, options }) {
  const scene = new THREE.Scene();
  scene.environment = env;
  frontLight(scene);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  const group = new THREE.Group();
  scene.add(group);
  const body = puffy(roundedRect(2.02, 3.7, 0.3), 0.1, 0.06);
  const metal = new THREE.MeshStandardMaterial({ color: '#b9bccb', metalness: 1, roughness: 0.2 });
  const glass = plate(2, 3.6, 0.27);
  const places = [[-1.75, -0.15, -1.1, 0.42, 0.1], [1.75, -0.1, -1.1, -0.42, -0.1], [0, 0, 0.5, 0, 0]];
  const phones = options.cards.map((canvas, i) => {
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const phone = new THREE.Group();
    phone.add(new THREE.Mesh(body, metal));
    const screen = new THREE.Mesh(glass, new THREE.MeshBasicMaterial({ map, toneMapped: false }));
    screen.position.z = 0.125;
    phone.add(screen);
    group.add(phone);
    return phone;
  });
  const chrome = (color) => new THREE.MeshStandardMaterial({ color, metalness: 0.3, roughness: 0.2 });
  const toys = [
    [heartGeometry(), chrome('#ff5c80'), 0.5, 2.15, 1.75, 1],
    [noteGeometry(), chrome('#eef1ff'), 0.62, -2.35, 1.85, 0.4],
    [playGeometry(), chrome('#7ff8f4'), 0.52, -2.3, -1.85, 1.2],
    [bubbleGeometry(), chrome('#eef1ff'), 0.46, 2.25, -1.75, 1.1],
  ].map(([geometry, material, size, x, y, z]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.scale.setScalar(size);
    mesh.position.set(x, y, z);
    mesh.userData = { y, x };
    group.add(mesh);
    return mesh;
  });
  return {
    scene, camera,
    update(t, aspect, pointer) {
      const fit = max(1, 0.98 / aspect);
      camera.position.set(0, 0, 10.6 * fit);
      group.rotation.y = pointer.x * 0.32 + sin(t * 0.5) * 0.07;
      group.rotation.x = -pointer.y * 0.18 + sin(t * 0.4) * 0.03;
      const enter = (i) => 1 - (1 - clamp((t - 0.1 - i * 0.14) / 1.3)) ** 4;
      phones.forEach((p, i) => {
        const [x, y, z, ry, rz] = places[i], k = enter(i);
        p.position.set(x * k, y - (1 - k) * 5 + sin(t * 0.9 + i * 2) * 0.06, z);
        p.rotation.set((1 - k) * -1.1, ry + (1 - k) * PI * (i === 1 ? -1 : 1), rz * k);
      });
      toys.forEach((m, i) => {
        const k = enter(i + 3);
        m.position.y = m.userData.y + sin(t * 1.1 + i * 1.7) * 0.13;
        m.position.x = m.userData.x * (0.5 + 0.5 * k);
        m.rotation.set(sin(t * 0.7 + i) * 0.35, sin(t * 0.6 + i * 2) * 0.75, (i % 2 ? 1 : -1) * 0.22);
        m.scale.setScalar([0.5, 0.62, 0.52, 0.46][i] * max(0.001, k));
      });
    },
  };
}

// ---------- Videos: two rings of clips turning around the number ----------

function videosScene({ env }) {
  const scene = new THREE.Scene();
  scene.environment = env;
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 80);
  const looks = [['#25f4ee', '#1f3fd8'], ['#fe2c55', '#5a0f7a'], ['#ffc4a8', '#e0483e'], ['#7c35ea', '#1c1050'], ['#e8f032', '#4aa35a'], ['#38bdf8', '#7c35ea']];
  const textures = looks.map(([a, b], i) => {
    const c = document.createElement('canvas');
    c.width = 180; c.height = 320;
    const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 140, 320);
    g.addColorStop(0, a); g.addColorStop(1, b);
    x.fillStyle = g; x.fillRect(0, 0, 180, 320);
    x.fillStyle = '#ffffff26';
    x.beginPath(); x.arc(40 + i * 22, 210, 96, 0, 7); x.fill();
    x.fillStyle = '#fff';
    x.beginPath(); x.moveTo(74, 134); x.lineTo(74, 186); x.lineTo(118, 160); x.fill();
    x.fillStyle = '#ffffffcc';
    x.fillRect(16, 270, 82, 9); x.fillRect(16, 288, 54, 9);
    for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(158, 196 + k * 36, 10, 0, 7); x.fill(); }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  });
  const card = plate(0.95, 1.69, 0.13);
  const COUNT = 18;
  const rings = [1, -1].map((side) => {
    const ring = new THREE.Group();
    for (let i = 0; i < COUNT; i++) {
      const mesh = new THREE.Mesh(card, new THREE.MeshBasicMaterial({ map: textures[(i * 5 + (side > 0 ? 0 : 3)) % 6], side: THREE.DoubleSide, toneMapped: false }));
      const a = (i / COUNT) * PI * 2;
      mesh.position.set(cos(a) * 3.5, 0, sin(a) * 3.5);
      mesh.rotation.y = PI / 2 - a;
      mesh.userData.a = a;
      ring.add(mesh);
    }
    const tilt = new THREE.Group();
    tilt.add(ring);
    scene.add(tilt);
    return { ring, tilt, side };
  });
  scene.fog = new THREE.Fog('#101012', 6.5, 13);
  return {
    scene, camera,
    update(t, aspect, pointer) {
      const k = 1 - (1 - clamp(t / 1.8)) ** 3;
      camera.position.set(pointer.x * 0.5, -pointer.y * 0.4, 9.6);
      camera.lookAt(0, 0, 0);
      for (const { ring, tilt, side } of rings) {
        tilt.position.y = side * lerp(8, 3.15, k);
        tilt.rotation.set(side * 0.34, 0, side * 0.16);
        // Fast at first, like a feed that keeps flying by, then a calm drift.
        ring.rotation.y = side * (t * 0.22 + 7 * (1 - Math.exp(-t * 0.8)));
      }
    },
  };
}

// ---------- Kilometres: climbing stacked Eiffel towers ----------

// Half width of the tower outline and of the gap between legs, in metres, from the real proportions.
const OUTLINE = [[0, 62], [20, 51], [57, 35.5], [85, 25.5], [115, 18.5], [150, 12.2], [200, 8.2], [276, 5], [300, 3.6]];
const LEG = [[0, 25], [57, 15], [115, 10.5]];
function along(table, m) {
  let i = 1;
  while (i < table.length - 1 && table[i][0] < m) i++;
  const [a, b] = [table[i - 1], table[i]];
  return lerp(a[1], b[1], clamp((m - a[0]) / (b[0] - a[0])));
}

function towerGeometry() {
  const position = [], normal = [], index = [], ends = [];
  const U = H / TOWER_METERS;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), size = new THREE.Vector3();
  const bake = () => {
    const base = position.length / 3, p = box.attributes.position, n = box.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(matrix); position.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyQuaternion(turn); normal.push(v.x, v.y, v.z);
    }
    for (const i of box.index.array) index.push(base + i);
  };
  const beam = (p, q, width) => {
    a.set(...p).multiplyScalar(U); b.set(...q).multiplyScalar(U);
    size.set(width * U, a.distanceTo(b), width * U);
    turn.setFromUnitVectors(up, v.copy(b).sub(a).normalize());
    matrix.compose(v.copy(a).add(b).multiplyScalar(0.5), turn, size);
    bake();
    ends.push(b.x, b.y, b.z);
  };
  const block = (x, y, z, w, h, d) => {
    turn.identity();
    matrix.compose(v.set(x, y, z).multiplyScalar(U), turn, size.set(w, h, d).multiplyScalar(U));
    bake();
  };

  const legLevels = [0, 9, 18, 28, 38, 48, 57, 66, 76, 86, 96, 106, 115];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const corners = (m) => { const o = along(OUTLINE, m), i = o - along(LEG, m); return [[sx * o, m, sz * o], [sx * i, m, sz * o], [sx * i, m, sz * i], [sx * o, m, sz * i]]; };
    for (let l = 1; l < legLevels.length; l++) {
      const low = corners(legLevels[l - 1]), high = corners(legLevels[l]);
      for (let k = 0; k < 4; k++) {
        const n = (k + 1) % 4;
        beam(low[k], high[k], 2.1);
        beam(low[k], high[n], 0.95);
        beam(low[n], high[k], 0.95);
        beam(high[k], high[n], 1.05);
      }
    }
    const o = 62 - 12.5;
    block(sx * o, 1.5, sz * o, 31, 5, 31);
  }
  let m = 115;
  while (m < 292) {
    const next = min(296, m + max(5.5, along(OUTLINE, m) * 0.95));
    const q = (y) => { const o = along(OUTLINE, y); return [[o, y, o], [-o, y, o], [-o, y, -o], [o, y, -o]]; };
    const low = q(m), high = q(next);
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      beam(low[k], high[k], 1.9);
      beam(low[k], high[n], 0.85);
      beam(low[n], high[k], 0.85);
      beam(high[k], high[n], 0.8);
    }
    m = next;
  }
  // Decorative arches between the legs, under the first floor.
  for (let face = 0; face < 4; face++) {
    const spin = (x, y, z) => { const c = [1, 0, -1, 0][face], s = [0, 1, 0, -1][face]; return [x * c - z * s, y, x * s + z * c]; };
    let before = null;
    for (let i = 0; i <= 18; i++) {
      const ang = PI * (i / 18), y = 9 + sin(ang) * 38, z = along(OUTLINE, y) - 1;
      const inner = spin(cos(ang) * 37, y, z), outer = spin(cos(ang) * 40.5, y + sin(ang) * 4.5, z);
      if (before) { beam(before[0], inner, 1.3); beam(before[1], outer, 1.3); beam(before[0], outer, 0.6); }
      beam(inner, outer, 0.6);
      before = [inner, outer];
    }
  }
  // Floors with their railings.
  for (const [y, half, h] of [[57, 37.5, 5], [115, 21, 4.5], [276, 8, 4]]) {
    const hole = y < 100 ? half * 0.52 : 0, band = half - hole;
    if (hole) for (const s of [-1, 1]) { block(s * (hole + band / 2), y, 0, band, h, half * 2); block(0, y, s * (hole + band / 2), hole * 2, h, band); }
    else block(0, y, 0, half * 2, h, half * 2);
    for (const s of [-1, 1]) { block(0, y + h * 1.15, s * half, half * 2, 0.7, 0.7); block(s * half, y + h * 1.15, 0, 0.7, 0.7, half * 2); }
    const posts = Math.round(half / 2.5);
    for (let i = -posts; i <= posts; i++) for (const s of [-1, 1]) { const x = (i / posts) * half; block(x, y + h * 0.8, s * half, 0.4, h * 0.7, 0.4); block(s * half, y + h * 0.8, x, 0.4, h * 0.7, 0.4); }
  }
  block(0, 284, 0, 9, 9, 9);
  block(0, 297, 0, 6, 7, 6);
  beam([0, 299, 0], [0, 312, 0], 2.6);
  beam([0, 312, 0], [0, 330, 0], 1.2);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return { geometry, ends };
}

function glowTexture(stops, size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d'), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([at, color]) => g.addColorStop(at, color));
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

function towerScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 400);
  const random = seeded(11);

  // Sky painted in screen space: Paris at dusk below, stratosphere, then space.
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { high: { value: 0 } },
    vertexShader: 'varying vec2 at; void main(){ at = uv; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: `varying vec2 at; uniform float high;
      vec3 pick(vec3 a, vec3 b, vec3 c){ return high < .5 ? mix(a, b, high*2.) : mix(b, c, high*2.-1.); }
      void main(){
        vec3 low = pick(vec3(.98,.42,.36), vec3(.36,.2,.75), vec3(.12,.07,.32));
        vec3 mid = pick(vec3(.46,.17,.55), vec3(.15,.1,.45), vec3(.03,.025,.1));
        vec3 top = pick(vec3(.1,.07,.3), vec3(.04,.03,.17), vec3(.006,.006,.022));
        vec3 c = mix(low, mid, smoothstep(.12,.5,at.y)); c = mix(c, top, smoothstep(.42,1.,at.y));
        gl_FragColor = vec4(pow(c, vec3(1.25)), 1.);
      }`,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  const { geometry, ends } = towerGeometry();
  const iron = new THREE.MeshStandardMaterial({ color: '#c98a4b', metalness: 0.35, roughness: 0.55, emissive: '#ff8a2e', emissiveIntensity: 0.2 });
  // The floodlights sit inside the tower: warmer near each floor.
  iron.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float rise;').replace('#include <begin_vertex>', '#include <begin_vertex>\nrise = position.y;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float rise;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= .55 + 2.6*exp(-abs(rise-1.73)*2.4) + 2.2*exp(-abs(rise-3.5)*2.6) + 2.4*exp(-abs(rise-8.4)*2.2);');
  };
  const sparkle = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, scale: { value: 1 } },
    vertexShader: `attribute float seed; uniform float time, scale; varying float on;
      void main(){ vec4 p = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * p;
        on = pow(max(0., sin(time*(3.+seed*5.) + seed*90.)), 14.); gl_PointSize = scale*(.6+on)/-p.z; }`,
    fragmentShader: 'varying float on; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(1.,.95,.8,1.)*smoothstep(.5,0.,d)*on; }',
  });
  const lights = new THREE.BufferGeometry(), spots = [], seeds = [];
  for (let i = 0; i < 420; i++) { const k = floor(random() * (ends.length / 3)) * 3; spots.push(ends[k] * 1.01, ends[k + 1], ends[k + 2] * 1.01); seeds.push(random()); }
  lights.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  lights.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 1));
  const towers = Array.from({ length: 6 }, () => {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(geometry, iron), new THREE.Points(lights, sparkle));
    scene.add(group);
    return group;
  });

  scene.add(new THREE.HemisphereLight('#a7a0ff', '#ff9a5c', 1.1));
  const rim = new THREE.DirectionalLight('#9d7bff', 2.6);
  rim.position.set(-6, 5, -3);
  const key = new THREE.DirectionalLight('#ffd3a1', 2.2);
  key.position.set(5, 2, 6);
  const follow = new THREE.Group();
  follow.add(rim, key, rim.target, key.target);
  scene.add(follow);

  // The thumb's position: a glowing ring that rises with the counter.
  const ring = new THREE.Group();
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(1, 0.022, 10, 72), new THREE.MeshBasicMaterial({ color: '#d9fffd', toneMapped: false }));
  hoop.rotation.x = PI / 2;
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.72, 1.4, 72), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying float r; void main(){ r = length(position.xy); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying float r; void main(){ gl_FragColor = vec4(.14,.95,.93,1.)*pow(1.-min(1.,abs(r-1.)/.4), 2.5)*.75; }',
  }));
  halo.rotation.x = PI / 2;
  ring.add(hoop, halo);
  scene.add(ring);

  // City at the foot of the first tower.
  const ground = new THREE.Group();
  const lawn = new THREE.Mesh(new THREE.CircleGeometry(90, 48), new THREE.MeshBasicMaterial({ color: '#150d2b' }));
  lawn.rotation.x = -PI / 2;
  ground.add(lawn);
  const city = [], tint = [];
  for (let i = 0; i < 2200; i++) {
    const a = random() * PI * 2, r = 4 + random() ** 1.6 * 80;
    city.push(cos(a) * r, 0.03 + random() * 0.25, sin(a) * r);
    const c = new THREE.Color(random() < 0.8 ? '#ffb366' : '#a9c8ff').multiplyScalar(0.4 + random() * 0.8);
    tint.push(c.r, c.g, c.b);
  }
  const cityGeometry = new THREE.BufferGeometry();
  cityGeometry.setAttribute('position', new THREE.Float32BufferAttribute(city, 3));
  cityGeometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  const dot = glowTexture([[0, '#fff'], [0.4, '#ffffff88'], [1, '#ffffff00']], 64);
  ground.add(new THREE.Points(cityGeometry, new THREE.PointsMaterial({ size: 0.26, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  scene.add(ground);

  const starSpots = [];
  for (let i = 0; i < 1100; i++) { const a = random() * PI * 2, y = random() * 2 - 1, r = Math.sqrt(1 - y * y) * 180; starSpots.push(cos(a) * r, y * 180, sin(a) * r); }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starSpots, 3));
  const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ size: 1.6, map: dot, transparent: true, depthWrite: false, opacity: 0 }));
  scene.add(stars);

  const puff = glowTexture([[0, '#ffffffcc'], [0.35, '#e9dcff77'], [0.7, '#cdbcff22'], [1, '#cdbcff00']]);
  const clouds = Array.from({ length: 34 }, (_, i) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0.4 }));
    const a = random() * PI * 2, r = 2.6 + random() * 9;
    sprite.userData = { x: cos(a) * r, z: sin(a) * r, y: (i / 34) * 40, w: 3 + random() * 5 };
    scene.add(sprite);
    return sprite;
  });

  const climb = { units: H, seconds: 8 };
  return {
    scene, camera,
    start(options) {
      climb.units = max(0.4, (options.meters / TOWER_METERS) * H);
      climb.seconds = clamp(5.5 + climb.units / 60, 5.5, 9.5);
      climb.onProgress = options.onProgress;
    },
    update(t, aspect, pointer, height, live) {
      const k = smooth((t - 0.9) / climb.seconds), y = climb.units * k;
      const settle = smooth((t - 0.9 - climb.seconds * 0.8) / 2.6);
      if (climb.onProgress) climb.onProgress(k);
      const wide = max(1, 0.56 / aspect);
      const radius = lerp(lerp(13, 6.2, smooth(t / 2.4)), 16, settle) * wide;
      const angle = 0.62 + t * 0.13 + pointer.x * 0.5;
      // The number lives in the lower part of the screen, so the ring is framed above the middle.
      const eye = max(0.45, y + lerp(-1.7, 1.4, settle) - pointer.y);
      camera.position.set(sin(angle) * radius, eye, cos(angle) * radius);
      camera.lookAt(0, y - lerp(lerp(-1.2, 0.5, smooth(t / 2.4)), 3.1, settle), 0);

      const total = max(1, Math.ceil(climb.units / H - 0.001)), first = clamp(floor(y / H) - 3, 0, max(0, total - 6));
      towers.forEach((g, i) => { g.visible = first + i < total; g.position.y = (first + i) * H; });
      const local = ((y % H) / H) * TOWER_METERS;
      const reach = (along(OUTLINE, local) * H) / TOWER_METERS;
      ring.position.y = y;
      ring.scale.setScalar(max(0.5, reach * 1.55) * (1 + 0.03 * sin(live * 5)));
      follow.position.y = y;
      const high = 1 - Math.exp(-(y * TOWER_METERS) / H / 3200);
      sky.material.uniforms.high.value = high;
      stars.position.y = y;
      stars.rotation.y = t * 0.004;
      stars.material.opacity = smooth((high - 0.12) * 2.2);
      ground.visible = y < 90;
      for (const c of clouds) {
        const d = c.userData, span = 40, cy = y - 20 + ((((d.y - y) % span) + span) % span);
        c.position.set(d.x + sin(t * 0.1 + d.y) * 0.6, cy, d.z);
        c.scale.set(d.w, d.w * 0.42, 1);
        c.material.opacity = 0.42 * smooth((cy - 5) / 6) * (1 - 0.75 * high) * smooth((20 - abs(cy - y)) / 6);
      }
      sparkle.uniforms.time.value = live;
      sparkle.uniforms.scale.value = height * 0.12;
    },
    end: () => climb.seconds + 4,
  };
}

// ---------- Likes: raining chrome hearts ----------

function heartsScene({ env }) {
  const scene = new THREE.Scene();
  scene.environment = env;
  frontLight(scene);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
  const geometry = heartGeometry(), random = seeded(5);
  const COUNT = 46;
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ metalness: 0.3, roughness: 0.2 }), COUNT);
  const colors = ['#ff3b63', '#ff3b63', '#e8ebf7', '#ff86a3', '#7ff8f4'];
  const bits = Array.from({ length: COUNT }, (_, i) => {
    mesh.setColorAt(i, new THREE.Color(colors[i % 5]));
    const z = -7 + random() * 8.5;
    return { x: (random() - 0.5) * (7.5 - z * 0.55), z, y: random() * 14, speed: 0.7 + random() * 1.1, spin: random() * 6, size: 0.17 + random() * 0.27 };
  });
  mesh.frustumCulled = false;
  scene.add(mesh);
  scene.fog = new THREE.Fog('#0a0a0b', 7, 17);
  const o = new THREE.Object3D();
  return {
    scene, camera,
    update(t, aspect, pointer) {
      camera.position.set(pointer.x * 0.7, -pointer.y * 0.4, 8.5);
      camera.lookAt(0, 0, 0);
      bits.forEach((b, i) => {
        const y = 7.5 - ((b.y + t * b.speed + 5 * (1 - Math.exp(-t))) % 15);
        // Hearts part around the number instead of covering it.
        const middle = Math.exp(-((y - 1.2) ** 2) / 2.2) * (b.z > -3 ? 1 : 0);
        o.position.set(b.x + (b.x < 0 ? -1 : 1) * middle * max(0, 2.7 - abs(b.x)), y, b.z);
        o.rotation.set(sin(t * 0.8 + b.spin) * 0.5, t * b.speed + b.spin, sin(t + b.spin) * 0.3);
        o.scale.setScalar(b.size);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------- Late night: a cratered moon over the clouds ----------

function moonScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  const random = seeded(23);
  const geometry = new THREE.SphereGeometry(1, 180, 120), p = geometry.attributes.position, v = new THREE.Vector3();
  const craters = Array.from({ length: 90 }, () => {
    const c = new THREE.Vector3(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1).normalize();
    return { c, r: 0.05 + random() ** 3 * 0.3 };
  });
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let h = 0.008 * sin(v.x * 9 + sin(v.y * 7) * 2) * cos(v.z * 8), shade = 0.86 + 0.14 * sin(v.x * 2.6 + 1) * cos(v.y * 3.1 + v.z * 2);
    for (const { c, r } of craters) {
      const d = v.distanceTo(c) / r;
      if (d < 1.35) { h += r * (d < 1 ? 0.06 * (d * d - 1) + 0.014 : 0.014 * (1.35 - d) / 0.35); if (d < 0.9) shade -= 0.07; }
    }
    p.setXYZ(i, v.x * (1 + h), v.y * (1 + h), v.z * (1 + h));
    colors.push(shade, shade * 0.95, shade * 0.8);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const moon = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, color: '#f6e6b0', roughness: 1, flatShading: false }));
  scene.add(moon);
  const light = new THREE.DirectionalLight('#fff3d0', 3.4);
  light.position.set(-4, 2.6, 3.2);
  scene.add(light, new THREE.AmbientLight('#5a3fb0', 0.9));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture([[0, '#ffe9a855'], [0.35, '#c9a2ff33'], [1, '#7c35ea00']]), transparent: true, depthWrite: false }));
  halo.position.z = -1.5;
  halo.scale.setScalar(6.4);
  scene.add(halo);
  const spots = [];
  for (let i = 0; i < 500; i++) spots.push((random() - 0.5) * 60, (random() - 0.5) * 60, -20 - random() * 25);
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: '#efe4ff', size: 0.16 }));
  scene.add(stars);
  return {
    scene, camera,
    update(t, aspect, pointer) {
      const k = 1 - (1 - clamp(t / 2.2)) ** 3;
      camera.position.set(0, 0, 9);
      moon.position.set(lerp(1.6, 0, k), lerp(-3.4, 2, k), 0);
      halo.position.set(moon.position.x, moon.position.y, -1.5);
      moon.rotation.set(0.2 - pointer.y * 0.3, t * 0.09 + pointer.x * 0.5 - (1 - k) * 2, 0.15);
      stars.position.set(-pointer.x * 0.6, pointer.y * 0.4 - (1 - k) * 2, 0);
    },
  };
}

// ---------- Stage ----------

const BUILDERS = { home: homeScene, videos: videosScene, tower: towerScene, hearts: heartsScene, moon: moonScene };

function create(canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const env = studioEnvironment(renderer);
  const built = {}, pointer = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
  let active = null, clock = 0, live = 0, last = 0, ratio = min(devicePixelRatio || 1, 2), slow = 0, resting = '';
  addEventListener('pointermove', (e) => { aim.x = (e.clientX / innerWidth) * 2 - 1; aim.y = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });

  const paint = (w, h, shift = 0) => {
    active.camera.aspect = w / h;
    if (shift) active.camera.setViewOffset(w, h, -shift * w, 0, w, h); else active.camera.clearViewOffset();
    active.camera.updateProjectionMatrix();
    active.update(clock, w / h, pointer, h, live);
    renderer.render(active.scene, active.camera);
  };
  return {
    still: false,
    shift: 0, // moves the subject sideways, as a share of the width, to leave room for text
    seek: null, // when set, the scene follows this moment instead of the clock
    get active() { return Boolean(active); },
    show(name, options = {}) {
      if (!name) { active = null; canvas.style.opacity = 0; return; }
      active = built[name] = built[name] || BUILDERS[name]({ env, options });
      if (active.start) active.start(options);
      clock = this.still ? 60 : 0;
      this.seek = null;
      resting = '';
      canvas.style.opacity = 1;
    },
    draw(now) {
      const delta = (now - last) / 1000;
      last = now;
      if (!active || !canvas.clientWidth) return;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (this.still && resting === `${w}x${h}`) return;
      resting = `${w}x${h}`;
      // Phones that cannot keep up get fewer pixels instead of fewer frames.
      if (delta > 0.028 && delta < 0.25) slow++; else slow = max(0, slow - 0.5);
      if (slow > 40 && ratio > 1) { ratio = max(1, ratio - 0.5); slow = 0; }
      if (canvas.width !== floor(w * ratio) || canvas.height !== floor(h * ratio)) { renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); }
      if (!this.still) {
        live += min(0.05, delta);
        if (this.seek === null) clock += min(0.05, delta);
        else clock += (this.seek * active.end() - clock) * (1 - Math.exp(-7 * min(0.05, delta)));
      }
      pointer.x += (aim.x - pointer.x) * 0.06;
      pointer.y += (aim.y - pointer.y) * 0.06;
      paint(w, h, this.shift);
    },
    // Paints the finished scene at share-card size and hands over the canvas until the next draw.
    snapshot(use) {
      if (!active) return;
      const before = clock;
      if (active.end) clock = max(clock, active.end());
      renderer.setPixelRatio(1);
      renderer.setSize(1080, 1920, false);
      paint(1080, 1920);
      use(canvas);
      clock = before;
      resting = '';
      renderer.setPixelRatio(ratio);
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      paint(canvas.clientWidth, canvas.clientHeight);
    },
  };
}

window.Wrapped3D = { create, TOWER_METERS };
window.dispatchEvent(new Event('wrapped3d'));
