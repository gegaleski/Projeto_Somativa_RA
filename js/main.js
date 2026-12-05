// Vinil AR — toca-discos interativo em WebAR (Three.js + WebXR)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ALBUMS, POSTERS } from './albums.js';
import { makeWood, makeGrooves, makeCover, makeBackCover, makeLabel, makePoster, makeTextSprite, makeAlertTexture } from './textures.js';
import { Player } from './audio.js';

const $ = (id) => document.getElementById(id);
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const easeOut = (k) => 1 - Math.pow(1 - k, 3);

// ------------------------------------------------------------------ medidas (metros)
const TABLE_H = 0.75;
const TT_POS = new THREE.Vector3(0, 0, 0.14); // toca-discos sobre o tampo
const PLATTER = new THREE.Vector3(-0.045, 0.095, 0.14); // onde o disco assenta
const RACK_Z = -0.2;
// 3 capas no nível da frente e 3 no degrau de trás: [x, y, z]
const SLEEVE_POS = [-0.34, 0, 0.34].map((x) => [x, 0.02, RACK_Z + 0.02])
  .concat([-0.34, 0, 0.34].map((x) => [x, 0.34, RACK_Z - 0.11]));
const SLEEVE_TILT = -0.2;
const COVER_OPEN = -1.55;
const LIFT_UP = -0.07;
const RPM33 = (33.333 / 60) * Math.PI * 2;
const PLAY_SECONDS = 150; // tempo para a agulha cruzar o disco

// Ângulo do braço para a agulha ficar a um raio r do centro do prato
const ARM = { dx: 0.21, dz: 0.1, len: 0.225 };
function armAngle(r) {
  const d = Math.hypot(ARM.dx, ARM.dz);
  const toCenter = Math.atan2(ARM.dx, ARM.dz);
  return -(toCenter - Math.acos((d * d + ARM.len * ARM.len - r * r) / (2 * d * ARM.len)));
}
const ARM_START = armAngle(0.143);
const ARM_END = armAngle(0.062);

// ------------------------------------------------------------------ estado
const state = {
  mode: null, // 'xr' | 'cam' | 'preview'
  placed: false,
  busy: false,
  loaded: null, // índice do álbum no prato
  playing: false,
  assembling: false,
  asmIndex: 0,
  tableOn: true,
  coverOpen: false,
  spin: 0,
  armProgress: 0,
};
const player = new Player();

// ------------------------------------------------------------------ renderer e cena
const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true;

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const BG = new THREE.Color(0x14141a);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.05, 50);
camera.position.set(0.75, 1.5, 1.75);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.05, 0);
controls.enableDamping = true;
controls.minDistance = 0.45;
controls.maxDistance = 5;
controls.maxPolarAngle = Math.PI / 2 - 0.03;
controls.update();

// Tudo que é "virtual" fica em world; em RA ele é ancorado na superfície detectada.
const world = new THREE.Group();
scene.add(world);
const items = new THREE.Group(); // objetos sobre o tampo
items.position.y = TABLE_H;
world.add(items);

scene.add(new THREE.HemisphereLight(0xffffff, 0x444455, 0.5));
const sun = new THREE.DirectionalLight(0xfff4e5, 2.4);
sun.position.set(0.9, 2.8, 1.5);
sun.target.position.set(0, 0.7, 0);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: 0.2, far: 7 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.012;
world.add(sun, sun.target);

// Piso do modo 3D e "apanhador de sombras" para a RA (só a sombra aparece sobre o chão real)
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(4, 64).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0x1b1b22, roughness: 0.85, metalness: 0 }),
);
floor.receiveShadow = true;
const shadowCatcher = new THREE.Mesh(
  new THREE.PlaneGeometry(5, 5).rotateX(-Math.PI / 2),
  new THREE.ShadowMaterial({ opacity: 0.38 }),
);
shadowCatcher.position.y = 0.002;
shadowCatcher.receiveShadow = true;
world.add(floor, shadowCatcher);

// Retículo de posicionamento (RA)
const reticle = new THREE.Mesh(
  new THREE.RingGeometry(0.11, 0.14, 48).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0xffc400, transparent: true, opacity: 0.9 }),
);
reticle.matrixAutoUpdate = false;
reticle.visible = false;
scene.add(reticle);

// ------------------------------------------------------------------ animações (tweens)
const tweens = new Set();
function tween(duration, fn, easing = ease) {
  return new Promise((resolve) => tweens.add({ t: 0, duration, fn, easing, resolve }));
}
function updateTweens(dt) {
  for (const tw of tweens) {
    tw.t += dt;
    const k = Math.min(tw.t / tw.duration, 1);
    tw.fn(tw.easing(k));
    if (k >= 1) {
      tweens.delete(tw);
      tw.resolve();
    }
  }
}

