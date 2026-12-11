/* ==========================================================================
   Visor 3D · Unidad Eurocontainer (BOX Integration Systems)
   Modelo propio del cliente (GLB con compresión Draco) + mejoras en tiempo
   de ejecución: normales con aristas, materiales PBR, tejado corrugado,
   sillines del silenciador, logotipos originales proyectados sobre la chapa,
   corte animado (exterior / interior / belly tank), selección con
   transparencia, selección de piezas por color-ID en GPU y cámara con
   transiciones suaves.
   ========================================================================== */
import * as THREE from 'three';
import { FreeOrbit } from './free-orbit.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { toCreasedNormals, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* Rutas relativas a este archivo (no a la página), para que funcionen igual en / y en /en/ */
const here = (p) => new URL(p, import.meta.url).href;
const MODEL_URL = here('../assets/3d/boxis-modelo.glb');
const DRACO_PATH = here('../vendor/three/addons/libs/draco/gltf/');
const DECAL_SIDE = here('../assets/3d/decal-eurocontainer-side.png');
const DECAL_END = here('../assets/3d/decal-eurocontainer-tower.png');
const FALLBACK_IMG = here('../assets/img/unidad-eurocontainer.webp');

/* Idioma de la página */
const EN = (document.documentElement.lang || '').toLowerCase().startsWith('en');
const T = (es, en) => (EN ? en : es);

const $ = (id) => document.getElementById(id);
const stage = $('modelStage');
const canvas = $('container3d');
const stateText = $('modelStateText');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DEBUG = /[?&]debug\b/.test(location.search);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const angDiff = (a, b) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

/* --------------------------------------------------------------------------
   Piezas seleccionables, vistas y textos
   -------------------------------------------------------------------------- */
const PARTS = {
  shell: {
    id: 1, short: 'Contenedor', name: 'Contenedor Eurocontainer',
    desc: 'Envolvente de chapa corrugada con puertas de servicio y estructura reforzada. Aloja y protege todo el equipo y se transporta como una única unidad.'
  },
  tank: {
    id: 2, short: 'Belly tank', name: 'Belly tank',
    desc: 'Depósito de doble pared integrado bajo el suelo del contenedor. Sus tabiques internos transversales refuerzan la estructura y contienen el combustible.'
  },
  tower: {
    id: 3, short: 'Torre de extracción', name: 'Torre de extracción',
    desc: 'Dos módulos apilados sobre el extremo del contenedor. Canalizan hacia arriba el aire caliente del radiador y lo expulsan por encima de la unidad.'
  },
  engine: {
    id: 4, short: 'Motor', name: 'Motor del grupo',
    desc: 'Conjunto motor del grupo electrógeno, con sus colectores y tuberías, montado sobre bancada en el centro del contenedor.'
  },
  cooling: {
    id: 5, short: 'Radiador y ventilador', name: 'Radiador y ventilador de refrigeración',
    desc: 'Intercambiador y ventilador del circuito de refrigeración, situados bajo la torre para evacuar el aire caliente hacia arriba.'
  },
  exhaust: {
    id: 6, short: 'Escape y silenciador', name: 'Escape y silenciador',
    desc: 'Tubería de escape aislada que atraviesa el tejado y silenciador horizontal apoyado sobre sillines de acero.'
  },
  power: {
    id: 7, short: 'Cuadro de potencia', name: 'Cuadro de potencia',
    desc: 'Armario eléctrico de potencia del grupo, junto a la pared lateral del contenedor.'
  },
  control: {
    id: 8, short: 'Cuadros de control', name: 'Cuadros de control',
    desc: 'Cuadros de mando y control fijados a la pared interior: maniobra, protecciones y supervisión del equipo.'
  },
  filters: {
    id: 9, short: 'Filtros de aire', name: 'Filtros de aire de admisión',
    desc: 'Batería de filtros en el extremo opuesto a la torre. Depuran el aire que entra al contenedor para el motor y la refrigeración.'
  }
};
const PARTS_EN = {
  shell:   { short: 'Container', name: 'Eurocontainer container', desc: 'Corrugated steel enclosure with service doors and a reinforced frame. It houses and protects all the equipment and travels as a single unit.' },
  tank:    { short: 'Belly tank', name: 'Belly tank', desc: 'Double-walled tank built into the container floor. Its internal transverse baffles reinforce the structure and contain the fuel.' },
  tower:   { short: 'Discharge tower', name: 'Air discharge tower', desc: 'Two modules stacked on the end of the container. They duct the hot radiator air upwards and release it above the unit.' },
  engine:  { short: 'Engine', name: 'Generator engine', desc: 'Generator set engine assembly, with its manifolds and pipework, mounted on a base frame in the middle of the container.' },
  cooling: { short: 'Radiator and fan', name: 'Cooling radiator and fan', desc: 'Heat exchanger and fan of the cooling circuit, placed under the tower to push the hot air upwards.' },
  exhaust: { short: 'Exhaust and silencer', name: 'Exhaust and silencer', desc: 'Insulated exhaust pipe running through the roof and a horizontal silencer resting on steel saddles.' },
  power:   { short: 'Power panel', name: 'Power panel', desc: 'Main electrical power cabinet of the generator set, next to the side wall of the container.' },
  control: { short: 'Control panels', name: 'Control panels', desc: 'Control and monitoring panels fixed to the inner wall: operation, protection and equipment supervision.' },
  filters: { short: 'Air filters', name: 'Intake air filters', desc: 'Filter bank at the end opposite the tower. It cleans the air entering the container for the engine and the cooling system.' }
};
const MODES_EN = {
  exterior: { title: 'Complete unit', desc: 'Container with integrated belly tank, air discharge tower and silencer. Tap an area to see what it does.' },
  interior: { title: 'Container interior', desc: 'Section with the roof, the tower and the side wall removed: engine, radiator, electrical panels and air filters.' },
  tank:     { title: 'Belly tank interior', desc: 'Lower tank opened on one side: transverse baffles that reinforce the structure and limit fuel movement.' }
};
if (EN) {
  for (const [k, v] of Object.entries(PARTS_EN)) if (PARTS[k]) Object.assign(PARTS[k], v);
}
const PART_BY_ID = Object.fromEntries(Object.entries(PARTS).map(([k, p]) => [p.id, k]));

const MODES = {
  exterior: {
    chips: ['shell', 'tower', 'exhaust', 'tank'],
    title: 'Unidad completa',
    desc: 'Contenedor con belly tank integrado, torre de extracción y silenciador. Pulsa una zona para conocer su función.',
    cam: { theta: -Math.PI / 2, phi: 1.42, dist: 28, target: [0, 3.6, -0.6], fit: 'unit' },
    clip: { roof: 10.8, wall: 2.6, tankWall: 2.6, floor: 10.8 },
    sun: [-10, 14, -5], lamps: 0
  },
  interior: {
    chips: ['engine', 'cooling', 'power', 'control', 'filters', 'exhaust'],
    title: 'Interior del contenedor',
    desc: 'Sección con el tejado, la torre y el lateral retirados: motor, radiador, cuadros eléctricos y filtros de aire.',
    cam: { theta: 1.72, phi: 1.0, dist: 23, target: [0, 1.5, 0.1] },
    clip: { roof: 'roofCut', wall: 1.56, tankWall: 2.6, floor: 10.8 },
    sun: [8, 17, -5], lamps: 1
  },
  tank: {
    chips: ['tank'],
    title: 'Interior del belly tank',
    desc: 'Depósito inferior abierto por un lateral: tabiques transversales que refuerzan la estructura y limitan el movimiento del combustible.',
    cam: { theta: 1.5, phi: 0.86, dist: 18, target: [0, 0.5, 0], fit: 'tank' },
    clip: { roof: 'roofCut', wall: 1.56, tankWall: 1.56, floor: 10.8 },
    ghostBase: 'tank',
    only: 'tank', // el contenedor y el resto de piezas se ocultan por completo
    sun: [8, 15, 3], lamps: 0
  }
};
if (EN) { for (const [k, v] of Object.entries(MODES_EN)) if (MODES[k]) Object.assign(MODES[k], v); }


/* Apariencia por material del GLB (los colores del archivo son de maqueta) */
const LOOKS = {
  'estructura-container':    { part: 'shell',   color: 0xdcd7c6, rough: 0.62, metal: 0.2,  weather: true },
  'torre-extraccion':        { part: 'tower',   color: 0xdcd7c6, rough: 0.62, metal: 0.2,  weather: true },
  'estructura-belly-tank':   { part: 'tank',    color: 0x8fa5b8, rough: 0.5,  metal: 0.45, weather: true },
  'motor':                   { part: 'engine',  color: 0xc8301a, rough: 0.42, metal: 0.4 },
  'ventilador-del-motor':    { part: 'cooling', color: 0x1a1c20, rough: 0.6,  metal: 0.35 },
  'aspas-ventilador':        { part: 'cooling', color: 0xc9d1d8, rough: 0.4,  metal: 0.5 },
  'silenciador-escape':      { part: 'exhaust', color: 0x1d2025, rough: 0.4,  metal: 0.7 },
  'aislamiento-tubo-escape': { part: 'exhaust', color: 0xaab0b6, rough: 0.42, metal: 0.85 },
  'cuadro-de-potencia':      { part: 'power',   color: 0x2d3136, rough: 0.4,  metal: 0.5 },
  'cuadros-de-control':      { part: 'control', color: 0xa3aab1, rough: 0.45, metal: 0.5 },
  'filtros-de-aire':         { part: 'filters', color: 0x3c4249, rough: 0.55, metal: 0.45 }
};

/* Logotipos originales: dónde se proyectan sobre la chapa */
const DECALS = [
  { url: DECAL_SIDE, aspect: 1400 / 248, axis: 'x', side: -1, along: -0.4, y: 3.36, width: 3.4, outerMin: 1.6 },
  { url: DECAL_END, aspect: 1000 / 601, axis: 'z', side: -1, along: 0, y: 1.5, width: 2.0, outerMin: 7.6 }
];

/* --------------------------------------------------------------------------
   Utilidades de geometría
   -------------------------------------------------------------------------- */
function positionsOf(geometry, matrix) {
  const p = geometry.attributes.position;
  const idx = geometry.index;
  const count = idx ? idx.count : p.count;
  const out = new Float32Array(count * 3);
  const v = new THREE.Vector3();
  const useMatrix = matrix && !matrix.equals(new THREE.Matrix4());
  for (let i = 0; i < count; i++) {
    const j = idx ? idx.getX(i) : i;
    if (useMatrix) { v.fromBufferAttribute(p, j).applyMatrix4(matrix); out[3 * i] = v.x; out[3 * i + 1] = v.y; out[3 * i + 2] = v.z; }
    else { out[3 * i] = p.getX(j); out[3 * i + 1] = p.getY(j); out[3 * i + 2] = p.getZ(j); }
  }
  return out;
}

