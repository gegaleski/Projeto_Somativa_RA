// Gera os modelos 3D otimizados (.glb) usados pela aplicação.
// Uso: npm run build:models
// Unidades em metros. Texturas (madeira, sulcos, capas) são aplicadas em tempo de execução,
// o que mantém cada .glb com poucos KB.
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// GLTFExporter usa FileReader, que não existe no Node.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buf) => { this.result = buf; this.onloadend?.(); });
  }
};

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'models');
fs.mkdirSync(OUT, { recursive: true });

// ---------- materiais ----------
const mat = (name, color, metalness, roughness, extra = {}) => {
  const m = new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
  m.name = name;
  return m;
};
const M = {
  wood: mat('wood', 0x8a5a3a, 0, 0.55),
  woodDark: mat('woodDark', 0x4a2e1c, 0, 0.5),
  rubber: mat('rubber', 0x0c0c0d, 0, 0.92),
  plate: mat('plate', 0x1b1c1f, 0.85, 0.38),
  aluminum: mat('aluminum', 0xc9ccd1, 1, 0.28),
  chrome: mat('chrome', 0xf2f2f2, 1, 0.08),
  blackMetal: mat('blackMetal', 0x18181a, 0.9, 0.35),
  accent: mat('accent', 0xb3122b, 0.2, 0.4),
  led: mat('led', 0x220000, 0, 0.4, { emissive: 0xff2a2a, emissiveIntensity: 1.5 }),
  acrylic: mat('acrylic', 0x9aa3ad, 0, 0.05, { transparent: true, opacity: 0.2, depthWrite: false }),
  vinyl: mat('vinyl', 0x070708, 0.1, 0.32),
  label: mat('label', 0xdddddd, 0, 0.6),
  cardboard: mat('cardboard', 0xf1ece2, 0, 0.8),
  cover: mat('cover', 0xffffff, 0, 0.45),
  arrow: mat('arrow', 0xffc400, 0, 0.4, { emissive: 0xffa000, emissiveIntensity: 0.9 }),
};

// ---------- helpers ----------
function mesh(name, geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.name = name;
  m.position.set(x, y, z);
  return m;
}
function group(name, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, y, z);
  return g;
}
const cyl = (r1, r2, h, seg = 48) => new THREE.CylinderGeometry(r1, r2, h, seg);
const cylZ = (r, len, seg = 24) => cyl(r, r, len, seg).rotateX(Math.PI / 2); // eixo ao longo de Z
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

async function save(name, root) {
  const scene = new THREE.Scene();
  scene.add(root);
  const buf = await new GLTFExporter().parseAsync(scene, { binary: true });
  const file = path.join(OUT, name + '.glb');
  fs.writeFileSync(file, Buffer.from(buf));
  console.log(`${name}.glb  ${(buf.byteLength / 1024).toFixed(1)} KB`);
}