// ------------------------------------------------------------------ modelos
const refs = {}; // nós nomeados do toca-discos
const sleeves = [];
const vinyls = [];
const interactables = [];
let table, arrowProto;
const backdrop = new THREE.Group(); // painel com pôsteres atrás da mesa
world.add(backdrop);

const sleeveQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(SLEEVE_TILT, 0, 0));
const sleeveUp = new THREE.Vector3(0, 1, 0).applyQuaternion(sleeveQuat);
const sleeveNormal = new THREE.Vector3(0, 0, 1).applyQuaternion(sleeveQuat);
const IDENTITY = new THREE.Quaternion();

function sleevePos(i) {
  return new THREE.Vector3(...SLEEVE_POS[i]);
}
function vinylHome(i) {
  return {
    pos: sleevePos(i).addScaledVector(sleeveUp, 0.1575).addScaledVector(sleeveNormal, -0.001),
    quat: sleeveQuat.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0))),
  };
}

function prepare(root, { wood, woodDark } = {}) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const name = o.material.name;
    o.castShadow = name !== 'acrylic';
    o.receiveShadow = name !== 'acrylic';
    if (name === 'acrylic') o.renderOrder = 5;
    if (name === 'wood' && wood) {
      o.material = o.material.clone();
      o.material.color.set(0xffffff);
      o.material.map = wood;
    }
    if (name === 'woodDark' && woodDark) {
      o.material = o.material.clone();
      o.material.color.set(0xffffff);
      o.material.map = woodDark;
    }
  });
  return root;
}

function hitProxy(w, h, d, action) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
  m.userData.action = action;
  interactables.push(m);
  return m;
}

async function loadModels() {
  const loader = new GLTFLoader();
  const names = ['table', 'turntable', 'rack', 'sleeve', 'vinyl', 'arrow', 'poster'];
  const gltfs = await Promise.all(names.map((n) => loader.loadAsync(`assets/models/${n}.glb`)));
  const model = Object.fromEntries(names.map((n, i) => [n, gltfs[i].scene]));

  const oak = makeWood('#b98a5a', '#5e3b1f', 3);
  const walnut = makeWood('#6b4127', '#24130a', 11);
  const darkWood = makeWood('#3c2617', '#120904', 23);

  // Mesa
  table = prepare(model.table, { wood: oak, woodDark: darkWood });
  world.add(table);

  // Toca-discos
  const tt = prepare(model.turntable, { wood: walnut });
  tt.position.copy(TT_POS);
  items.add(tt);
  for (const n of ['Base', 'Platter', 'Mat', 'Tonearm', 'TonearmPivot', 'TonearmLift', 'DustCover', 'StartButton', 'StartCap', 'StartLED']) {
    refs[n] = tt.getObjectByName(n);
  }
  refs.StartLED.material = refs.StartLED.material.clone();
  const startHit = hitProxy(0.09, 0.05, 0.09, { type: 'start' });
  startHit.position.y = 0.02;
  refs.StartButton.add(startHit);

  // Expositor
  const rack = prepare(model.rack, { woodDark: walnut });
  rack.position.set(0, 0, RACK_Z);
  items.add(rack);

  // Capas e discos
  const grooves = makeGrooves();
  ALBUMS.forEach((album, i) => {
    const cover = makeCover(album, i);
    const thumb = document.createElement('canvas');
    thumb.width = thumb.height = 160;
    thumb.getContext('2d').drawImage(cover.canvas, 0, 0, 160, 160);
    album.thumb = thumb.toDataURL('image/jpeg', 0.85);

    const sleeve = prepare(model.sleeve.clone());
    const front = sleeve.getObjectByName('SleeveFront');
    front.material = new THREE.MeshStandardMaterial({ map: cover.texture, roughness: 0.42 });
    sleeve.getObjectByName('SleeveBack').material = new THREE.MeshStandardMaterial({ map: makeBackCover(album, i), roughness: 0.5 });
    sleeve.position.copy(sleevePos(i));
    sleeve.quaternion.copy(sleeveQuat);
    sleeve.userData.action = { type: 'album', index: i };
    items.add(sleeve);
    sleeves.push(sleeve);
    interactables.push(sleeve);

    // Capa oficial opcional: assets/covers/<id>.jpg
    new THREE.TextureLoader().load(`assets/covers/${album.id}.jpg`, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      front.material.map = tex;
      front.material.needsUpdate = true;
      album.thumb = `assets/covers/${album.id}.jpg`;
    }, undefined, () => {});

    const vinyl = prepare(model.vinyl.clone());
    const vinylMat = new THREE.MeshStandardMaterial({
      color: 0x08080a, metalness: 0.35, roughness: 0.6,
      roughnessMap: grooves, bumpMap: grooves, bumpScale: 0.6,
    });
    const labelMat = new THREE.MeshStandardMaterial({ map: makeLabel(album), roughness: 0.6 });
    vinyl.traverse((o) => {
      if (o.isMesh) o.material = o.name.startsWith('Label') ? labelMat : vinylMat;
    });
    const home = vinylHome(i);
    vinyl.position.copy(home.pos);
    vinyl.quaternion.copy(home.quat);
    vinyl.visible = false;
    vinyl.userData.action = { type: 'vinyl', index: i };
    items.add(vinyl);
    vinyls.push(vinyl);
    interactables.push(vinyl);
  });

  // Painel ao fundo com pôsteres de outros álbuns
  backdrop.position.z = -0.62;
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 2.1, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x26262d, roughness: 0.92 }),
  );
  wall.position.set(0, 1.05, -0.02);
  wall.receiveShadow = true;
  backdrop.add(wall);
  // quatro no alto e dois ao lado do expositor: [x, y]
  const spots = [[-0.69, 1.76], [-0.23, 1.76], [0.23, 1.76], [0.69, 1.76], [-0.94, 1.15], [0.94, 1.15]];
  POSTERS.forEach((album, i) => {
    const poster = prepare(model.poster.clone());
    const art = poster.getObjectByName('PosterArt');
    art.material = new THREE.MeshStandardMaterial({ map: makePoster(album, i), roughness: 0.55 });
    poster.position.set(spots[i][0], spots[i][1], 0.008);
    backdrop.add(poster);
    // Capa oficial opcional: assets/covers/<id>.jpg
    const img = new Image();
    img.onload = () => {
      art.material.map.dispose();
      art.material.map = makePoster(album, i, img);
    };
    img.src = `assets/covers/${album.id}.jpg`;
  });

  arrowProto = model.arrow;
  buildAssemblyParts();
}