function concatFloat(list) {
  let n = 0;
  list.forEach((a) => { n += a.length; });
  const out = new Float32Array(n);
  let o = 0;
  list.forEach((a) => { out.set(a, o); o += a.length; });
  return out;
}

function geometryFrom(positions, crease = 0.6) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const withNormals = toCreasedNormals(g, crease);
  withNormals.computeBoundingBox();
  withNormals.computeBoundingSphere();
  return withNormals;
}

/* Chapa corrugada (trapecios) entre x0..x1 y z0..z1, con fase global en z para que las piezas encajen */
function corrugatedPanel(x0, x1, z0, z1, yBase, depth, pitch) {
  const bps = [0, 0.2, 0.5, 0.7];
  const h = (z) => {
    const f = ((z / pitch) % 1 + 1) % 1;
    if (f < 0.2) return f / 0.2;
    if (f < 0.5) return 1;
    if (f < 0.7) return 1 - (f - 0.5) / 0.2;
    return 0;
  };
  const zs = [z0];
  for (let k = Math.floor(z0 / pitch); k * pitch < z1; k++) {
    bps.forEach((b) => { const z = (k + b) * pitch; if (z > z0 + 1e-4 && z < z1 - 1e-4) zs.push(z); });
  }
  zs.push(z1);
  zs.sort((a, b) => a - b);
  const tri = [];
  for (let i = 0; i < zs.length - 1; i++) {
    const za = zs[i], zb = zs[i + 1];
    const ya = yBase + depth * h(za + 1e-6), yb = yBase + depth * h(zb - 1e-6);
    tri.push(x0, ya, za, x1, ya, za, x1, yb, zb, x0, ya, za, x1, yb, zb, x0, yb, zb);
  }
  return new Float32Array(tri);
}

/* Sillín: placa de acero con muesca circular donde apoya el cilindro */
function saddleGeometry(halfWidth, centerY, radius, thickness, zCenter, baseY) {
  const s = new THREE.Shape();
  s.moveTo(-halfWidth, 0);
  s.lineTo(halfWidth, 0);
  s.lineTo(halfWidth, centerY);
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI * (i / steps);
    s.lineTo(Math.cos(a) * (radius + 0.012), centerY + Math.sin(a) * (radius + 0.012));
  }
  s.lineTo(-halfWidth, centerY);
  s.lineTo(-halfWidth, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: thickness, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, baseY, zCenter - thickness / 2);
  const plate = new THREE.BoxGeometry(halfWidth * 2 + 0.2, 0.035, thickness + 0.2);
  plate.translate(0, baseY + 0.0175, zCenter);
  const a = positionsOf(g);
  const b = positionsOf(plate);
  return concatFloat([a, b]);
}

/* --------------------------------------------------------------------------
   Texturas y entorno procedurales
   -------------------------------------------------------------------------- */
function radialTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.55, 'rgba(255,255,255,.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildEnvironment(renderer) {
  const env = new THREE.Scene();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(60, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec3 vD; void main(){
        float h = vD.y;
        vec3 top = vec3(0.20,0.36,0.58);
        vec3 hor = vec3(0.70,0.78,0.84);
        vec3 gnd = vec3(0.10,0.13,0.15);
        vec3 c = h > 0.0 ? mix(hor, top, pow(h, 0.55)) : mix(hor, gnd, pow(-h, 0.35));
        gl_FragColor = vec4(c, 1.0);
      }`
    })
  );
  env.add(sky);
  const box = (w, h, color, pos, rot) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, toneMapped: false }));
    m.position.set(...pos);
    m.rotation.set(...rot);
    env.add(m);
  };
  box(46, 22, new THREE.Color(3.2, 3.15, 3.05), [0, 26, 0], [Math.PI / 2, 0, 0]);
  box(26, 8, new THREE.Color(3.0, 3.2, 3.6), [-34, 9, 0], [0, Math.PI / 2, 0]);
  box(26, 8, new THREE.Color(2.4, 2.6, 3.0), [34, 9, 0], [0, -Math.PI / 2, 0]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(env, 0.02, 0.1, 120);
  pmrem.dispose();
  sky.geometry.dispose();
  return rt.texture;
}

/* Suciedad y desgaste por posición en el mundo (el modelo no tiene UV) */
const NOISE_GLSL = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
`;
function applyWeathering(mat, roof = false) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\n' + NOISE_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 wp = vWP;
          float big = vn(wp.xz * 0.55 + wp.y * 0.21);
          float fine = vn(wp.xz * 6.0 + wp.y * 2.3);
          float streak = vn(vec2((wp.x + wp.z) * 7.0, wp.y * 0.45));
          float ground = smoothstep(1.7, -0.95, wp.y);
          float rain = smoothstep(0.52, 0.95, streak) * smoothstep(0.2, 3.6, wp.y) * (0.35 + 0.65 * big);
          float k = ground * (0.42 + 0.3 * big) + rain * 0.3 + (fine - 0.5) * 0.05 + (big - 0.5) * 0.07;
          vec3 grime = vec3(0.40, 0.35, 0.28);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * grime, clamp(k, 0.0, 0.6)) + (fine - 0.5) * 0.012;
          ${roof ? `
          // chapa corrugada del tejado: bandas sombreadas que se funden con la distancia (evita el moaré)
          vec3 fn = normalize(cross(dFdx(wp), dFdy(wp)));
          if (abs(fn.y) > 0.9) {
            float t = wp.z / 0.22;
            float f = fract(t);
            float ridge = smoothstep(0.0, 0.28, f) * (1.0 - smoothstep(0.5, 0.78, f));
            float fade = clamp(1.0 - fwidth(t) * 1.7, 0.0, 1.0);
            diffuseColor.rgb *= 1.0 - 0.16 * (1.0 - ridge) * fade;
          }` : ''}
        }`);
  };
  mat.customProgramCacheKey = () => (roof ? 'boxis-weather-roof-v1' : 'boxis-weather-v1');
}

/* ==========================================================================
   Arranque
   ========================================================================== */
function fail(message) {
  stage.classList.remove('is-ready');
  stage.classList.add('is-error');
  stateText.textContent = message;
  if (!stage.querySelector('.viewer-fallback')) {
    const img = document.createElement('img');
    img.className = 'viewer-fallback';
    img.src = FALLBACK_IMG;
    img.alt = T('Fotografía de la unidad Eurocontainer con torre de extracción', 'Photo of the Eurocontainer unit with its air discharge tower');
    stage.prepend(img);
  }
}

async function main() {
  const T0 = performance.now();
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (err) {
    fail(T('Tu navegador no puede mostrar el modelo 3D. Te mostramos una fotografía de la unidad.', 'Your browser cannot display the 3D model, so here is a photo of the unit.'));
    return;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.localClippingEnabled = true;

  let baseDpr = Math.min(window.devicePixelRatio || 1, 2);
  let dpr = baseDpr;
  renderer.setPixelRatio(dpr);

  const scene = new THREE.Scene();
  scene.environment = buildEnvironment(renderer);
  scene.environmentIntensity = 0.6;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 220);
  const controls = new FreeOrbit(camera, canvas); // órbita 360° sin límites verticales (también desde abajo)
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.rotateSpeed = 0.75;
  controls.zoomSpeed = 0.9;
  controls.panSpeed = 0.7;
  controls.minDistance = 4.5;
  controls.maxDistance = 46;
  controls.autoRotateSpeed = (Math.PI * 2) / 55;
  canvas.style.touchAction = 'pan-y'; // el scroll vertical de la página sigue funcionando en móvil

  /* ---- Luces ---- */
  const sun = new THREE.DirectionalLight(0xfff0dc, 1.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 70 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.035;
  sun.position.set(...MODES.exterior.sun);
  sun.target.position.set(0, 1.5, -0.3);
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xcfe3f2, 0x4d6475, 0.3);
  const fill = new THREE.DirectionalLight(0xbcd6ee, 0.55);
  fill.position.set(7, 6, -12);
  // luces desde abajo: la parte inferior de la unidad también se ve bien al orbitar por debajo
  const under = new THREE.DirectionalLight(0xb7cfe4, 1.0);
  under.position.set(-5, -12, 7);
  const under2 = new THREE.DirectionalLight(0xb7cfe4, 0.6);
  under2.position.set(6, -10, -8);
  scene.add(hemi, fill, under, under2);
  const lamps = [[-1.2, 3.5, -3.6], [1.2, 3.5, 1.0], [-1.2, 3.5, 5.2]].map((p) => {
    const l = new THREE.PointLight(0xfff0d8, 0, 9, 1.6);
    l.position.set(...p);
    scene.add(l);
    return l;
  });

  /* ---- Planos de corte compartidos (se animan al cambiar de vista) ---- */
  const planes = {
    roof: new THREE.Plane(new THREE.Vector3(0, -1, 0), MODES.exterior.clip.roof),
    wall: new THREE.Plane(new THREE.Vector3(-1, 0, 0), MODES.exterior.clip.wall),
    tankWall: new THREE.Plane(new THREE.Vector3(-1, 0, 0), MODES.exterior.clip.tankWall),
    floor: new THREE.Plane(new THREE.Vector3(0, -1, 0), MODES.exterior.clip.floor)
  };

  /* ---- Carga ---- */
  stateText.textContent = T('Cargando modelo 3D…', 'Loading 3D model…');
  const draco = new DRACOLoader();
  draco.setDecoderPath(DRACO_PATH);
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  const gltf = await new Promise((resolve, reject) => {
    loader.load(MODEL_URL, resolve, (e) => {
      if (e.lengthComputable && e.total) stateText.textContent = T('Cargando modelo 3D… ', 'Loading 3D model… ') + Math.min(99, Math.round((e.loaded / e.total) * 100)) + ' %';
    }, reject);
  });
  const T1 = performance.now();
  stateText.textContent = T('Preparando materiales y superficies…', 'Preparing materials and surfaces…');
  await nextFrame();

  /* ---- Agrupar por material ---- */
  const byMat = new Map();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const name = (o.material && o.material.name) || 'estructura-container';
    if (!byMat.has(name)) byMat.set(name, []);
    byMat.get(name).push(positionsOf(o.geometry, o.matrixWorld));
    o.geometry.dispose();
  });
  draco.dispose();

  const world = new THREE.Group();
  scene.add(world);
  const partState = {};
  Object.keys(PARTS).forEach((k) => {
    partState[k] = { key: k, entries: [], opacity: 1, target: 1, hover: 0, hoverTarget: 0, box: new THREE.Box3() };
  });
  const pickables = [];
  const decalMeshes = [];

  const makeMaterial = (look, extra = {}) => {
    const m = new THREE.MeshStandardMaterial({
      color: look.color, roughness: look.rough, metalness: look.metal, side: THREE.DoubleSide,
      transparent: true, envMapIntensity: 1.0, emissive: 0x2ab4d6, emissiveIntensity: 0,
      clipShadows: true, ...extra
    });
    if (look.weather) applyWeathering(m, !!look.roof);
    return m;
  };

  function addLayer(positions, look, partKey, { clip = [], order = 0, name = '', shadow = true } = {}) {
    const geometry = geometryFrom(positions);
    const material = makeMaterial(look, { clippingPlanes: clip });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name || partKey;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    world.add(mesh);
    const st = partState[partKey];
    st.entries.push({ mesh, material, order, clip });
    st.box.union(geometry.boundingBox);
    pickables.push({ mesh, partKey, clip });
    return mesh;
  }

  /* El suelo del contenedor y su faldón inferior (belly tank) comparten malla en el GLB: se separan por posición. */
  let shellPositions = byMat.get('estructura-container');
  if (!shellPositions) throw new Error('El modelo no contiene la estructura del contenedor');
  shellPositions = concatFloat(shellPositions);
  const skirt = [];
  const body = [];
  for (let i = 0; i < shellPositions.length; i += 9) {
    let maxY = -Infinity, minAbsX = Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let k = 0; k < 3; k++) {
      const x = shellPositions[i + 3 * k], y = shellPositions[i + 3 * k + 1], z = shellPositions[i + 3 * k + 2];
      if (y > maxY) maxY = y;
      if (Math.abs(x) < minAbsX) minAbsX = Math.abs(x);
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    const perimeter = minAbsX > 1.7 || maxZ > 7.85 || minZ < -8.0;
    const target = maxY <= 0.085 && perimeter ? skirt : body;
    target.push(shellPositions.subarray(i, i + 9));
  }
  const shellBody = concatFloat(body);
  const shellSkirt = concatFloat(skirt);

  const wallClip = [planes.wall, planes.floor];
  const order = ['estructura-container', 'estructura-belly-tank', 'torre-extraccion', 'motor', 'ventilador-del-motor', 'aspas-ventilador',
    'silenciador-escape', 'aislamiento-tubo-escape', 'cuadro-de-potencia', 'cuadros-de-control', 'filtros-de-aire'];
  const clipFor = {
    'torre-extraccion': [planes.roof, planes.floor], 'estructura-belly-tank': [planes.tankWall],
    'silenciador-escape': [planes.roof, planes.floor], 'aislamiento-tubo-escape': [planes.roof, planes.floor]
  };

  for (const name of order) {
    const look = LOOKS[name];
    if (name === 'estructura-container') {
      addLayer(shellBody, look, 'shell', { clip: wallClip, name: 'contenedor' });
      if (shellSkirt.length) addLayer(shellSkirt, look, 'tank', { clip: [planes.tankWall, planes.floor], name: 'faldon-belly-tank' });
      continue;
    }
    const list = byMat.get(name);
    if (!list) continue;
    addLayer(concatFloat(list), look, look.part, { clip: clipFor[name] || [planes.floor], name });
    await nextFrame(); // deja respirar al navegador entre materiales pesados
  }
  byMat.clear();

  /* ---- Medidas reales del modelo ---- */
  const boxOf = (name) => {
    const layer = pickables.find((p) => p.mesh.name === name);
    return layer ? layer.mesh.geometry.boundingBox.clone() : null;
  };
  const towerBox = boxOf('torre-extraccion') || new THREE.Box3(new THREE.Vector3(-1.9, 4.08, -8.3), new THREE.Vector3(1.9, 9.5, -5.7));
  const pipeBox = boxOf('aislamiento-tubo-escape');
  const silBox = boxOf('silenciador-escape');
  const shellBox = new THREE.Box3().copy(partState.shell.box);

  /* Cota del borde superior de las paredes: la más alta con masa de vértices */
  let roofY = 4.08;
  {
    const bins = new Map();
    for (let i = 0; i < shellBody.length; i += 3) {
      const y = shellBody[i + 1];
      if (y < 3.6 || y > 4.4 || shellBody[i + 2] < -5.4) continue;
      const b = Math.round(y / 0.005);
      bins.set(b, (bins.get(b) || 0) + 1);
    }
    let best = -Infinity;
    bins.forEach((count, b) => { if (count >= 150 && b > best) best = b; });
    if (best > -Infinity) roofY = best * 0.005;
  }
  const roofCut = Math.min(roofY, towerBox.min.y) - 0.07;
  MODES.interior.clip.roof = roofCut;
  MODES.tank.clip.roof = roofCut;

  /* ---- Tejado corrugado (el modelo original está abierto por arriba) ---- */
  {
    const look = { ...LOOKS['estructura-container'], roof: true };
    const x0 = -1.88, x1 = 1.88;
    const zStart = towerBox.max.z + 0.01;
    const zEnd = Math.min(shellBox.max.z - 0.07, 8.2);
    const yBase = roofY - 0.03, depth = 0, pitch = 2;
    const hole = pipeBox
      ? { x0: pipeBox.min.x - 0.08, x1: pipeBox.max.x + 0.08, z0: pipeBox.min.z - 0.08, z1: pipeBox.max.z + 0.08 }
      : null;
    const pieces = [];
    if (hole) {
      pieces.push(corrugatedPanel(x0, x1, zStart, hole.z0, yBase, depth, pitch));
      pieces.push(corrugatedPanel(x0, x1, hole.z1, zEnd, yBase, depth, pitch));
      pieces.push(corrugatedPanel(x0, hole.x0, hole.z0, hole.z1, yBase, depth, pitch));
      pieces.push(corrugatedPanel(hole.x1, x1, hole.z0, hole.z1, yBase, depth, pitch));
    } else {
      pieces.push(corrugatedPanel(x0, x1, zStart, zEnd, yBase, depth, pitch));
    }
    // largueros de coronación: tapan el canto de la chapa corrugada
    const box = (cx, cy, cz, w, h, d) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(cx, cy, cz);
      return positionsOf(g);
    };
    const railH = 0.12, railY = roofY - 0.05 + railH / 2;
    pieces.push(box(-1.92, railY, (zStart + zEnd) / 2, 0.16, railH, zEnd - zStart));
    pieces.push(box(1.92, railY, (zStart + zEnd) / 2, 0.16, railH, zEnd - zStart));
    pieces.push(box(0, railY, zEnd, 3.84, railH, 0.1));
    addLayer(concatFloat(pieces), look, 'shell', { clip: [planes.wall, planes.roof, planes.floor], name: 'tejado' });
  }

  /* ---- Sillines del silenciador ---- */
  if (silBox) {
    const R = (silBox.max.y - silBox.min.y) / 2;
    const cy = (silBox.max.y + silBox.min.y) / 2;
    const cx = (silBox.max.x + silBox.min.x) / 2;
    const len = silBox.max.z - silBox.min.z;
    const parts = [0.5, 0.85].map((f) => {
      const g = saddleGeometry(R + 0.14, cy - roofY, R, 0.07, silBox.min.z + len * f, roofY - 0.02);
      for (let i = 0; i < g.length; i += 3) g[i] += cx;
      return g;
    });
    addLayer(concatFloat(parts), { color: 0x2a2e33, rough: 0.5, metal: 0.6 }, 'exhaust', { clip: [planes.roof, planes.floor], name: 'sillines-silenciador' });
  }

  /* ---- Logotipos originales sobre la chapa ---- */
  const texLoader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const raycaster = new THREE.Raycaster();
  const decalMat = (tex) => new THREE.MeshStandardMaterial({
    map: tex, transparent: true, roughness: 0.55, metalness: 0.0, depthWrite: false, side: THREE.FrontSide,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, emissive: 0x2ab4d6, emissiveIntensity: 0
  });

  function wrapDecal(spec, tex) {
    const { axis, side, along, y, width, aspect, outerMin } = spec;
    const height = width / aspect;
    const N = Math.max(16, Math.round(width / 0.012));
    const a0 = along - width / 2, a1 = along + width / 2;
    const pad = 0.3;
    const keep = [];
    for (let i = 0; i < shellBody.length; i += 9) {
      let ok = true, yMin = Infinity, yMax = -Infinity, aMin = Infinity, aMax = -Infinity;
      for (let k = 0; k < 3; k++) {
        const x = shellBody[i + 3 * k], yy = shellBody[i + 3 * k + 1], z = shellBody[i + 3 * k + 2];
        const a = axis === 'x' ? z : x;
        if ((axis === 'x' ? x : z) * side < outerMin) { ok = false; break; }
        if (yy < yMin) yMin = yy;
        if (yy > yMax) yMax = yy;
        if (a < aMin) aMin = a;
        if (a > aMax) aMax = a;
      }
      // se conservan los triángulos que SOLAPAN la franja del logotipo (las costillas de la chapa son tiras altas)
      if (ok && yMax >= y - height / 2 - pad && yMin <= y + height / 2 + pad && aMax >= a0 - pad && aMin <= a1 + pad) keep.push(shellBody.subarray(i, i + 9));
    }
    if (!keep.length) return null;
    const probeGeo = new THREE.BufferGeometry();
    probeGeo.setAttribute('position', new THREE.BufferAttribute(concatFloat(keep), 3));
    const probe = new THREE.Mesh(probeGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    probe.updateMatrixWorld(true);
    const dir = axis === 'x' ? new THREE.Vector3(-side, 0, 0) : new THREE.Vector3(0, 0, -side);
    // el rayo parte desde fuera de la pared y mira hacia dentro
    const profile = new Array(N + 1).fill(null);
    const origin = new THREE.Vector3();
    for (let i = 0; i <= N; i++) {
      const a = lerp(a0, a1, i / N);
      const out = (axis === 'x' ? 6 : 12) * side;
      if (axis === 'x') origin.set(out, y, a); else origin.set(a, y, out);
      raycaster.set(origin, dir);
      raycaster.far = 12;
      const hit = raycaster.intersectObject(probe, false)[0];
      if (hit) profile[i] = axis === 'x' ? hit.point.x : hit.point.z;
    }
    probeGeo.dispose();
    const known = profile.filter((v) => v !== null);
    if (!known.length) return null;
    const fallback = known.reduce((m, v) => (Math.abs(v) > Math.abs(m) ? v : m), known[0]);
    for (let i = 0; i <= N; i++) if (profile[i] === null) profile[i] = fallback;

    const lift = 0.004;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const a = axis === 'x' ? lerp(a0, a1, u) : lerp(a1, a0, u); // mirar la pared desde fuera: texto de izquierda a derecha
      const n = profile[axis === 'x' ? i : N - i] + side * lift;
      for (const yy of [y - height / 2, y + height / 2]) {
        if (axis === 'x') pos.push(n, yy, a); else pos.push(a, yy, n);
      }
      uv.push(u, 0, u, 1);
    }
    for (let i = 0; i < N; i++) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    // orientar las caras hacia fuera
    const n0 = new THREE.Vector3().fromBufferAttribute(g.attributes.normal, 0);
    const outward = axis === 'x' ? new THREE.Vector3(side, 0, 0) : new THREE.Vector3(0, 0, side);
    if (n0.dot(outward) < 0) {
      const flipped = [];
      for (let i = 0; i < idx.length; i += 3) flipped.push(idx[i], idx[i + 2], idx[i + 1]);
      g.setIndex(flipped);
      g.computeVertexNormals();
    }
    g.computeBoundingBox();
    const mat = decalMat(tex);
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return { mesh, mat, g };
  }

  await Promise.all(DECALS.map((spec) => new Promise((resolve) => {
    texLoader.load(spec.url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      const d = wrapDecal(spec, tex);
      if (d) {
        world.add(d.mesh);
        partState.shell.entries.push({ mesh: d.mesh, material: d.mat, order: 1, clip: [], decal: true });
        decalMeshes.push(d.mesh);
      }
      resolve();
    }, undefined, () => resolve());
  })));

  /* ---- Suelo ---- */
  const floorY = Math.min(shellBox.min.y, partState.tank.box.min.y) - 0.005;
  const stageGroup = new THREE.Group();
  stageGroup.position.y = floorY;
  scene.add(stageGroup);
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(17, 72),
    new THREE.MeshBasicMaterial({ map: radialTexture(), color: 0x5cc9e0, transparent: true, opacity: 0.2, depthWrite: false })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.renderOrder = -10;
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), new THREE.ShadowMaterial({ opacity: 0.42, depthWrite: false }));
  catcher.rotation.x = -Math.PI / 2;
  catcher.position.y = 0.002;
  catcher.receiveShadow = true;
  catcher.renderOrder = -9;
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x5cc9e0, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
  const ringA = new THREE.Mesh(new THREE.RingGeometry(11.0, 11.04, 128), ringMat);
  const ringB = new THREE.Mesh(new THREE.RingGeometry(14.2, 14.23, 128), ringMat.clone());
  ringB.material.opacity = 0.16;
  [ringA, ringB].forEach((r) => { r.rotation.x = -Math.PI / 2; r.position.y = 0.004; r.renderOrder = -8; });
  stageGroup.add(glow, catcher, ringA, ringB);

  /* ---- Navidad (hasta el 8 de enero de 2027, hora de Madrid) ----
     Exterior: nieve en el tejado, luces de colores, coronas en la torre, árbol con regalos y nieve que cae.
     Interior del contenedor: guirnaldas de abeto con lazos, luces cálidas y bolas.
     Belly tank: envuelto con cinta roja y lazo, con luces en el borde.
     Cada grupo se ve solo en su vista y todo desaparece solo después de esa fecha (?navidad=0/1 para probar). */
  const XMAS = (() => { const f = /[?&]navidad=(0|1)\b/.exec(location.search); return f ? f[1] === '1' : Date.now() < Date.UTC(2027, 0, 8, 23, 0, 0); })();
  const xmasViews = { exterior: new THREE.Group(), interior: new THREE.Group(), tank: new THREE.Group() };
  const glowTex = radialTexture();
  const xmasColors = [0xff4d4d, 0xffd34d, 0x3ee07a, 0x4fb7ff, 0xff8ad8];
  const xmasBulbMats = xmasColors.map((c) => new THREE.MeshBasicMaterial({ color: c }));
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));   // tamaño de un halo en Points = tamaño en metros / tanHalf
  const xmasGlowMats = xmasColors.map((c) => new THREE.PointsMaterial({ map: glowTex, color: c, size: 0.75 / tanHalf, sizeAttenuation: true, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  const warmBase = [0xffe4b0, 0xffd08f, 0xfff0d2];
  const warmMats = warmBase.map((c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
  const warmGlowMats = warmBase.map(() => new THREE.PointsMaterial({ map: glowTex, color: 0xffc469, size: 0.3 / tanHalf, sizeAttenuation: true, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
  let xmasTreeBox = null, xmasSnow = null, xmasTw = 0;
  if (XMAS) {
    let seed = 20261224;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const UP = V(0, 1, 0), FWD = V(0, 0, 1);
    const ext = xmasViews.exterior, inn = xmasViews.interior, tnk = xmasViews.tank;

    /* Materiales */
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, emissive: 0xc8dcf0, emissiveIntensity: 0.22 });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide });
    const pineCore = new THREE.MeshStandardMaterial({ color: 0x123824, roughness: 0.95 });
    const ribbon = new THREE.MeshStandardMaterial({ color: 0xb3121f, roughness: 0.38, metalness: 0.12 });
    const ribbonTank = new THREE.MeshStandardMaterial({ color: 0xb3121f, roughness: 0.38, metalness: 0.12, clippingPlanes: [planes.tankWall], clipShadows: true });
    const goldRibbon = new THREE.MeshStandardMaterial({ color: 0xd9ad4b, roughness: 0.3, metalness: 0.85 });
    const starMat = new THREE.MeshStandardMaterial({ color: 0xffd36b, emissive: 0xffaa22, emissiveIntensity: 0.85, roughness: 0.3, metalness: 0.6 });
    const baubleMats = [0xa50f26, 0xd8aa45, 0xcfd5dc, 0x7d0c1f].map((c, i) => new THREE.MeshStandardMaterial({ color: c, roughness: i === 2 ? 0.1 : 0.18, metalness: 0.9, envMapIntensity: 1.5 }));
    const berryMat = new THREE.MeshStandardMaterial({ color: 0xc8142c, roughness: 0.25, metalness: 0.2 });

    /* Ramita de abeto: tallo con agujas alrededor; se repite miles de veces con InstancedMesh */
    const sprigGeo = (() => {
      const parts = [];
      const nd = new THREE.ConeGeometry(0.012, 0.12, 3, 1, true); nd.translate(0, 0.06, 0);
      const stem = new THREE.CylinderGeometry(0.005, 0.009, 0.22, 4, 1, true); stem.rotateX(Math.PI / 2); stem.translate(0, 0, 0.11);
      parts.push(stem);
      const q = new THREE.Quaternion(), d = new THREE.Vector3();
      for (let i = 0; i < 11; i++) {
        const a = i * 2.39996, t = 0.03 + (i / 10) * 0.17;
        d.set(Math.cos(a), Math.sin(a), 0.62).normalize();
        const g = nd.clone(); g.applyQuaternion(q.setFromUnitVectors(UP, d)); g.translate(0, 0, t);
        parts.push(g);
      }
      const tip = nd.clone(); tip.rotateX(Math.PI / 2); tip.translate(0, 0, 0.2); parts.push(tip);
      const m = mergeGeometries(parts); m.computeBoundingSphere();
      return m;
    })();
    const pineCols = [0x1b5236, 0x205f3e, 0x276d47, 0x2f7a50, 0x174a31, 0x2a6a3c].map((c) => new THREE.Color(c));
    const sprigAt = (pos, dir, s) => {
      const q = new THREE.Quaternion().setFromUnitVectors(FWD, dir.clone().normalize());
      q.multiply(new THREE.Quaternion().setFromAxisAngle(FWD, rand() * Math.PI * 2));
      return new THREE.Matrix4().compose(pos.clone(), q, V(s, s, s));
    };
    const pineMesh = (list, parent) => {
      const mesh = new THREE.InstancedMesh(sprigGeo, pineMat, list.length);
      list.forEach((mx, i) => { mesh.setMatrixAt(i, mx); mesh.setColorAt(i, pineCols[Math.floor(rand() * pineCols.length)]); });
      mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere(); mesh.castShadow = true;
      parent.add(mesh); return mesh;
    };

    /* Luces cálidas: se agrupan por fase de parpadeo y se dibujan juntas (bombilla instanciada + halo en Points) */
    const bulbGeo = new THREE.SphereGeometry(1, 10, 8);
    const pending = [];
    const addLight = (parent, p) => pending.push([parent, p.clone()]);
    const viewOf = (o) => { while (o && !Object.values(xmasViews).includes(o)) o = o.parent; return o; };
    const flushLights = (size = 0.034) => {
      Object.values(xmasViews).forEach((g) => g.updateMatrixWorld(true));
      const lightSets = new Map();
      pending.forEach(([parent, p], i) => {
        const view = viewOf(parent);
        if (!lightSets.has(view)) lightSets.set(view, warmMats.map(() => []));
        lightSets.get(view)[i % 3].push(p.applyMatrix4(parent.matrixWorld));
      });
      lightSets.forEach((sets, parent) => sets.forEach((pts, k) => {
      if (!pts.length) return;
      const mesh = new THREE.InstancedMesh(bulbGeo, warmMats[k], pts.length);
      pts.forEach((p, i) => mesh.setMatrixAt(i, new THREE.Matrix4().compose(p, new THREE.Quaternion(), V(size, size * 1.25, size))));
      mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere();
      parent.add(mesh);
      const glow = new THREE.Points(new THREE.BufferGeometry().setFromPoints(pts), warmGlowMats[k]);
      glow.renderOrder = 5; parent.add(glow);
    }));
    };

    /* Curva con festones entre dos puntos, y ramitas a lo largo de ella */
    const swag = (a, b, n, sag) => {
      const pts = [];
      for (let i = 0; i <= n * 18; i++) {
        const t = i / (n * 18), s = (t * n) % 1;
        const p = a.clone().lerp(b, t); p.y -= sag * 4 * s * (1 - s); pts.push(p);
      }
      return pts;
    };
    const walk = (pts, step, fn, start = 0) => {
      let acc = start;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], L = a.distanceTo(b);
        while (acc < L) { fn(a.clone().lerp(b, acc / L), b.clone().sub(a).normalize()); acc += step; }
        acc -= L;
      }
    };
    const garlandSprigs = (pts, list, thick = 1, parent = null) => {
      const N = new THREE.Vector3(), B = new THREE.Vector3();
      if (parent) {
        const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.075 * thick, 8), pineCore);
        tube.castShadow = true; parent.add(tube);
      }
      walk(pts, 0.03, (p, T) => {
        N.crossVectors(T, Math.abs(T.y) > 0.9 ? V(1, 0, 0) : UP).normalize(); B.crossVectors(T, N);
        for (let k = 0; k < 3; k++) {
          const th = rand() * Math.PI * 2;
          const d = N.clone().multiplyScalar(Math.cos(th) * 0.85).addScaledVector(B, Math.sin(th) * 0.85).addScaledVector(T, (k % 2 ? 1 : -1) * (0.35 + rand() * 0.4)).normalize();
          list.push(sprigAt(p.clone().addScaledVector(d, 0.03), d, thick * (0.8 + rand() * 0.35)));
        }
      });
    };

    /* Lazo de cinta: dos lazadas, dos caídas y el nudo (mira hacia +z) */
    const loopGeo = new THREE.TorusGeometry(0.5, 0.13, 8, 24);
    const tailGeo = new THREE.BoxGeometry(0.2, 0.62, 0.04);
    const knotGeo = new THREE.SphereGeometry(0.15, 14, 10);
    const makeBow = (s, mat) => {
      const g = new THREE.Group();
      [-1, 1].forEach((sx) => {
        const l = new THREE.Mesh(loopGeo, mat); l.scale.set(0.62, 0.4, 0.3); l.position.set(sx * 0.34, 0.06, 0); l.rotation.z = sx * 0.28; g.add(l);
        const t = new THREE.Mesh(tailGeo, mat); t.position.set(sx * 0.17, -0.32, 0.03); t.rotation.z = sx * 0.42; g.add(t);
      });
      const k = new THREE.Mesh(knotGeo, mat); k.scale.set(1, 0.9, 0.7); g.add(k);
      g.scale.setScalar(s);
      g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      return g;
    };

    /* Bola de Navidad con su casquillo */
    const ballGeo = new THREE.SphereGeometry(1, 16, 12);
    const capGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.3, 10);
    const bauble = (parent, p, r, mat) => {
      const b = new THREE.Mesh(ballGeo, mat); b.scale.setScalar(r); b.position.copy(p); b.castShadow = true; parent.add(b);
      const c = new THREE.Mesh(capGeo, goldRibbon); c.scale.setScalar(r); c.position.copy(p); c.position.y += r * 1.02; parent.add(c);
    };

    /* ---------- Exterior ---------- */
    const slab = (x0, x1, y, z0, z1, h) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, z1 - z0), snowMat);
      m.position.set((x0 + x1) / 2, y + h / 2, (z0 + z1) / 2);
      m.castShadow = true; m.receiveShadow = true;
      ext.add(m);
      const r = h * 0.55;
      [x0, x1].forEach((x) => {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, z1 - z0, 10), snowMat);
        c.rotation.x = Math.PI / 2; c.position.set(x, y + h * 0.5, (z0 + z1) / 2); ext.add(c);
      });
      const puff = new THREE.SphereGeometry(1, 10, 8);
      [[x0, z0, x0, z1], [x1, z0, x1, z1], [x0, z0, x1, z0], [x0, z1, x1, z1]].forEach(([ax, az, bx, bz], e) => {
        const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(L / 0.32));
        for (let i = 0; i <= n; i++) {
          const t = i / n, rr = h * (0.75 + 0.45 * Math.abs(Math.sin(i * 2.3 + e)));
          const m2 = new THREE.Mesh(puff, snowMat);
          m2.scale.set(rr, rr * 0.8, rr); m2.position.set(ax + (bx - ax) * t, y + h * 0.55, az + (bz - az) * t);
          ext.add(m2);
        }
      });
    };
    const sx = shellBox.max.x - 0.02;
    slab(-sx, sx, roofY + 0.04, towerBox.max.z + 0.05, shellBox.max.z - 0.05, 0.12);
    slab(towerBox.min.x + 0.02, towerBox.max.x - 0.02, towerBox.max.y, towerBox.min.z + 0.02, towerBox.max.z - 0.02, 0.14);
    if (silBox) {
      const R = (silBox.max.y - silBox.min.y) / 2, cx = (silBox.max.x + silBox.min.x) / 2;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.02, R * 1.02, silBox.max.z - silBox.min.z - 0.1, 18, 1, false, -Math.PI / 2.6, Math.PI / 1.3), snowMat);
      cap.rotation.x = Math.PI / 2; cap.rotation.y = Math.PI; cap.position.set(cx, (silBox.max.y + silBox.min.y) / 2 + 0.03, (silBox.max.z + silBox.min.z) / 2);
      ext.add(cap);
    }
    // luces de colores colgando bajo los bordes del tejado y de la torre
    const wireMat = new THREE.LineBasicMaterial({ color: 0x1c262d });
    const threadMat = new THREE.LineBasicMaterial({ color: 0xd9ad4b });
    let ci = 0;
    const colorGlow = xmasColors.map(() => []);
    const colorString = (a, b, step = 0.55, sag = 0.12) => {
      const n = Math.max(2, Math.round(a.distanceTo(b) / step));
      ext.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(swag(a, b, n, sag)), wireMat));
      for (let i = 0; i < n; i++) {
        const p = a.clone().lerp(b, (i + 0.5) / n); p.y -= sag + 0.05;
        const k = ci++ % xmasColors.length;
        const bulb = new THREE.Mesh(bulbGeo, xmasBulbMats[k]);
        bulb.scale.set(0.085, 0.115, 0.085); bulb.position.copy(p); ext.add(bulb);
        colorGlow[k].push(p);
      }
    };
    const yb = roofY + 0.02, ex = shellBox.max.x + 0.05, z0 = towerBox.max.z + 0.05, z1 = shellBox.max.z + 0.05;
    colorString(V(-ex, yb, z0), V(-ex, yb, z1)); colorString(V(ex, yb, z0), V(ex, yb, z1)); colorString(V(-ex, yb, z1), V(ex, yb, z1));
    const ty = towerBox.max.y - 0.02, tx0 = towerBox.min.x - 0.05, tx1 = towerBox.max.x + 0.05, tz0 = towerBox.min.z - 0.05, tz1 = towerBox.max.z + 0.05;
    colorString(V(tx0, ty, tz0), V(tx1, ty, tz0), 0.5); colorString(V(tx1, ty, tz0), V(tx1, ty, tz1), 0.5);
    colorString(V(tx1, ty, tz1), V(tx0, ty, tz1), 0.5); colorString(V(tx0, ty, tz1), V(tx0, ty, tz0), 0.5);
    colorGlow.forEach((pts, k) => { const g = new THREE.Points(new THREE.BufferGeometry().setFromPoints(pts), xmasGlowMats[k]); g.renderOrder = 5; ext.add(g); });

    // corona de abeto con bayas, luces y lazo (mira hacia +z)
    const makeWreath = (R) => {
      const g = new THREE.Group();
      const core = new THREE.Mesh(new THREE.TorusGeometry(R, R * 0.15, 10, 48), pineCore); g.add(core);
      const list = [];
      const steps = Math.round((Math.PI * 2 * R) / 0.03);
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const c = V(Math.cos(a) * R, Math.sin(a) * R, 0), T = V(-Math.sin(a), Math.cos(a), 0), Nr = V(Math.cos(a), Math.sin(a), 0);
        for (let k = 0; k < 3; k++) {
          const d = Nr.clone().multiplyScalar(rand() * 1.6 - 0.8).addScaledVector(FWD, 0.25 + rand() * 0.8).addScaledVector(T, (k % 2 ? 1 : -1) * (0.4 + rand() * 0.4)).normalize();
          list.push(sprigAt(c.clone().addScaledVector(d, 0.02), d, R * (1.0 + rand() * 0.45)));
        }
      }
      pineMesh(list, g);
      const berry = new THREE.SphereGeometry(1, 10, 8);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + 0.2 + rand() * 0.2;
        if (Math.abs(a - Math.PI * 1.5) < 0.45) continue;   // ahí va el lazo
        const c = V(Math.cos(a) * R, Math.sin(a) * R, R * 0.2);
        for (let k = 0; k < 3; k++) {
          const b = new THREE.Mesh(berry, berryMat); b.scale.setScalar(R * 0.05);
          b.position.copy(c).add(V((rand() - 0.5) * R * 0.14, (rand() - 0.5) * R * 0.14, rand() * R * 0.05)); g.add(b);
        }
      }
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + 0.1;
        addLight(g, V(Math.cos(a) * R * (1 + (rand() - 0.5) * 0.25), Math.sin(a) * R * (1 + (rand() - 0.5) * 0.25), R * 0.24));
      }
      const bow = makeBow(R * 0.5, ribbon); bow.position.set(0, -R, R * 0.22); g.add(bow);
      return g;
    };
    const tzc = (towerBox.min.z + towerBox.max.z) / 2, twy = towerBox.max.y - 1.45;
    [[towerBox.min.x - 0.14, -Math.PI / 2], [towerBox.max.x + 0.14, Math.PI / 2]].forEach(([x, ry]) => {
      const w = makeWreath(0.62); w.position.set(x, twy, tzc); w.rotation.y = ry; ext.add(w);
    });

    // árbol de Navidad de abeto (más pequeño que el contenedor) con luces, bolas, estrella y regalos
    const tree = new THREE.Group();
    {
      const H = 2.2, y0 = 0.34;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.5, 10), new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9 }));
      trunk.position.y = 0.25; tree.add(trunk);
      const core = new THREE.Mesh(new THREE.ConeGeometry(0.66, H, 24, 1, true), pineCore);
      core.position.y = y0 + H / 2 - 0.05; tree.add(core);
      const list = [], tips = [];
      const tiers = 12;
      for (let t = 0; t < tiers; t++) {
        const h = t / (tiers - 1);
        const y = y0 + 0.06 + h * (H - 0.3);
        const L = 0.86 * Math.pow(1 - h, 0.92) + 0.13;
        const n = Math.max(5, Math.round(5 + L * 8));
        for (let j = 0; j < n; j++) {
          const a = (j / n) * Math.PI * 2 + t * 0.61 + (rand() - 0.5) * 0.35;
          const dir = V(Math.cos(a), -0.2 - (1 - h) * 0.1, Math.sin(a)).normalize();
          const side = V(-Math.sin(a), 0, Math.cos(a));
          for (let r = 0.05; r < L; r += 0.065) {
            const u = r / L;
            const p = V(0, y, 0).addScaledVector(dir, r); p.y += 0.08 * u * u;
            const s = 0.92 - 0.32 * u;
            [-1, 1].forEach((sd) => {
              const d = dir.clone().multiplyScalar(0.6).addScaledVector(side, sd * 0.72).add(V(0, 0.22, 0)).normalize();
              list.push(sprigAt(p, d, s));
            });
          }
          const tip = V(0, y, 0).addScaledVector(dir, L); tip.y += 0.08;
          list.push(sprigAt(tip.clone().addScaledVector(dir, -0.06), dir.clone().add(V(0, 0.15, 0)).normalize(), 0.7));
          tips.push({ p: tip, dir, h });
        }
      }
      pineMesh(list, tree);
      tips.forEach((tp, i) => {
        if (i % 2) return;
        const p = tp.p.clone().addScaledVector(tp.dir, -0.1 - rand() * 0.22); p.y += 0.02;
        addLight(tree, p);
      });
      let bi = 0;
      tips.forEach((tp, i) => {
        if (i % 5 !== 2 || tp.h > 0.86) return;
        const p = tp.p.clone().addScaledVector(tp.dir, -0.05); p.y -= 0.11;
        bauble(tree, p, 0.05 + (1 - tp.h) * 0.022, baubleMats[bi++ % baubleMats.length]);
      });
      // estrella de cinco puntas (dos piezas cruzadas para que se vea desde cualquier lado)
      const shape = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 0.075 : 0.18, a = Math.PI / 2 + (i * Math.PI) / 5;
        if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r); else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      const starGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 2 });
      starGeo.center();
      const sy = y0 + H + 0.06;
      [0, Math.PI / 2].forEach((ry) => { const s = new THREE.Mesh(starGeo, starMat); s.position.y = sy; s.rotation.y = ry; tree.add(s); });
      const sg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffcf5c, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
      sg.scale.set(0.9, 0.9, 1); sg.position.y = sy; tree.add(sg);
      // regalos al pie
      const gift = (w, h, d, color, band) => {
        const g = new THREE.Group();
        const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.05 }));
        box.position.y = h / 2; g.add(box);
        const rw = Math.min(w, d) * 0.17;
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.012, h + 0.012, rw), band); b1.position.y = h / 2; g.add(b1);
        const b2 = new THREE.Mesh(new THREE.BoxGeometry(rw, h + 0.012, d + 0.012), band); b2.position.y = h / 2; g.add(b2);
        const bow = makeBow(Math.min(w, d) * 0.42, band); bow.position.y = h + Math.min(w, d) * 0.12; g.add(bow);
        g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        return g;
      };
      const g1 = gift(0.5, 0.36, 0.42, 0xa3101f, goldRibbon); g1.position.set(0.85, 0, 0.62); g1.rotation.y = 0.35; tree.add(g1);
      const g2 = gift(0.38, 0.3, 0.36, 0xeef2f5, ribbon); g2.position.set(-0.55, 0, 0.92); g2.rotation.y = -0.5; tree.add(g2);
      const g3 = gift(0.3, 0.42, 0.3, 0x1f5d3f, goldRibbon); g3.position.set(0.18, 0, 1.18); g3.rotation.y = 0.15; tree.add(g3);
      const g4 = gift(0.32, 0.22, 0.28, 0xd9ad4b, ribbon); g4.position.set(1.12, 0, -0.12); g4.rotation.y = -0.2; tree.add(g4);
    }
    tree.position.set(shellBox.min.x - 1.25, floorY, shellBox.max.z + 0.35);
    tree.rotation.y = -0.6;
    tree.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    ext.add(tree);
    tree.updateMatrixWorld(true);
    xmasTreeBox = new THREE.Box3().setFromObject(tree);

    // nieve que cae alrededor de la unidad (se anima en la GPU)
    {
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      const N = coarse ? 380 : 750, Hs = 13;
      const pos = new Float32Array(N * 3), sd = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        const r = 1.5 + Math.sqrt(rand()) * 13.5, a = rand() * Math.PI * 2;
        pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = rand() * Hs; pos[i * 3 + 2] = Math.sin(a) * r * 1.15;
        sd[i] = rand();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
      const mat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uH: { value: Hs }, uScale: { value: 200 }, uMax: { value: 16 }, uMap: { value: glowTex } },
        vertexShader: `
          attribute float aSeed; uniform float uTime, uH, uScale, uMax; varying float vA;
          void main(){
            vec3 p = position;
            p.y = mod(p.y - uTime * (0.32 + aSeed * 0.4), uH);
            p.x += sin(uTime * 0.55 + aSeed * 40.0) * 0.35;
            p.z += cos(uTime * 0.45 + aSeed * 23.0) * 0.35;
            vA = smoothstep(0.0, 0.8, p.y) * smoothstep(uH, uH - 2.5, p.y);
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = min(uMax, uScale * (0.45 + aSeed * 0.9) / -mv.z);
          }`,
        fragmentShader: `
          uniform sampler2D uMap; varying float vA;
          void main(){ float a = texture2D(uMap, gl_PointCoord).a; gl_FragColor = vec4(0.94, 0.97, 1.0, a * vA * 0.85); }`,
        transparent: true, depthWrite: false
      });
      xmasSnow = new THREE.Points(geo, mat);
      xmasSnow.position.y = floorY;
      xmasSnow.frustumCulled = false;
      xmasSnow.renderOrder = 6;
      xmasSnow.visible = !reduceMotion;
      ext.add(xmasSnow);
    }

    /* ---------- Interior del contenedor: guirnaldas en lo alto de las paredes ---------- */
    {
      const gy = roofCut - 0.16, list = [];
      const wallGarland = (a, b, n, sag, bowRot) => {
        const pts = swag(a, b, n, sag);
        garlandSprigs(pts, list, 0.95, inn);
        walk(pts, 0.3, (p) => addLight(inn, p.clone().add(V((rand() - 0.5) * 0.12, (rand() - 0.5) * 0.1 - 0.04, (rand() - 0.5) * 0.12))), 0.12);
        for (let k = 0; k <= n; k++) {
          const p = a.clone().lerp(b, k / n);
          const bow = makeBow(0.24, ribbon); bow.position.copy(p).add(V(0, 0.02, 0)); bow.rotation.y = bowRot;
          bow.position.add(V(Math.sin(bowRot) * 0.14, 0, Math.cos(bowRot) * 0.14)); inn.add(bow);
          if (k < n) {
            const m = a.clone().lerp(b, (k + 0.5) / n); m.y -= sag + 0.2;
            m.add(V(Math.sin(bowRot) * 0.06, 0, Math.cos(bowRot) * 0.06));
            bauble(inn, m, 0.075, baubleMats[k % 2 ? 0 : 1]);
            inn.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([m.clone().add(V(0, 0.08, 0)), m.clone().add(V(0, 0.2, 0))]), threadMat));
          }
        }
      };
      const wx = shellBox.min.x + 0.36;
      wallGarland(V(wx, gy, shellBox.min.z + 0.4), V(wx, gy, shellBox.max.z - 0.35), 9, 0.34, Math.PI / 2);
      const ez = shellBox.min.z + 0.36;
      wallGarland(V(wx, gy, ez), V(1.4, gy, ez), 2, 0.26, 0);
      pineMesh(list, inn);
      // corona en la pared del fondo, junto a la torre
      const w = makeWreath(0.42); w.position.set(-0.75, 2.55, ez - 0.04); inn.add(w);
    }

    /* ---------- Belly tank: envuelto como un regalo ---------- */
    {
      const tb = partState.tank.box, zc = tb.min.z + (tb.max.z - tb.min.z) * 0.78, bw = 0.34, e = 0.025;
      const band = (w, h, d, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ribbonTank); m.position.set(x, y, zc); m.castShadow = true; tnk.add(m); };
      const cx = (tb.min.x + tb.max.x) / 2, cy = (tb.min.y + tb.max.y) / 2, W = tb.max.x - tb.min.x + e * 2, Ht = tb.max.y - tb.min.y + e * 2;
      band(W, e, bw, cx, tb.max.y + e / 2); band(W, e, bw, cx, tb.min.y - e / 2);
      band(e, Ht, bw, tb.min.x - e / 2, cy); band(e, Ht, bw, tb.max.x + e / 2, cy);
      const bow = makeBow(0.62, ribbon); bow.position.set(cx - 0.4, tb.max.y + 0.3, zc); bow.rotation.y = Math.PI / 2; tnk.add(bow);
      const lx = tb.min.x - 0.03, ly = tb.max.y + 0.05;
      const str = (a, b, n) => {
        const pts = swag(a, b, n, 0.07);
        tnk.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
        walk(pts, 0.42, (p) => addLight(tnk, p.clone().add(V(0, -0.05, 0))), 0.2);
      };
      str(V(lx, ly, tb.min.z + 0.05), V(lx, ly, tb.max.z - 0.05), 30);
      str(V(lx, ly, tb.max.z - 0.03), V(1.5, ly, tb.max.z - 0.03), 6);
      str(V(lx, ly, tb.min.z + 0.03), V(1.5, ly, tb.min.z + 0.03), 6);
    }

    flushLights();

    /* Todo lo que no se mueve se junta en una sola malla por material y los cables en un solo trazo:
       de cientos de llamadas de dibujo a unas pocas, para que el giro siga fluido en el móvil */
    const bake = (root) => {
      root.updateMatrixWorld(true);
      const meshes = new Map(), lines = new Map(), drop = [];
      root.traverse((o) => {
        if (o === root || o.isInstancedMesh || o.isPoints || o.isSprite) return;
        if (o.isLine) {
          const pos = o.geometry.attributes.position, v = new THREE.Vector3(), seg = [];
          for (let i = 0; i < pos.count - 1; i++) {
            seg.push(v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).clone(), v.fromBufferAttribute(pos, i + 1).applyMatrix4(o.matrixWorld).clone());
          }
          if (!lines.has(o.material)) lines.set(o.material, []);
          lines.get(o.material).push(...seg); drop.push(o); return;
        }
        if (!o.isMesh) return;
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        Object.keys(g.attributes).forEach((k) => { if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); });
        g.applyMatrix4(o.matrixWorld);
        if (!meshes.has(o.material)) meshes.set(o.material, []);
        meshes.get(o.material).push(g); drop.push(o);
      });
      drop.forEach((o) => o.parent.remove(o));
      meshes.forEach((list, mat) => {
        const m = new THREE.Mesh(mergeGeometries(list), mat);
        m.castShadow = true; m.receiveShadow = true; root.add(m);
      });
      lines.forEach((pts, mat) => root.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), mat)));
    };
    Object.values(xmasViews).forEach(bake);
    Object.entries(xmasViews).forEach(([k, g]) => { g.visible = k === 'exterior'; scene.add(g); });
  }

  /* ======================================================================
     Estado de la vista, selección y animaciones
     ====================================================================== */
  let mode = 'exterior';
  let selected = null;
  let hovered = null;
  let userAuto = !reduceMotion;
  let dirty = true;
  let shadowDirty = true;
  let tween = null;
  let modeAnim = null;
  let idleTimer = 0;
  let interacting = false;

  const cur = { roof: MODES.exterior.clip.roof, wall: MODES.exterior.clip.wall, tankWall: MODES.exterior.clip.tankWall, floor: MODES.exterior.clip.floor, lamps: 0, sun: new THREE.Vector3(...MODES.exterior.sun) };

  const partKeys = Object.keys(PARTS).filter((k) => partState[k].entries.length);
  const partBox = {};
  partKeys.forEach((k) => { partBox[k] = partState[k].box.clone(); });

  /* ---- Cámara ---- */
  const fitMul = () => clamp(1.3 / camera.aspect, 1, 1.6);
  const tmp = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const unitBox = new THREE.Box3();
  partKeys.forEach((k) => unitBox.union(partBox[k]));
  if (xmasTreeBox) unitBox.union(xmasTreeBox);   // en Navidad el árbol también entra en el encuadre
  const fitBoxes = { unit: unitBox, tank: partBox.tank };

  /* Distancia mínima a la que toda la caja cabe en pantalla desde el ángulo dado (θ, φ).
     Con ella el conjunto nunca se corta, ni de perfil ni de frente ni desde arriba. */
  const fwd = new THREE.Vector3(), rgt = new THREE.Vector3(), upv = new THREE.Vector3(), ctr = new THREE.Vector3(), cor = new THREE.Vector3();
  function fitDistance(box, theta, phi, aspect = camera.aspect, margin = 0.9) {
    const sp = Math.sin(phi), cp = Math.cos(phi), st = Math.sin(theta), ct = Math.cos(theta);
    fwd.set(-sp * st, -cp, -sp * ct);        // dirección de mira
    upv.set(-cp * st, sp, -cp * ct);
    rgt.crossVectors(fwd, upv);
    box.getCenter(ctr);
    const ty = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), tx = ty * aspect;
    let D = 0;
    for (let i = 0; i < 8; i++) {
      cor.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(ctr);
      const zc = cor.dot(fwd);
      D = Math.max(D, Math.abs(cor.dot(rgt)) / (margin * tx) - zc, Math.abs(cor.dot(upv)) / (margin * ty) - zc);
    }
    return D;
  }
  const modeBox = (m) => fitBoxes[MODES[m].cam.fit] || null;
  const modeFit = (m, theta, phi, aspect) => {
    const box = modeBox(m);
    return box ? fitDistance(box, theta, phi, aspect, m === 'tank' ? 0.86 : 0.84) : null;
  };
  let zoomFactor = 1; // zoom elegido por la persona respecto al encuadre automático

  function applyView(v) {
    controls.setState({ theta: v.theta, phi: v.phi, radius: v.dist, target: tmp.set(v.tx, v.ty, v.tz) });
    dirty = true;
  }
  const currentView = () => controls.getState();
  function flyTo(to, ms = 1300) {
    const from = currentView();
    tip.classList.remove('on');
    const goal = { ...from, ...to };
    goal.theta = from.theta + angDiff(from.theta, goal.theta);
    goal.phi = from.phi + angDiff(from.phi, goal.phi);
    goal.dist = clamp(goal.dist, 4.8, 44);
    if (reduceMotion || ms <= 0) { tween = null; applyView(goal); return; }
    tween = { t0: performance.now(), ms, from, to: goal };
  }
  function stepTween(now) {
    if (!tween) return false;
    const k = clamp((now - tween.t0) / tween.ms, 0, 1);
    const e = ease(k);
    const f = tween.from, t = tween.to;
    applyView({
      tx: lerp(f.tx, t.tx, e), ty: lerp(f.ty, t.ty, e), tz: lerp(f.tz, t.tz, e),
      theta: lerp(f.theta, t.theta, e), phi: lerp(f.phi, t.phi, e), dist: lerp(f.dist, t.dist, e)
    });
    if (k >= 1) {
      tween = null;
      if (mode === 'exterior' && !selected) {
        const f = modeFit('exterior', controls.theta, controls.phi, camera.aspect);
        if (f > 0) zoomFactor = clamp(controls.radius / f, 0.3, 2);
      }
    }
    return true;
  }
  const presetView = (m) => {
    const c = MODES[m].cam;
    const box = modeBox(m);
    if (box) {
      // objetivo = centro de la caja que se encuadra; distancia calculada para que quepa entera
      box.getCenter(tmpB);
      const d = fitDistance(box, c.theta, c.phi, camera.aspect, m === 'tank' ? 0.86 : 0.84);
      return { tx: tmpB.x, ty: tmpB.y, tz: tmpB.z, theta: c.theta, phi: c.phi, dist: d };
    }
    return { tx: c.target[0], ty: c.target[1], tz: c.target[2], theta: c.theta, phi: c.phi, dist: c.dist * fitMul() };
  };
  function focusView(key) {
    const b = partBox[key];
    if (!b || mode !== 'exterior' && key === 'shell') return presetView(mode);
    const center = b.getCenter(new THREE.Vector3());
    const r = b.getBoundingSphere(new THREE.Sphere()).radius;
    const v = currentView();
    const half = THREE.MathUtils.degToRad(camera.fov / 2);
    const out = { tx: center.x, ty: center.y, tz: center.z, dist: clamp((r / Math.sin(half)) * 0.8 * fitMul(), 6.5, 36), phi: clamp(v.phi, 0.7, 1.4), theta: v.theta };
    if (mode !== 'exterior' && Math.abs(angDiff(v.theta, MODES[mode].cam.theta)) > 1.2) out.theta = MODES[mode].cam.theta;
    if (key === 'shell' && mode === 'exterior') return presetView('exterior');
    return out;
  }

  /* ---- Modo (exterior / interior / belly tank) ---- */
  function setMode(next, { instant = false } = {}) {
    if (!MODES[next]) return;
    const m = MODES[next];
    mode = next;
    document.querySelectorAll('[data-model-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modelView === next)));
    select(null, { fly: false, quiet: true });
    setHover(null);
    buildChips();
    setInfo(m.title, m.desc);
    const to = { roof: m.clip.roof, wall: m.clip.wall, tankWall: m.clip.tankWall, floor: m.clip.floor, lamps: m.lamps, sun: new THREE.Vector3(...m.sun) };
    if (instant || reduceMotion) {
      Object.assign(cur, { roof: to.roof, wall: to.wall, tankWall: to.tankWall, floor: to.floor, lamps: to.lamps });
      cur.sun.copy(to.sun);
      modeAnim = null;
      syncScalars();
    } else {
      modeAnim = { t0: performance.now(), ms: 1500, from: { roof: cur.roof, wall: cur.wall, tankWall: cur.tankWall, floor: cur.floor, lamps: cur.lamps, sun: cur.sun.clone() }, to };
    }
    flyTo(presetView(next), instant ? 0 : 1500);
    shadowDirty = true;
    dirty = true;
  }
  function syncScalars() {
    planes.roof.constant = cur.roof;
    planes.wall.constant = cur.wall;
    planes.tankWall.constant = cur.tankWall;
    planes.floor.constant = cur.floor;
    lamps.forEach((l) => { l.intensity = cur.lamps * 16; });
    sun.position.copy(cur.sun);
    shadowDirty = true;
  }
  function stepMode(now) {
    if (!modeAnim) return false;
    const k = clamp((now - modeAnim.t0) / modeAnim.ms, 0, 1);
    const e = ease(k);
    const { from, to } = modeAnim;
    cur.roof = lerp(from.roof, to.roof, e);
    cur.wall = lerp(from.wall, to.wall, e);
    cur.tankWall = lerp(from.tankWall, to.tankWall, e);
    cur.floor = lerp(from.floor, to.floor, e);
    cur.lamps = lerp(from.lamps, to.lamps, e);
    cur.sun.lerpVectors(from.sun, to.sun, e);
    syncScalars();
    if (k >= 1) modeAnim = null;
    return true;
  }

  /* ---- Información y chips ---- */
  const nameEl = $('partName'), descEl = $('partDesc'), chipsEl = $('partChips');
  function setInfo(title, desc) {
    if (nameEl) nameEl.textContent = title;
    if (descEl) descEl.textContent = desc;
  }
  function buildChips() {
    if (!chipsEl) return;
    chipsEl.textContent = '';
    MODES[mode].chips.filter((k) => partState[k] && partState[k].entries.length).forEach((k) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = PARTS[k].short;
      b.dataset.part = k;
      b.setAttribute('aria-pressed', String(selected === k));
      b.addEventListener('click', () => select(selected === k ? null : k, { fly: true }));
      b.addEventListener('pointerenter', () => setHover(k));
      b.addEventListener('pointerleave', () => setHover(null));
      li.appendChild(b);
      chipsEl.appendChild(li);
    });
  }

  /* ---- Selección con transparencia ---- */
  function select(key, { fly = true, quiet = false } = {}) {
    if (key && !partState[key]) key = null;
    selected = key;
    const focusKey = key || MODES[mode].ghostBase || null;
    const only = MODES[mode].only;
    partKeys.forEach((k) => {
      if (only) partState[k].target = k === only ? 1 : 0;
      else partState[k].target = !focusKey || k === focusKey ? 1 : 0.13;
    });
    chipsEl && chipsEl.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.part === key)));
    if (!quiet) {
      if (key) setInfo(PARTS[key].name, PARTS[key].desc); else setInfo(MODES[mode].title, MODES[mode].desc);
    }
    if (fly) flyTo(key ? focusView(key) : presetView(mode), 1100);
    shadowDirty = true;
    dirty = true;
  }

  function setHover(key) {
    if (hovered === key) return;
    hovered = key;
    partKeys.forEach((k) => { partState[k].hoverTarget = k === key ? 1 : 0; });
    canvas.style.cursor = key ? 'pointer' : '';
    dirty = true;
  }

  function stepFades(dt) {
    let busy = false;
    const kf = 1 - Math.exp(-dt * 9);
    partKeys.forEach((k) => {
      const st = partState[k];
      const dOp = st.target - st.opacity, dHv = st.hoverTarget - st.hover;
      if (Math.abs(dOp) > 0.002) { st.opacity += dOp * kf; busy = true; } else st.opacity = st.target;
      if (Math.abs(dHv) > 0.002) { st.hover += dHv * kf; busy = true; } else st.hover = st.hoverTarget;
      const faded = st.opacity < 0.97;
      st.entries.forEach((en) => {
        en.material.opacity = st.opacity;
        en.material.depthWrite = !en.decal && st.opacity > 0.97;
        en.material.emissiveIntensity = st.hover * 0.16;
        en.mesh.visible = st.opacity > 0.015;
        en.mesh.castShadow = !en.decal && st.opacity > 0.6;
        en.mesh.renderOrder = (faded ? 5 : 0) + en.order;
      });
    });
    if (busy) shadowDirty = true;
    return busy;
  }

  /* ---- Selección por color-ID en GPU ---- */
  const pickRT = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });
  const pickBuf = new Uint8Array(4);
  const pickMats = pickables.map((p) => new THREE.MeshBasicMaterial({
    color: new THREE.Color().setRGB(PARTS[p.partKey].id / 255, 0, 0, THREE.LinearSRGBColorSpace),
    side: THREE.DoubleSide, toneMapped: false, clippingPlanes: p.clip
  }));
  function pickAt(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    const x = clientX - r.left, y = clientY - r.top;
    if (x < 0 || y < 0 || x >= r.width || y >= r.height || r.width < 2) return null;
    const saved = [];
    pickables.forEach((p, i) => {
      saved.push([p.mesh.material, p.mesh.visible]);
      p.mesh.material = pickMats[i];
      p.mesh.visible = saved[i][1] && partState[p.partKey].opacity > 0.4;
    });
    const hiddenDecals = decalMeshes.map((m) => { const v = m.visible; m.visible = false; return v; });
    const prevBg = scene.background, prevEnv = scene.environment;
    stageGroup.visible = false;
    scene.background = null;
    camera.setViewOffset(r.width, r.height, Math.floor(x), Math.floor(y), 1, 1);
    renderer.setRenderTarget(pickRT);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(pickRT, 0, 0, 1, 1, pickBuf);
    renderer.setRenderTarget(null);
    camera.clearViewOffset();
    stageGroup.visible = true;
    scene.background = prevBg; scene.environment = prevEnv;
    decalMeshes.forEach((m, i) => { m.visible = hiddenDecals[i]; });
    pickables.forEach((p, i) => { p.mesh.material = saved[i][0]; p.mesh.visible = saved[i][1]; });
    return PART_BY_ID[pickBuf[0]] || null;
  }

  /* ---- Etiqueta flotante ---- */
  const tip = document.createElement('div');
  tip.className = 'viewer-tip';
  tip.setAttribute('aria-hidden', 'true');
  stage.appendChild(tip);
  function moveTip(e) {
    const r = stage.getBoundingClientRect();
    tip.style.left = clamp(e.clientX - r.left, 8, r.width - 8) + 'px';
    tip.style.top = clamp(e.clientY - r.top, 8, r.height - 8) + 'px';
  }

  /* ---- Puntero ---- */
  let down = null;
  let hoverReq = 0;
  let lastPick = 0;
  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
    tip.classList.remove('on');
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || down.id !== e.pointerId) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const quick = performance.now() - down.t < 600;
    down = null;
    if (moved < 6 && quick) {
      const key = pickAt(e.clientX, e.clientY);
      if (key && key === selected) select(null, { fly: true });
      else if (key) select(key, { fly: true });
      else if (selected) select(null, { fly: true });
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    moveTip(e);
    if (e.pointerType !== 'mouse' || e.buttons || tween) return;
    cancelAnimationFrame(hoverReq);
    hoverReq = requestAnimationFrame(() => {
      const now = performance.now();
      if (now - lastPick < 45 || tween || down) return;
      lastPick = now;
      const key = pickAt(e.clientX, e.clientY);
      setHover(key);
      if (key) { tip.textContent = PARTS[key].name; tip.classList.add('on'); } else tip.classList.remove('on');
    });
  });
  canvas.addEventListener('pointerleave', () => { setHover(null); tip.classList.remove('on'); });

  /* La rueda solo acerca el modelo cuando el visor tiene el foco (así no bloquea el scroll de la página) */
  canvas.addEventListener('wheel', (e) => {
    if (document.activeElement !== canvas) e.stopImmediatePropagation();
  }, { capture: true, passive: true });

  controls.addEventListener('start', () => { tween = null; interacting = true; clearTimeout(idleTimer); });
  controls.addEventListener('end', () => { interacting = false; clearTimeout(idleTimer); idleTimer = setTimeout(() => { dirty = true; }, 2500); });
  controls.addEventListener('change', () => { dirty = true; });
  controls.addEventListener('zoom', () => {
    if (mode !== 'exterior' || selected) return;
    const f = modeFit('exterior', controls.theta, controls.phi, camera.aspect);
    if (f > 0) zoomFactor = clamp(controls.targetRadius / f, 0.3, 2);
  });

  /* ---- Controles de la barra ---- */
  const autoBtn = $('autoRotate');
  function paintAuto() {
    if (!autoBtn) return;
    autoBtn.setAttribute('aria-pressed', String(userAuto));
    const use = autoBtn.querySelector('use');
    const label = autoBtn.querySelector('span');
    if (use) use.setAttribute('href', userAuto ? '#i-pause' : '#i-play');
    if (label) label.textContent = userAuto ? T('Pausar', 'Pause') : T('Girar', 'Rotate');
  }
  paintAuto();
  autoBtn && autoBtn.addEventListener('click', () => { userAuto = !userAuto; paintAuto(); dirty = true; });
  $('resetView') && $('resetView').addEventListener('click', () => { select(null, { fly: false }); flyTo(presetView(mode), 1100); });
  const zoomBy = (f) => { const v = currentView(); flyTo({ dist: clamp(v.dist * f, 5, 44) }, 450); };
  $('zoomIn') && $('zoomIn').addEventListener('click', () => zoomBy(0.78));
  $('zoomOut') && $('zoomOut').addEventListener('click', () => zoomBy(1.28));
  document.querySelectorAll('[data-model-view]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.modelView)));

  canvas.addEventListener('keydown', (e) => {
    const v = currentView();
    const step = 0.2;
    switch (e.key) {
      case '+': case '=': zoomBy(0.8); break;
      case '-': case '_': zoomBy(1.25); break;
      case 'ArrowLeft': flyTo({ theta: v.theta - step }, 250); break;
      case 'ArrowRight': flyTo({ theta: v.theta + step }, 250); break;
      case 'ArrowUp': flyTo({ phi: v.phi - step * 0.7 }, 250); break;
      case 'ArrowDown': flyTo({ phi: v.phi + step * 0.7 }, 250); break;
      case 'Escape': select(null, { fly: true }); break;
      case 'Home': select(null, { fly: false }); flyTo(presetView(mode), 900); break;
      case '1': setMode('exterior'); break;
      case '2': setMode('interior'); break;
      case '3': setMode('tank'); break;
      default: return;
    }
    e.preventDefault();
  });

  /* ---- Tamaño y rendimiento ---- */
  function resize() {
    const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    const wasAspect = camera.aspect;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (Math.abs(wasAspect - camera.aspect) > 0.02 && !tween && !selected && !interacting && modeBox(mode)) {
      // al cambiar la proporción del visor se conserva el zoom relativo al encuadre automático
      const v = currentView();
      const before = modeFit(mode, v.theta, v.phi, wasAspect), after = modeFit(mode, v.theta, v.phi, camera.aspect);
      if (before > 0 && after > 0) applyView({ ...v, dist: v.dist * (after / before) });
    }
    dirty = true;
  }
  new ResizeObserver(resize).observe(stage);

  let running = true;
  let inView = true;
  new IntersectionObserver((entries) => { inView = entries[0].isIntersecting; dirty = true; }, { rootMargin: '120px' }).observe(stage);
  document.addEventListener('visibilitychange', () => { dirty = true; });

  let last = performance.now();
  let slow = 0, fast = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const real = Math.min(1, (now - last) / 1000);
    const dt = Math.min(0.06, real);
    last = now;
    if (!inView || document.hidden || !running) return;

    let animating = false;
    animating = stepTween(now) || animating;
    animating = stepMode(now) || animating;
    animating = stepFades(real) || animating;

    const auto = userAuto && mode === 'exterior' && !selected && !interacting && !tween && !(down) && !hovered;
    controls.autoRotate = auto;
    if (auto) {
      // durante el giro automático la distancia se ajusta a cada ángulo: de frente y de perfil entra siempre entero
      const f = modeFit('exterior', controls.theta, controls.phi, camera.aspect);
      if (f > 0) controls.setRadius(lerp(controls.radius, f * zoomFactor, 1 - Math.exp(-dt * 5)));
    }
    const changed = controls.update(dt);
    if (XMAS) {
      // cada decoración solo en su vista (ninguna durante el cambio de vista); parpadeo de luces a ~8 fotogramas por segundo
      const want = modeAnim ? '' : mode;
      for (const k in xmasViews) {
        const on = k === want;
        if (xmasViews[k].visible !== on) { xmasViews[k].visible = on; dirty = true; shadowDirty = true; }
      }
      if (want && now - xmasTw > 120) {
        xmasTw = now;
        const ts = now / 1000;
        xmasColors.forEach((c, i) => {
          const k = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(ts * (1.7 + i * 0.37) + i * 1.9));
          xmasBulbMats[i].color.setHex(c).multiplyScalar(0.35 + 0.75 * k);
          xmasGlowMats[i].opacity = 0.25 + 0.6 * k;
        });
        warmBase.forEach((c, i) => {
          const k = 0.5 + 0.5 * Math.sin(ts * (1.05 + i * 0.41) + i * 2.1);
          warmMats[i].color.setHex(c).multiplyScalar(0.75 + 0.35 * k);
          warmGlowMats[i].opacity = 0.4 + 0.5 * k;
        });
        dirty = true;
      }
      if (xmasSnow && want === 'exterior' && !reduceMotion) {
        const u = xmasSnow.material.uniforms;
        u.uTime.value = now / 1000;
        u.uScale.value = renderer.domElement.height * 0.2;
        u.uMax.value = 14 * renderer.getPixelRatio();
        dirty = true;
      }
    }
    controls.target.x = clamp(controls.target.x, -7, 7);
    controls.target.y = clamp(controls.target.y, -1, 9);
    controls.target.z = clamp(controls.target.z, -11, 11);

    if (!(changed || animating || dirty || auto)) return;
    dirty = false;
    if (shadowDirty) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
    const t0 = performance.now();
    renderer.render(scene, camera);
    const spent = performance.now() - t0 + 0; // tiempo de CPU; sirve para detectar GPU lenta junto al intervalo entre cuadros
    const interval = dt * 1000;
    if (interval > 30 && spent > 0) { slow++; fast = 0; } else if (interval < 19) { fast++; slow = Math.max(0, slow - 1); }
    if (slow > 24 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); slow = 0; resize(); }
    else if (fast > 240 && dpr < baseDpr) { dpr = Math.min(baseDpr, dpr + 0.25); fast = 0; resize(); }
  }

  /* ---- Primera vista ---- */
  resize();
  buildChips();
  setInfo(MODES.exterior.title, MODES.exterior.desc);
  syncScalars();
  applyView(presetView('exterior'));
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; fail(T('Se perdió el contexto gráfico. Recarga la página para ver el modelo 3D.', 'The graphics context was lost. Reload the page to see the 3D model.')); });
  requestAnimationFrame(frame);
  await nextFrame();
  renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera);
  stage.classList.add('is-ready');
  stateText.textContent = '';
  window.__viewerReady = true;
  window.__viewerTiming = { descargaYDraco: Math.round(T1 - T0), preparacion: Math.round(performance.now() - T1) };

  if (DEBUG) {
    window.__viewer = {
      THREE, scene, camera, controls, renderer, partState, planes, roofY, towerBox, pipeBox, silBox, shellBox,
      setMode, select, flyTo, applyView, currentView, pickAt, setHover, modeFit, fitDistance, unitBox, partBox, presetView,
      shot: (v) => { tween = null; applyView({ ...currentView(), ...v }); dirty = true; renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); }
    };
  }
}

main().catch((err) => {
  console.error('[visor 3D]', err);
  fail(T('No se pudo cargar el modelo 3D. Te mostramos una fotografía de la unidad.', 'The 3D model could not be loaded, so here is a photo of the unit.'));
});