// =====================================================================
// TOCA-DISCOS  (origem: centro da base, frente = +Z)
// =====================================================================
function buildTurntable() {
  const W = 0.45, D = 0.36, TOP = 0.069, PX = -0.045;
  const root = group('Turntable');

  // --- Base ---
  const base = group('Base');
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    base.add(mesh('Foot', cyl(0.022, 0.025, 0.015, 24), M.rubber, sx * 0.19, 0.0075, sz * 0.145));
  }
  base.add(mesh('Plinth', new RoundedBoxGeometry(W, 0.05, D, 4, 0.008), M.wood, 0, 0.04, 0));
  base.add(mesh('TopPlate', new RoundedBoxGeometry(W - 0.012, 0.004, D - 0.012, 3, 0.002), M.plate, 0, 0.067, 0));
  base.add(mesh('MotorHub', cyl(0.03, 0.03, 0.004, 32), M.blackMetal, PX, TOP + 0.002, 0));

  const start = group('StartButton', -0.185, TOP, 0.145);
  start.add(mesh('StartCap', cyl(0.015, 0.016, 0.008, 32), M.aluminum, 0, 0.004, 0));
  start.add(mesh('StartLED', new THREE.TorusGeometry(0.019, 0.0016, 8, 40).rotateX(Math.PI / 2), M.led, 0, 0.001, 0));
  base.add(start);
  base.add(mesh('Speed33', cyl(0.008, 0.008, 0.005, 20), M.aluminum, -0.142, TOP + 0.0025, 0.16));
  base.add(mesh('Speed45', cyl(0.008, 0.008, 0.005, 20), M.aluminum, -0.118, TOP + 0.0025, 0.16));
  // alavanca de cue
  base.add(mesh('CueBase', box(0.022, 0.006, 0.03), M.blackMetal, 0.198, TOP + 0.003, 0.085));
  base.add(mesh('CueLever', cylZ(0.003, 0.03, 12), M.chrome, 0.198, TOP + 0.012, 0.1));
  root.add(base);

  // --- Prato ---
  const platter = group('Platter', PX, TOP + 0.004, 0);
  platter.add(mesh('PlatterBody', cyl(0.152, 0.152, 0.016, 96), M.aluminum, 0, 0.008, 0));
  platter.add(mesh('PlatterBevel', cyl(0.149, 0.152, 0.003, 96), M.aluminum, 0, 0.0175, 0));
  // pontos estroboscópicos na borda
  const dots = [];
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    dots.push(box(0.0015, 0.004, 0.003).rotateY(-a).translate(Math.cos(a) * 0.1522, 0.008, Math.sin(a) * 0.1522));
  }
  platter.add(mesh('StrobeDots', mergeGeometries(dots), M.blackMetal));
  platter.add(mesh('Spindle', cyl(0.0034, 0.0034, 0.014, 16), M.chrome, 0, 0.026, 0));
  platter.add(mesh('SpindleTip', new THREE.SphereGeometry(0.0034, 16, 8), M.chrome, 0, 0.033, 0));
  root.add(platter);

  // --- Tapete ---
  const matG = group('Mat', PX, 0.092, 0);
  matG.add(mesh('MatDisc', cyl(0.147, 0.147, 0.003, 96), M.rubber, 0, 0.0015, 0));
  root.add(matG);

  // --- Braço ---
  const arm = group('Tonearm', 0.165, TOP, -0.1);
  arm.add(mesh('ArmBase', cyl(0.03, 0.032, 0.012, 40), M.blackMetal, 0, 0.006, 0));
  arm.add(mesh('ArmPillar', cyl(0.011, 0.013, 0.036, 24), M.aluminum, 0, 0.03, 0));
  arm.add(mesh('RestPost', cyl(0.004, 0.005, 0.058, 12), M.aluminum, 0.0, 0.029, 0.13));
  arm.add(mesh('RestCradle', box(0.018, 0.004, 0.01), M.blackMetal, 0, 0.059, 0.13));
  const pivot = group('TonearmPivot', 0, 0.056, 0);
  pivot.add(mesh('Gimbal', cyl(0.016, 0.016, 0.022, 32), M.chrome, 0, 0, 0));
  const lift = group('TonearmLift');
  lift.add(mesh('ArmTube', cylZ(0.004, 0.2, 16), M.aluminum, 0, 0, 0.1));
  lift.add(mesh('ArmRear', cylZ(0.005, 0.07, 16), M.aluminum, 0, 0, -0.035));
  lift.add(mesh('Counterweight', cylZ(0.017, 0.03, 32), M.blackMetal, 0, 0, -0.06));
  lift.add(mesh('Headshell', box(0.018, 0.003, 0.045), M.blackMetal, 0, -0.004, 0.215));
  lift.add(mesh('FingerLift', box(0.02, 0.002, 0.004), M.blackMetal, 0.018, -0.003, 0.225));
  lift.add(mesh('Cartridge', box(0.014, 0.014, 0.02), M.accent, 0, -0.0125, 0.22));
  lift.add(mesh('Stylus', new THREE.ConeGeometry(0.0015, 0.008, 8).rotateX(Math.PI), M.chrome, 0, -0.024, 0.225));
  lift.rotation.x = -0.07; // em repouso o braço fica levantado no apoio
  pivot.add(lift);
  arm.add(pivot);
  root.add(arm);

  // --- Tampa acrílica (pivô na dobradiça traseira) ---
  const cw = 0.44, cd = 0.345, ch = 0.09, t = 0.003;
  const cover = group('DustCover', 0, TOP, -D / 2 + 0.006);
  cover.add(mesh('CoverTop', box(cw, t, cd), M.acrylic, 0, ch, cd / 2));
  cover.add(mesh('CoverFront', box(cw, ch, t), M.acrylic, 0, ch / 2, cd));
  cover.add(mesh('CoverBack', box(cw, ch, t), M.acrylic, 0, ch / 2, 0));
  cover.add(mesh('CoverLeft', box(t, ch, cd), M.acrylic, -cw / 2, ch / 2, cd / 2));
  cover.add(mesh('CoverRight', box(t, ch, cd), M.acrylic, cw / 2, ch / 2, cd / 2));
  cover.add(mesh('HingeL', box(0.03, 0.012, 0.01), M.blackMetal, -0.15, 0.006, -0.004));
  cover.add(mesh('HingeR', box(0.03, 0.012, 0.01), M.blackMetal, 0.15, 0.006, -0.004));
  root.add(cover);

  return root;
}