// ------------------------------------------------------------------ setas direcionais e rótulos
const arrows = new THREE.Group();
items.add(arrows);

function clearArrows() {
  for (const c of [...arrows.children]) {
    arrows.remove(c);
    c.traverse((o) => {
      if (o.isSprite) {
        o.material.map.dispose();
        o.material.dispose();
      }
    });
  }
}
function addArrow(pos, color = 0xffc400, label = null) {
  const a = arrowProto.clone();
  const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.85, roughness: 0.4 });
  a.traverse((o) => { if (o.isMesh) o.material = m; });
  a.position.copy(pos);
  a.userData.baseY = pos.y;
  a.userData.phase = arrows.children.length * 0.6;
  if (label) {
    const s = makeTextSprite(label);
    s.position.y = 0.17;
    a.add(s);
  }
  arrows.add(a);
  return a;
}
function addLabel(text, pos, opts) {
  const s = makeTextSprite(text, opts);
  s.position.copy(pos);
  arrows.add(s);
  return s;
}

// Mostra as setas adequadas ao passo atual
function refreshGuides() {
  clearArrows();
  if (state.assembling) return;
  if (state.loaded === null) {
    ALBUMS.forEach((album, i) => {
      const p = sleevePos(i).addScaledVector(sleeveUp, 0.345);
      addArrow(p, new THREE.Color(album.color).getHex());
    });
    addLabel('Escolha um disco', new THREE.Vector3(0, 0.88, RACK_Z - 0.2), { height: 0.06 });
    setHint('Toque em um disco para colocá-lo no prato');
  } else if (!state.playing) {
    addArrow(TT_POS.clone().add(new THREE.Vector3(-0.185, 0.085, 0.145)), 0x35e06f, 'START');
    setHint('Toque em START no toca-discos (ou ▶) para ouvir');
  } else {
    const a = ALBUMS[state.loaded];
    setHint(`Tocando: ${a.artist} — ${a.title}`);
  }
}

// ------------------------------------------------------------------ alertas visuais
const alertFx = new THREE.Group();
alertFx.visible = false;
items.add(alertFx);
const alertTex = { danger: makeAlertTexture('#ff3b30'), warn: makeAlertTexture('#ffb800') };
const alertIcon = new THREE.Sprite(new THREE.SpriteMaterial({ map: alertTex.danger, transparent: true, depthTest: false }));
alertIcon.scale.setScalar(0.085);
alertIcon.renderOrder = 20;
const alertRing = new THREE.Mesh(
  new THREE.TorusGeometry(0.05, 0.004, 8, 48).rotateX(Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, depthTest: false }),
);
alertRing.renderOrder = 19;
alertRing.position.y = -0.07;
alertFx.add(alertIcon, alertRing);
let alertUntil = 0;
let toastTimer = 0;

function toast(text, level = 'danger', ms = 3800) {
  const el = $('toast');
  $('toast-text').textContent = text;
  el.className = 'ui ' + (level === 'danger' ? '' : level);
  el.querySelector('.toast-icon').textContent = level === 'ok' ? '✓' : '!';
  el.hidden = true;
  void el.offsetWidth; // reinicia a animação
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), ms);
}

// Alerta 3D ancorado no objeto + faixa na tela + vibração
function showAlert(pos, text, level = 'danger') {
  const color = level === 'danger' ? 0xff3b30 : 0xffb800;
  alertIcon.material.map = alertTex[level];
  alertRing.material.color.set(color);
  alertFx.position.copy(pos);
  alertFx.visible = true;
  alertUntil = clock.elapsedTime + 4;
  toast(text, level);
  if (level === 'danger') navigator.vibrate?.([90, 60, 90]);
}

function stylusPos() {
  const a = refs.TonearmPivot.rotation.y;
  return TT_POS.clone().add(new THREE.Vector3(0.165 + Math.sin(a) * ARM.len, 0.19, -0.1 + Math.cos(a) * ARM.len));
}
const platterAlertPos = () => PLATTER.clone().add(new THREE.Vector3(0, 0.14, 0));

// ------------------------------------------------------------------ interface
function setHint(text) {
  $('hint').textContent = text;
}
function updateCard() {
  const card = $('card');
  if (state.loaded === null || state.assembling) {
    card.hidden = true;
    return;
  }
  const a = ALBUMS[state.loaded];
  $('card-cover').src = a.thumb;
  $('card-title').textContent = a.title;
  $('card-artist').textContent = `${a.artist} · ${a.year}`;
  $('card-tracks').textContent = a.tracks.join(' · ');
  $('card-play').textContent = state.playing ? '■' : '▶';
  card.hidden = false;
}
function setLED(on) {
  refs.StartLED.material.emissive.set(on ? 0x2aff6a : 0xff2a2a);
}

// ------------------------------------------------------------------ ações do toca-discos
function setCover(open) {
  if (state.coverOpen === open) return Promise.resolve();
  state.coverOpen = open;
  const from = refs.DustCover.rotation.x;
  const to = open ? COVER_OPEN : 0;
  return tween(1.1, (k) => (refs.DustCover.rotation.x = lerp(from, to, k)));
}

// Animação de montagem do disco: sai da capa, vira e encaixa no eixo do prato
async function loadVinyl(i) {
  state.busy = true;
  clearArrows();
  setHint('Retirando o disco da capa…');
  await setCover(true);
  const v = vinyls[i];
  const home = vinylHome(i);
  const out = home.pos.clone().addScaledVector(sleeveUp, 0.34);
  const above = PLATTER.clone().add(new THREE.Vector3(0, 0.37, 0));
  v.position.copy(home.pos);
  v.quaternion.copy(home.quat);
  v.visible = true;
  // seta mostrando o destino
  addArrow(PLATTER.clone().add(new THREE.Vector3(0, 0.06, 0)), 0xffc400, 'Prato');
  await tween(0.9, (k) => v.position.lerpVectors(home.pos, out, k));
  await tween(1.3, (k) => {
    v.position.lerpVectors(out, above, k);
    v.position.y += Math.sin(k * Math.PI) * 0.1;
    v.quaternion.slerpQuaternions(home.quat, IDENTITY, k);
  });
  clearArrows();
  await tween(0.9, (k) => v.position.lerpVectors(above, PLATTER, k));
  v.rotation.set(0, refs.Platter.rotation.y, 0);
  state.loaded = i;
  state.busy = false;
  updateCard();
  refreshGuides();
}