// =====================================================================
// MESA  (origem: chão, centro; tampo a 0,75 m)
// =====================================================================
function buildTable() {
  const root = group('Table');
  root.add(mesh('TableTop', new RoundedBoxGeometry(1.5, 0.04, 0.8, 3, 0.006), M.wood, 0, 0.73, 0));
  root.add(mesh('ApronF', box(1.3, 0.07, 0.02), M.woodDark, 0, 0.675, 0.33));
  root.add(mesh('ApronB', box(1.3, 0.07, 0.02), M.woodDark, 0, 0.675, -0.33));
  root.add(mesh('ApronL', box(0.02, 0.07, 0.64), M.woodDark, -0.66, 0.675, 0));
  root.add(mesh('ApronR', box(0.02, 0.07, 0.64), M.woodDark, 0.66, 0.675, 0));
  const legGeo = new THREE.CylinderGeometry(0.034, 0.02, 0.715, 4).rotateY(Math.PI / 4);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const leg = mesh('Leg', legGeo, M.woodDark, sx * 0.67, 0.355, sz * 0.33);
    leg.rotation.z = -sx * 0.07;
    leg.rotation.x = sz * 0.07;
    root.add(leg);
  }
  return root;
}

// =====================================================================
// EXPOSITOR DE DISCOS  (origem: base, centro)
// =====================================================================
function buildRack() {
  // Dois níveis com 3 capas cada; o de trás fica sobre um degrau para não ser encoberto.
  const W = 1.04, STEP_H = 0.32, STEP_Z = -0.13;
  const root = group('Rack');
  const tier = (name, y, z) => {
    const g = group(name, 0, y, z);
    g.add(mesh('RackBase', new RoundedBoxGeometry(W, 0.02, 0.09, 2, 0.003), M.woodDark, 0, 0.01, 0));
    g.add(mesh('RackLip', box(W, 0.012, 0.012), M.woodDark, 0, 0.026, 0.037));
    g.add(mesh('RackBar', box(W, 0.02, 0.016), M.woodDark, 0, 0.2, -0.036));
    for (const x of [-0.51, -0.17, 0.17, 0.51]) {
      g.add(mesh('RackPost', box(0.016, 0.19, 0.016), M.woodDark, x, 0.105, -0.036));
    }
    return g;
  };
  root.add(tier('TierFront', 0, 0));
  root.add(tier('TierBack', STEP_H, STEP_Z));
  root.add(mesh('RackStep', new RoundedBoxGeometry(W, STEP_H, 0.09, 2, 0.003), M.woodDark, 0, STEP_H / 2, STEP_Z));
  return root;
}

// =====================================================================
// CAPA  (origem: base, centro; frente = +Z)
// =====================================================================
function buildSleeve() {
  const S = 0.315;
  const root = group('Sleeve');
  root.add(mesh('SleeveBody', box(S, S, 0.005), M.cardboard, 0, S / 2, 0));
  root.add(mesh('SleeveFront', new THREE.PlaneGeometry(S - 0.001, S - 0.001), M.cover, 0, S / 2, 0.0027));
  const back = mesh('SleeveBack', new THREE.PlaneGeometry(S - 0.001, S - 0.001), M.cover, 0, S / 2, -0.0027);
  back.rotation.y = Math.PI;
  root.add(back);
  return root;
}

// =====================================================================
// DISCO DE VINIL 12"  (origem: centro, face inferior)
// =====================================================================
function buildVinyl() {
  const R = 0.1505, HOLE = 0.0036, T = 0.002, LAB = 0.05;
  const root = group('Vinyl');
  const ring = (r0, r1, up) => new THREE.RingGeometry(r0, r1, 96, 1).rotateX(up ? -Math.PI / 2 : Math.PI / 2);
  root.add(mesh('VinylTop', ring(LAB, R, true), M.vinyl, 0, T, 0));
  root.add(mesh('VinylBottom', ring(LAB, R, false), M.vinyl, 0, 0, 0));
  root.add(mesh('VinylEdge', new THREE.CylinderGeometry(R, R, T, 96, 1, true), M.vinyl, 0, T / 2, 0));
  root.add(mesh('LabelTop', ring(HOLE, LAB, true), M.label, 0, T, 0));
  root.add(mesh('LabelBottom', ring(HOLE, LAB, false), M.label, 0, 0, 0));
  return root;
}

// =====================================================================
// SETA DIRECIONAL  (aponta para -Y; origem na ponta)
// =====================================================================
function buildArrow() {
  const root = group('Arrow');
  root.add(mesh('ArrowHead', new THREE.ConeGeometry(0.028, 0.055, 24).rotateX(Math.PI), M.arrow, 0, 0.0275, 0));
  root.add(mesh('ArrowShaft', cyl(0.011, 0.011, 0.07, 16), M.arrow, 0, 0.09, 0));
  return root;
}

// =====================================================================
// PÔSTER EMOLDURADO  (origem: centro; frente = +Z)
// =====================================================================
function buildPoster() {
  const root = group('Poster');
  root.add(mesh('PosterFrame', box(0.42, 0.54, 0.014), M.blackMetal, 0, 0, 0));
  root.add(mesh('PosterArt', new THREE.PlaneGeometry(0.38, 0.5), M.cover, 0, 0, 0.0075));
  return root;
}

await save('poster', buildPoster());
await save('turntable', buildTurntable());
await save('table', buildTable());
await save('rack', buildRack());
await save('sleeve', buildSleeve());
await save('vinyl', buildVinyl());
await save('arrow', buildArrow());