async function returnVinyl() {
  if (state.loaded === null) return;
  state.busy = true;
  clearArrows();
  const i = state.loaded;
  const v = vinyls[i];
  const home = vinylHome(i);
  const out = home.pos.clone().addScaledVector(sleeveUp, 0.34);
  const above = PLATTER.clone().add(new THREE.Vector3(0, 0.37, 0));
  const q0 = v.quaternion.clone();
  setHint('Guardando o disco…');
  await tween(0.7, (k) => v.position.lerpVectors(PLATTER, above, k));
  await tween(1.2, (k) => {
    v.position.lerpVectors(above, out, k);
    v.position.y += Math.sin(k * Math.PI) * 0.1;
    v.quaternion.slerpQuaternions(q0, home.quat, k);
  });
  await tween(0.8, (k) => v.position.lerpVectors(out, home.pos, k));
  v.visible = false;
  state.loaded = null;
  state.busy = false;
  updateCard();
  refreshGuides();
}

function pressStart() {
  const cap = refs.StartCap;
  const y = cap.position.y;
  tween(0.25, (k) => (cap.position.y = y - Math.sin(k * Math.PI) * 0.003));
}

async function play() {
  if (state.busy || state.playing || state.loaded === null) return;
  state.busy = true;
  clearArrows();
  pressStart();
  setLED(true);
  player.unlock();
  setHint('Posicionando a agulha…');
  tween(1.8, (k) => (state.spin = k * RPM33), easeOut);
  await tween(1.4, (k) => (refs.TonearmPivot.rotation.y = lerp(0, ARM_START, k)));
  await tween(0.8, (k) => (refs.TonearmLift.rotation.x = lerp(LIFT_UP, 0, k)));
  if (!state.mode) return void (state.busy = false);
  player.play(ALBUMS[state.loaded]);
  state.armProgress = 0;
  state.playing = true;
  state.busy = false;
  updateCard();
  refreshGuides();
  showAlert(stylusPos(), 'Agulha em contato com o disco — não toque no braço', 'warn');
}

async function stop() {
  if (state.busy || !state.playing) return;
  state.busy = true;
  state.playing = false;
  pressStart();
  player.stop();
  setHint('Parando…');
  const lift0 = refs.TonearmLift.rotation.x;
  await tween(0.5, (k) => (refs.TonearmLift.rotation.x = lerp(lift0, LIFT_UP, k)));
  const a0 = refs.TonearmPivot.rotation.y;
  const s0 = state.spin;
  tween(1.8, (k) => (state.spin = s0 * (1 - k)), easeOut);
  await tween(1.3, (k) => (refs.TonearmPivot.rotation.y = lerp(a0, 0, k)));
  setLED(false);
  state.busy = false;
  updateCard();
  refreshGuides();
}

async function onAction(action) {
  if (state.busy || state.assembling) return;
  if (action.type === 'album') {
    if (action.index === state.loaded) return;
    if (state.playing) {
      showAlert(platterAlertPos(), 'Pare o disco antes de trocar!', 'danger');
      return;
    }
    if (state.loaded !== null) await returnVinyl();
    await loadVinyl(action.index);
  } else if (action.type === 'start') {
    if (state.loaded === null) {
      pressStart();
      showAlert(platterAlertPos(), 'Nenhum disco no prato — escolha um disco primeiro', 'danger');
    } else if (state.playing) await stop();
    else await play();
  } else if (action.type === 'vinyl' && action.index === state.loaded) {
    if (state.playing) showAlert(platterAlertPos(), 'Disco girando — pare antes de retirar!', 'danger');
    else await returnVinyl();
  }
}

// ------------------------------------------------------------------ animação de montagem
let parts = [];
function buildAssemblyParts() {
  const def = [
    ['Base', 'Base (plinto)', 'Estrutura de madeira com pés de borracha: sustenta tudo e isola vibrações.', [0, 0.08, 0], [0, 0.1, 0]],
    ['Platter', 'Prato', 'O prato de alumínio encaixa no eixo do motor e gira a 33⅓ rotações por minuto.', [0, 0.22, 0], [-0.045, 0.13, 0]],
    ['Mat', 'Tapete de borracha', 'Fica sobre o prato: protege o vinil e impede que ele deslize.', [0, 0.32, 0], [-0.045, 0.13, 0]],
    ['Tonearm', 'Braço e cápsula', 'O braço leva a agulha até os sulcos do disco. O contrapeso regula a pressão.', [0.12, 0.26, 0], [0.165, 0.17, -0.02]],
    ['DustCover', 'Tampa acrílica', 'Protege o prato e a agulha contra poeira quando o aparelho não está em uso.', [0, 0.46, 0], [0, 0.13, 0]],
  ];
  parts = def.map(([node, title, desc, off, anchor]) => ({
    node: refs[node], title, desc,
    home: refs[node].position.clone(),
    off: new THREE.Vector3(...off),
    anchor: new THREE.Vector3(...anchor),
  }));
}

function showPart(i) {
  clearArrows();
  const p = parts[i];
  $('asm-step').textContent = `Passo ${i + 1} de ${parts.length}`;
  $('asm-title').textContent = p.title;
  $('asm-desc').textContent = p.desc;
  $('asm-next').textContent = 'Encaixar peça';
  $('asm-progress').style.width = `${(i / parts.length) * 100}%`;
  const tip = TT_POS.clone().add(p.anchor).add(p.off);
  addArrow(tip, 0xffc400, p.title);
}

async function enterAssembly() {
  if (state.busy) return;
  if (state.playing) await stop();
  if (state.loaded !== null) await returnVinyl();
  state.busy = true;
  state.assembling = true;
  state.asmIndex = 0;
  $('t-asm').classList.add('on');
  updateCard();
  clearArrows();
  setHint('Montagem do toca-discos — siga as setas');
  await setCover(false);
  await tween(1.2, (k) => parts.forEach((p) => p.node.position.copy(p.home).addScaledVector(p.off, k)));
  $('asm').hidden = false;
  showPart(0);
  state.busy = false;
}

async function assemblyNext() {
  if (state.busy || !state.assembling) return;
  if (state.asmIndex >= parts.length) return exitAssembly();
  state.busy = true;
  const p = parts[state.asmIndex];
  const from = p.node.position.clone();
  const arrow = arrows.children[0];
  const arrowFrom = arrow ? arrow.userData.baseY : 0;
  await tween(1.1, (k) => {
    p.node.position.lerpVectors(from, p.home, k);
    if (arrow) arrow.userData.baseY = arrowFrom - p.off.y * k;
    if (arrow) arrow.position.x = lerp(TT_POS.x + p.anchor.x + p.off.x, TT_POS.x + p.anchor.x, k);
  });
  state.asmIndex++;
  if (state.asmIndex < parts.length) showPart(state.asmIndex);
  else {
    clearArrows();
    $('asm-step').textContent = 'Concluído';
    $('asm-title').textContent = 'Toca-discos montado!';
    $('asm-desc').textContent = 'Todas as peças estão no lugar. Agora é só escolher um disco.';
    $('asm-next').textContent = 'Concluir';
    $('asm-progress').style.width = '100%';
    toast('Montagem concluída', 'ok', 2500);
  }
  state.busy = false;
}

async function exitAssembly() {
  if (state.busy || !state.assembling) return;
  state.busy = true;
  $('asm').hidden = true;
  clearArrows();
  const from = parts.map((p) => p.node.position.clone());
  await tween(0.8, (k) => parts.forEach((p, i) => p.node.position.lerpVectors(from[i], p.home, k)));
  state.assembling = false;
  state.busy = false;
  $('t-asm').classList.remove('on');
  refreshGuides();
}

// ------------------------------------------------------------------ toque / raycast
const raycaster = new THREE.Raycaster();
function pick() {
  for (const hit of raycaster.intersectObjects(interactables, true)) {
    let o = hit.object;
    let visible = true;
    let action = null;
    while (o) {
      if (!o.visible) visible = false;
      if (!action && o.userData.action) action = o.userData.action;
      o = o.parent;
    }
    if (visible && action) return onAction(action);
  }
}

let down = null;
renderer.domElement.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY }));
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!down || !state.mode || state.mode === 'xr') return;
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) {
    const ndc = new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    pick();
  }
  down = null;
});

// ------------------------------------------------------------------ modos
function setTable(on) {
  state.tableOn = on;
  table.visible = on;
  items.position.y = on ? TABLE_H : 0;
  backdrop.position.y = on ? 0 : -TABLE_H; // mantém os pôsteres alinhados ao tampo
  $('t-table').classList.toggle('on', on);
  if (state.mode !== 'xr') controls.target.y = on ? 1.05 : 0.3;
  if (state.mode === 'xr' && !state.placed) placeHint();
}
function placeHint() {
  setHint(state.tableOn ? 'Aponte para o chão e toque para posicionar a mesa' : 'Aponte para uma mesa real e toque para posicionar');
}

function enterCommon(mode) {
  state.mode = mode;
  player.unlock();
  $('landing').hidden = true;
  $('hud').hidden = false;
  $('t-place').hidden = mode !== 'xr';
  const preview = mode === 'preview';
  scene.background = preview ? BG : null;
  floor.visible = preview;
  shadowCatcher.visible = !preview;
  controls.enabled = mode !== 'xr';
  if (mode !== 'xr') {
    // em tela vertical a câmera recua para a mesa caber inteira
    const far = camera.aspect < 1 ? 2.3 : 1.45;
    camera.position.set(0.75 * far, 0.88 + 0.62 * far, 1.75 * far);
  }
  document.body.classList.toggle('cam', mode === 'cam');
  document.body.classList.toggle('xr', mode === 'xr');
  refreshGuides();
  updateCard();
}

function startPreview() {
  world.visible = true;
  enterCommon('preview');
}

let stream = null;
async function startCamera() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
  } catch {
    $('support').textContent = 'Não foi possível acessar a câmera. Verifique a permissão do navegador ou use "Visualizar em 3D".';
    return;
  }
  $('camera').srcObject = stream;
  world.visible = true;
  enterCommon('cam');
  toast('Arraste para girar · pinça para zoom', 'ok', 3000);
}

let hitTestSource = null;
async function startAR() {
  let session;
  try {
    session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test'],
      optionalFeatures: ['dom-overlay'],
      domOverlay: { root: $('overlay') },
    });
  } catch (err) {
    $('support').textContent = 'Não foi possível iniciar a RA: ' + err.message;
    return;
  }
  renderer.xr.setReferenceSpaceType('local');
  await renderer.xr.setSession(session);
  const viewer = await session.requestReferenceSpace('viewer');
  hitTestSource = await session.requestHitTestSource({ space: viewer });
  session.addEventListener('select', onXRSelect);
  session.addEventListener('end', () => {
    hitTestSource = null;
    reticle.visible = false;
    leave();
  });
  state.placed = false;
  world.visible = false;
  enterCommon('xr');
  clearArrows();
  placeHint();
}

function onXRSelect(e) {
  const ref = renderer.xr.getReferenceSpace();
  if (!state.placed) {
    if (!reticle.visible) return;
    world.position.setFromMatrixPosition(reticle.matrix);
    // vira a cena de frente para quem está segurando o celular
    const view = e.frame.getViewerPose(ref);
    if (view) {
      const p = view.transform.position;
      world.rotation.y = Math.atan2(p.x - world.position.x, p.z - world.position.z);
    }
    world.visible = true;
    reticle.visible = false;
    state.placed = true;
    refreshGuides();
    return;
  }
  const pose = e.frame.getPose(e.inputSource.targetRaySpace, ref);
  if (!pose) return;
  const m = new THREE.Matrix4().fromArray(pose.transform.matrix);
  raycaster.ray.origin.setFromMatrixPosition(m);
  raycaster.ray.direction.set(0, 0, -1).transformDirection(m);
  pick();
}

function reposition() {
  if (state.mode !== 'xr') return;
  state.placed = false;
  world.visible = false;
  placeHint();
}

// Volta para a tela inicial
async function leave() {
  if (!state.mode) return;
  const session = renderer.xr.getSession();
  if (session) return session.end(); // o evento 'end' chama leave() de novo
  tweens.forEach((tw) => { tw.fn(1); tw.resolve(); });
  tweens.clear();
  state.busy = false;
  if (state.playing) {
    state.playing = false;
    player.stop(true);
    state.spin = 0;
    refs.TonearmPivot.rotation.y = 0;
    refs.TonearmLift.rotation.x = LIFT_UP;
    setLED(false);
  }
  if (state.assembling) {
    parts.forEach((p) => p.node.position.copy(p.home));
    state.assembling = false;
    $('asm').hidden = true;
    $('t-asm').classList.remove('on');
  }
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  $('camera').srcObject = null;
  document.body.classList.remove('cam', 'xr');
  state.mode = null;
  world.position.set(0, 0, 0);
  world.rotation.set(0, 0, 0);
  world.scale.setScalar(1);
  world.visible = true;
  scene.background = BG;
  floor.visible = true;
  $('hud').hidden = true;
  $('landing').hidden = false;
  onResize();
}

// ------------------------------------------------------------------ botões
$('btn-3d').onclick = startPreview;
$('btn-cam').onclick = startCamera;
$('btn-ar').onclick = startAR;
$('t-exit').onclick = leave;
$('t-place').onclick = reposition;
$('t-table').onclick = () => setTable(!state.tableOn);
$('t-posters').onclick = () => {
  backdrop.visible = !backdrop.visible;
  $('t-posters').classList.toggle('on', backdrop.visible);
};
$('t-asm').onclick = () => (state.assembling ? exitAssembly() : enterAssembly());
$('asm-next').onclick = assemblyNext;
$('t-rotl').onclick = () => (world.rotation.y += Math.PI / 12);
$('t-rotr').onclick = () => (world.rotation.y -= Math.PI / 12);
$('t-plus').onclick = () => world.scale.setScalar(Math.min(world.scale.x * 1.2, 1.5));
$('t-minus').onclick = () => world.scale.setScalar(Math.max(world.scale.x / 1.2, 0.15));
$('card-play').onclick = () => onAction({ type: 'start' });
// Toques na interface não devem virar "select" da sessão de RA
document.querySelectorAll('.ui').forEach((el) => el.addEventListener('beforexrselect', (e) => e.preventDefault()));

function onResize() {
  if (renderer.xr.isPresenting) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onResize);

// ------------------------------------------------------------------ laço de renderização
const clock = new THREE.Clock();
function tick(dt) {
  const t = clock.elapsedTime;
  updateTweens(dt);
  if (refs.Platter) {
    // prato, tapete e disco giram juntos (sentido horário)
    if (state.spin > 0) {
      refs.Platter.rotation.y -= state.spin * dt;
      refs.Mat.rotation.y = refs.Platter.rotation.y;
      if (state.loaded !== null && !state.busy) vinyls[state.loaded].rotation.y = refs.Platter.rotation.y;
      else if (state.loaded !== null) vinyls[state.loaded].rotation.y -= state.spin * dt;
    }
    // a agulha avança lentamente em direção ao centro
    if (state.playing && !state.busy) {
      state.armProgress += dt / PLAY_SECONDS;
      refs.TonearmPivot.rotation.y = lerp(ARM_START, ARM_END, state.armProgress) + Math.sin(t * 3.5) * 0.0015;
      refs.TonearmLift.rotation.x = Math.sin(t * 3.5) * 0.002;
      if (state.armProgress >= 1) {
        stop();
        toast('Fim do lado A', 'ok', 2500);
      }
    }
  }

  for (const a of arrows.children) {
    if (a.userData.baseY === undefined) continue;
    a.position.y = a.userData.baseY + 0.012 + Math.sin(t * 4 + a.userData.phase) * 0.012;
    a.rotation.y = t * 1.5;
  }

  if (alertFx.visible) {
    const f = (t * 1.2) % 1;
    alertRing.scale.setScalar(1 + f * 1.8);
    alertRing.material.opacity = 1 - f;
    alertIcon.position.y = Math.sin(t * 6) * 0.006;
    if (t > alertUntil) alertFx.visible = false;
  }

}

renderer.setAnimationLoop((_, frame) => {
  // detecção de superfície
  if (frame && hitTestSource && !state.placed) {
    const hits = frame.getHitTestResults(hitTestSource);
    const pose = hits.length ? hits[0].getPose(renderer.xr.getReferenceSpace()) : null;
    reticle.visible = !!pose;
    if (pose) reticle.matrix.fromArray(pose.transform.matrix);
  }

  tick(Math.min(clock.getDelta(), 0.1));
  if (controls.enabled) controls.update();
  renderer.render(scene, camera);
});

// ------------------------------------------------------------------ inicialização
async function init() {
  scene.background = BG;
  shadowCatcher.visible = false;
  try {
    await loadModels();
  } catch (err) {
    console.error(err);
    $('support').textContent = 'Erro ao carregar os modelos 3D. Abra o projeto por um servidor web (http/https), não como arquivo.';
    return;
  }
  setLED(false);

  const arOK = !!navigator.xr && (await navigator.xr.isSessionSupported('immersive-ar').catch(() => false));
  $('btn-ar').disabled = !arOK;
  const camOK = !!navigator.mediaDevices?.getUserMedia;
  $('btn-cam').disabled = !camOK;
  $('support').textContent = arOK
    ? 'RA disponível neste aparelho. Toque em "Iniciar RA" e aponte a câmera para o chão.'
    : 'RA com rastreamento de superfície requer Chrome no Android (ARCore) e HTTPS. Neste aparelho, use o Modo câmera ou a visualização 3D.';

  // Atalhos de demonstração: ?mode=preview&album=0&asm=1
  const q = new URLSearchParams(location.search);
  if (q.get('mode') === 'preview') {
    startPreview();
    if (q.has('asm')) enterAssembly().then(async () => { for (let n = +q.get('asm'); n > 0; n--) await assemblyNext(); });
    else if (q.has('album')) onAction({ type: 'album', index: +q.get('album') || 0 }).then(() => q.has('play') && play());
    // ff=<segundos>: avança a simulação (útil para capturas de tela)
    for (let n = (+q.get('ff') || 0) * 20; n > 0; n--) {
      tick(0.05);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
}
init();
