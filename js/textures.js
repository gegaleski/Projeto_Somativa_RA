// Texturas procedurais desenhadas em <canvas>: madeira, sulcos do vinil,
// capas, selos e rótulos 3D. Nada é baixado da rede.
import * as THREE from 'three';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function toTexture(c, { color = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------------------------------------------------------------- madeira
export function makeWood(base, dark, seed = 1) {
  const [c, g] = canvas(1024, 512);
  const r = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, c.width, c.height);
  // veios longos
  for (let i = 0; i < 260; i++) {
    const y = r() * c.height;
    g.strokeStyle = dark;
    g.globalAlpha = 0.05 + r() * 0.16;
    g.lineWidth = 0.5 + r() * 2.5;
    g.beginPath();
    g.moveTo(0, y);
    let yy = y;
    for (let x = 0; x <= c.width; x += 64) {
      yy += (r() - 0.5) * 7;
      g.lineTo(x, yy);
    }
    g.stroke();
  }
  // nós
  for (let i = 0; i < 3; i++) {
    const x = r() * c.width, y = r() * c.height;
    for (let k = 9; k > 0; k--) {
      g.globalAlpha = 0.07;
      g.strokeStyle = dark;
      g.lineWidth = 1.5;
      g.beginPath();
      g.ellipse(x, y, k * 9, k * 3, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---------------------------------------------------------------- sulcos do vinil
export function makeGrooves() {
  const S = 1024;
  const [c, g] = canvas(S);
  const r = rng(7);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, S, S);
  const R = S / 2;
  for (let rad = R * 0.36; rad < R * 0.97; rad += 1.6) {
    const v = 90 + Math.floor(r() * 110);
    g.strokeStyle = `rgb(${v},${v},${v})`;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(R, R, rad, 0, Math.PI * 2);
    g.stroke();
  }
  // faixas lisas entre as músicas
  g.strokeStyle = '#3c3c3c';
  g.lineWidth = 3;
  for (const f of [0.5, 0.64, 0.8, 0.975]) {
    g.beginPath();
    g.arc(R, R, R * f, 0, Math.PI * 2);
    g.stroke();
  }
  return toTexture(c, { color: false });
}

// ---------------------------------------------------------------- capas (arte original)
function title(g, text, x, y, size, font, color, opts = {}) {
  g.save();
  g.font = `${opts.weight || 900} ${size}px ${font}`;
  g.textAlign = opts.align || 'center';
  g.textBaseline = 'middle';
  if (opts.glow) {
    g.shadowColor = opts.glow;
    g.shadowBlur = size * 0.5;
  }
  if (opts.spacing) g.letterSpacing = opts.spacing;
  g.fillStyle = color;
  g.fillText(text, x, y, opts.max || 920);
  if (opts.glow) g.fillText(text, x, y, opts.max || 920);
  g.restore();
}

const COVER_STYLES = {
  // luzes de cidade desfocadas em vermelho
  neon(g, S, r) {
    g.fillStyle = '#050003';
    g.fillRect(0, 0, S, S);
    const glow = g.createRadialGradient(S * 0.5, S * 0.42, 20, S * 0.5, S * 0.42, S * 0.75);
    glow.addColorStop(0, 'rgba(255,30,50,0.85)');
    glow.addColorStop(0.45, 'rgba(120,0,20,0.45)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, S, S);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 70; i++) {
      const x = r() * S, y = S * 0.15 + r() * S * 0.6, rad = 12 + r() * 60;
      const b = g.createRadialGradient(x, y, 0, x, y, rad);
      const hue = r() < 0.75 ? 350 + r() * 20 : 35 + r() * 15;
      b.addColorStop(0, `hsla(${hue},100%,60%,${0.1 + r() * 0.3})`);
      b.addColorStop(0.8, `hsla(${hue},100%,50%,0.05)`);
      b.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = b;
      g.beginPath();
      g.arc(x, y, rad, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    title(g, 'AFTER HOURS', S / 2, S * 0.5, 128, '"Arial Black", Impact, sans-serif', '#ffe9ec', { glow: '#ff1030' });
    title(g, 'THE WEEKND', S / 2, S * 0.88, 44, 'Arial, sans-serif', '#ff5a6e', { spacing: '18px', weight: 700 });
  },
  // letreiro neon verde na noite
  kiss(g, S, r) {
    g.fillStyle = '#020806';
    g.fillRect(0, 0, S, S);
    const glow = g.createRadialGradient(S / 2, S * 0.5, 30, S / 2, S * 0.5, S * 0.7);
    glow.addColorStop(0, 'rgba(30,255,120,0.45)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, S, S);
    // chuva
    g.strokeStyle = 'rgba(120,255,180,0.16)';
    g.lineWidth = 2;
    for (let i = 0; i < 220; i++) {
      const x = r() * S, y = r() * S, l = 20 + r() * 70;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - l * 0.2, y + l);
      g.stroke();
    }
    // moldura de letreiro
    g.save();
    g.shadowColor = '#22ff7a';
    g.shadowBlur = 40;
    g.strokeStyle = '#7dffb0';
    g.lineWidth = 10;
    g.beginPath();
    g.roundRect(S * 0.1, S * 0.3, S * 0.8, S * 0.4, 40);
    g.stroke();
    g.stroke();
    g.restore();
    title(g, 'KISS LAND', S / 2, S * 0.5, 138, 'Impact, "Arial Black", sans-serif', '#eafff2', { glow: '#22ff7a', spacing: '8px', max: 760 });
    title(g, 'THE WEEKND', S / 2, S * 0.86, 44, 'Arial, sans-serif', '#5dffa0', { spacing: '18px', weight: 700 });
  },
  // fumaça cinza sobre preto, tipografia fina
  melancholy(g, S, r) {
    g.fillStyle = '#060607';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 40; i++) {
      const x = S * 0.2 + r() * S * 0.6, y = S * 0.1 + r() * S * 0.6, rad = 90 + r() * 220;
      const b = g.createRadialGradient(x, y, 0, x, y, rad);
      b.addColorStop(0, `rgba(${150 + r() * 40},${150 + r() * 40},${170 + r() * 50},0.07)`);
      b.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = b;
      g.beginPath();
      g.arc(x, y, rad, 0, Math.PI * 2);
      g.fill();
    }
    const vig = g.createRadialGradient(S / 2, S / 2, S * 0.25, S / 2, S / 2, S * 0.75);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.9)');
    g.fillStyle = vig;
    g.fillRect(0, 0, S, S);
    g.fillStyle = '#c9ccd6';
    g.fillRect(S * 0.42, S * 0.585, S * 0.16, 2);
    title(g, 'My Dear', S / 2, S * 0.4, 96, 'Georgia, "Times New Roman", serif', '#e8e9ee', { weight: 400 });
    title(g, 'Melancholy,', S / 2, S * 0.51, 110, 'Georgia, "Times New Roman", serif', '#e8e9ee', { weight: 400 });
    title(g, 'THE WEEKND', S / 2, S * 0.88, 36, 'Arial, sans-serif', '#8d93a8', { spacing: '20px', weight: 700 });
  },
  // névoa pastel
  haze(g, S, r) {
    const bg = g.createLinearGradient(0, 0, S, S);
    bg.addColorStop(0, '#ff9ecb');
    bg.addColorStop(0.5, '#b9a4ff');
    bg.addColorStop(1, '#5fd6d0');
    g.fillStyle = bg;
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 26; i++) {
      const x = r() * S, y = r() * S, rad = 80 + r() * 240;
      const b = g.createRadialGradient(x, y, 0, x, y, rad);
      b.addColorStop(0, `hsla(${280 + r() * 100},90%,${70 + r() * 20}%,0.35)`);
      b.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = b;
      g.beginPath();
      g.arc(x, y, rad, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(S / 2, S * 0.44, S * 0.27, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(S / 2, S * 0.44, S * 0.2, 0.4, Math.PI * 1.5);
    g.stroke();
    title(g, 'MIND', S / 2, S * 0.38, 120, 'Georgia, serif', '#ffffff', { weight: 700 });
    title(g, 'OF MINE', S / 2, S * 0.5, 84, 'Georgia, serif', '#ffffff', { weight: 400 });
    title(g, 'Z A Y N', S / 2, S * 0.88, 72, 'Arial, sans-serif', '#2b1848', { weight: 700 });
  },
  // sol e penas caindo
  icarus(g, S, r) {
    const bg = g.createLinearGradient(0, 0, 0, S);
    bg.addColorStop(0, '#ffcf6b');
    bg.addColorStop(0.45, '#ff7a2f');
    bg.addColorStop(1, '#3a1040');
    g.fillStyle = bg;
    g.fillRect(0, 0, S, S);
    const sun = g.createRadialGradient(S * 0.5, S * 0.3, 10, S * 0.5, S * 0.3, S * 0.36);
    sun.addColorStop(0, '#fffbe0');
    sun.addColorStop(0.35, '#ffe07a');
    sun.addColorStop(1, 'rgba(255,200,80,0)');
    g.fillStyle = sun;
    g.fillRect(0, 0, S, S);
    // penas
    for (let i = 0; i < 16; i++) {
      g.save();
      g.translate(S * 0.15 + r() * S * 0.7, S * 0.32 + r() * S * 0.36);
      g.rotate((r() - 0.5) * 2.4);
      const len = 50 + r() * 70;
      g.fillStyle = `rgba(255,255,255,${0.55 + r() * 0.4})`;
      g.beginPath();
      g.ellipse(0, 0, len * 0.2, len, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(90,40,60,0.5)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, -len);
      g.lineTo(0, len * 1.2);
      g.stroke();
      g.restore();
    }
    title(g, 'ICARUS', S / 2, S * 0.76, 150, '"Arial Black", Impact, sans-serif', '#fff7e6', { spacing: '10px' });
    title(g, 'FALLS', S / 2, S * 0.89, 96, '"Arial Black", Impact, sans-serif', '#ffb36b', { spacing: '40px' });
    title(g, 'Z A Y N', S / 2, S * 0.07, 48, 'Arial, sans-serif', '#3a1040', { weight: 700 });
  },
  // padrão rítmico em anéis (konnakol = percussão vocal)
  rhythm(g, S, r) {
    g.fillStyle = '#0b2b2e';
    g.fillRect(0, 0, S, S);
    const cols = ['#14b8a6', '#f59e0b', '#f4e9d0', '#e0533d'];
    const cx = S / 2, cy = S * 0.43;
    for (let ring = 1; ring <= 7; ring++) {
      const n = ring * 8;
      const rad = ring * 48;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ring * 0.2;
        const accent = i % (ring + 1) === 0;
        g.fillStyle = cols[(ring + (accent ? 1 : 0)) % cols.length];
        g.globalAlpha = accent ? 1 : 0.55;
        g.beginPath();
        g.arc(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, accent ? 13 : 6, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    g.fillStyle = '#f59e0b';
    g.beginPath();
    g.arc(cx, cy, 22, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#0b2b2e';
    g.fillRect(0, S * 0.8, S, S * 0.2);
    title(g, 'KONNAKOL', S / 2, S * 0.88, 120, '"Arial Black", Impact, sans-serif', '#f4e9d0', { spacing: '12px' });
    title(g, 'ZAYN', S / 2, S * 0.065, 46, '"Arial Black", sans-serif', '#f59e0b', { spacing: '24px' });
  },
  // cruz luminosa sobre azul profundo
  bolt(g, S, r) {
    const bg = g.createLinearGradient(0, 0, S, S);
    bg.addColorStop(0, '#0a1a5c');
    bg.addColorStop(0.55, '#0a0a2a');
    bg.addColorStop(1, '#3a0418');
    g.fillStyle = bg;
    g.fillRect(0, 0, S, S);
    g.save();
    g.translate(S / 2, S * 0.46);
    g.rotate(-0.12);
    g.shadowColor = '#ff2a4d';
    g.shadowBlur = 80;
    g.fillStyle = '#ff2a4d';
    g.fillRect(-36, -S * 0.36, 72, S * 0.72);
    g.fillRect(-S * 0.26, -S * 0.12, S * 0.52, 72);
    g.shadowBlur = 0;
    g.fillStyle = '#ffd0d8';
    g.fillRect(-10, -S * 0.36, 20, S * 0.72);
    g.fillRect(-S * 0.26, -S * 0.12 + 26, S * 0.52, 20);
    g.restore();
    for (let i = 0; i < 160; i++) {
      g.fillStyle = `rgba(255,255,255,${r() * 0.5})`;
      g.fillRect(r() * S, r() * S, 2, 2);
    }
    title(g, 'STARBOY', S / 2, S * 0.83, 170, 'Impact, "Arial Black", sans-serif', '#ffd400', { spacing: '6px' });
  },
  // pinceladas coloridas sobre papel
  paint(g, S, r) {
    g.fillStyle = '#f3eee3';
    g.fillRect(0, 0, S, S);
    const cols = ['#2f6bff', '#ff4d3d', '#ffb800', '#14b47a', '#8a3ffc', '#111111'];
    for (let i = 0; i < 46; i++) {
      g.strokeStyle = cols[Math.floor(r() * cols.length)];
      g.globalAlpha = 0.55 + r() * 0.4;
      g.lineWidth = 10 + r() * 46;
      g.lineCap = 'round';
      g.beginPath();
      let x = r() * S, y = S * 0.08 + r() * S * 0.6;
      g.moveTo(x, y);
      for (let k = 0; k < 3; k++) {
        const cx = x + (r() - 0.5) * 320, cy = y + (r() - 0.5) * 320;
        x += (r() - 0.5) * 380;
        y += (r() - 0.5) * 300;
        g.quadraticCurveTo(cx, cy, x, y);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#f3eee3';
    g.fillRect(0, S * 0.72, S, S * 0.28);
    title(g, 'NOBODY IS', S * 0.07, S * 0.8, 92, '"Arial Black", Impact, sans-serif', '#111', { align: 'left' });
    title(g, 'LISTENING', S * 0.07, S * 0.9, 92, '"Arial Black", Impact, sans-serif', '#2f6bff', { align: 'left' });
  },
  // feixe de luz e dial de rádio
  dawn(g, S, r) {
    const bg = g.createLinearGradient(0, 0, 0, S);
    bg.addColorStop(0, '#04263a');
    bg.addColorStop(1, '#010409');
    g.fillStyle = bg;
    g.fillRect(0, 0, S, S);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {
      const a = Math.PI * (0.2 + r() * 0.6);
      const beam = g.createLinearGradient(S / 2, 0, S / 2 + Math.cos(a) * S, Math.sin(a) * S);
      beam.addColorStop(0, `rgba(160,235,255,${0.1 + r() * 0.16})`);
      beam.addColorStop(1, 'rgba(0,0,0,0)');
      g.strokeStyle = beam;
      g.lineWidth = 8 + r() * 46;
      g.beginPath();
      g.moveTo(S / 2, -20);
      g.lineTo(S / 2 + Math.cos(a) * S * 1.2, Math.sin(a) * S * 1.2);
      g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
    // dial
    g.strokeStyle = '#bfefff';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(S * 0.1, S * 0.74);
    g.lineTo(S * 0.9, S * 0.74);
    g.stroke();
    for (let i = 0; i <= 40; i++) {
      const x = S * 0.1 + (S * 0.8 * i) / 40;
      g.fillStyle = '#bfefff';
      g.fillRect(x, S * 0.74 - (i % 5 === 0 ? 26 : 12), 2, i % 5 === 0 ? 26 : 12);
    }
    g.fillStyle = '#ff5a3c';
    g.fillRect(S * 0.62, S * 0.69, 5, 70);
    title(g, 'DAWN FM', S / 2, S * 0.5, 150, '"Arial Black", Impact, sans-serif', '#eafaff', { glow: '#4fd8ff', spacing: '8px' });
    title(g, '103.5', S * 0.62, S * 0.82, 36, 'Arial, sans-serif', '#ff8a70', { weight: 700 });
  },
  // claridade dourada com rastros de movimento
  hurry(g, S, r) {
    const bg = g.createLinearGradient(0, 0, S, S);
    bg.addColorStop(0, '#fbf3df');
    bg.addColorStop(0.6, '#f0d48a');
    bg.addColorStop(1, '#b9812a');
    g.fillStyle = bg;
    g.fillRect(0, 0, S, S);
    const halo = g.createRadialGradient(S * 0.5, S * 0.36, 10, S * 0.5, S * 0.36, S * 0.5);
    halo.addColorStop(0, 'rgba(255,255,255,0.95)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 90; i++) {
      const y = r() * S, x = r() * S, l = 80 + r() * 380;
      g.strokeStyle = `rgba(${r() < 0.5 ? '255,255,255' : '140,90,20'},${0.08 + r() * 0.22})`;
      g.lineWidth = 1 + r() * 5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + l, y);
      g.stroke();
    }
    title(g, 'HURRY UP', S / 2, S * 0.66, 130, '"Arial Black", Impact, sans-serif', '#2a1c05', { spacing: '4px' });
    title(g, 'TOMORROW', S / 2, S * 0.8, 130, '"Arial Black", Impact, sans-serif', '#2a1c05', { spacing: '4px' });
  },
  // colagem de papel rasgado com riscos vermelhos
  beauty(g, S, r) {
    g.fillStyle = '#e7e1d3';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 14; i++) {
      g.save();
      g.translate(r() * S, r() * S * 0.62);
      g.rotate((r() - 0.5) * 1.2);
      const v = Math.floor(20 + r() * 70);
      g.fillStyle = `rgba(${v},${v},${v},${0.55 + r() * 0.4})`;
      g.beginPath();
      const w = 120 + r() * 300, h = 60 + r() * 220;
      g.moveTo(-w / 2, -h / 2);
      for (let x = -w / 2; x <= w / 2; x += 20) g.lineTo(x, -h / 2 + (r() - 0.5) * 22);
      g.lineTo(w / 2, h / 2);
      for (let x = w / 2; x >= -w / 2; x -= 20) g.lineTo(x, h / 2 + (r() - 0.5) * 22);
      g.closePath();
      g.fill();
      g.restore();
    }
    g.strokeStyle = '#d92b2b';
    g.lineCap = 'round';
    for (let i = 0; i < 22; i++) {
      g.lineWidth = 2 + r() * 7;
      g.globalAlpha = 0.6 + r() * 0.4;
      const x = r() * S, y = r() * S * 0.62;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 420, y + (r() - 0.5) * 160);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#e7e1d3';
    g.fillRect(0, S * 0.63, S, S * 0.37);
    title(g, 'BEAUTY', S * 0.07, S * 0.72, 104, '"Arial Black", Impact, sans-serif', '#111', { align: 'left' });
    title(g, 'BEHIND THE', S * 0.07, S * 0.815, 64, '"Arial Black", Impact, sans-serif', '#d92b2b', { align: 'left' });
    title(g, 'MADNESS', S * 0.07, S * 0.91, 104, '"Arial Black", Impact, sans-serif', '#111', { align: 'left' });
  },
  // escada de madeira com uma porta iluminada
  stairs(g, S, r) {
    const bg = g.createLinearGradient(0, 0, 0, S);
    bg.addColorStop(0, '#2a1a10');
    bg.addColorStop(1, '#120a06');
    g.fillStyle = bg;
    g.fillRect(0, 0, S, S);
    const n = 9, sw = (S * 0.9) / n, sh = (S * 0.62) / n;
    for (let i = 0; i < n; i++) {
      const x = S * 0.05 + i * sw, y = S * 0.72 - (i + 1) * sh;
      g.fillStyle = `hsl(28,45%,${22 + i * 3}%)`;
      g.fillRect(x, y, S, sh * 0.35);
      g.fillStyle = `hsl(26,40%,${12 + i * 2}%)`;
      g.fillRect(x, y + sh * 0.35, S, S);
    }
    // vão sob a escada
    g.fillStyle = '#0d0704';
    g.beginPath();
    g.moveTo(S * 0.05, S * 0.72);
    g.lineTo(S * 0.05, S);
    g.lineTo(S, S);
    g.lineTo(S, S * 0.72);
    g.closePath();
    g.fill();
    const glow = g.createRadialGradient(S * 0.3, S * 0.84, 5, S * 0.3, S * 0.84, S * 0.3);
    glow.addColorStop(0, 'rgba(255,190,110,0.75)');
    glow.addColorStop(1, 'rgba(255,190,110,0)');
    g.fillStyle = glow;
    g.fillRect(0, S * 0.5, S, S * 0.5);
    g.fillStyle = '#ffd9a0';
    g.fillRect(S * 0.26, S * 0.76, S * 0.08, S * 0.17);
    title(g, 'ROOM UNDER', S * 0.93, S * 0.08, 64, 'Georgia, serif', '#f1dcc0', { align: 'right', weight: 700 });
    title(g, 'THE STAIRS', S * 0.93, S * 0.155, 64, 'Georgia, serif', '#c98a4b', { align: 'right', weight: 700 });
  },
};

function grain(g, S, r, amount = 9000) {
  for (let i = 0; i < amount; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    g.fillRect(r() * S, r() * S, 2, 2);
  }
}

export function makeCoverCanvas(album, index) {
  const S = 1024;
  const [c, g] = canvas(S);
  const r = rng(100 + index * 17);
  COVER_STYLES[album.style](g, S, r);
  grain(g, S, r);
  return c;
}

export function makeCover(album, index) {
  const c = makeCoverCanvas(album, index);
  return { texture: toTexture(c), canvas: c };
}

export function makeBackCover(album, index) {
  const S = 1024;
  const [c, g] = canvas(S);
  const r = rng(300 + index);
  g.fillStyle = '#0d0d10';
  g.fillRect(0, 0, S, S);
  g.fillStyle = album.color;
  g.fillRect(70, 90, 12, 190);
  title(g, album.title.toUpperCase(), 110, 140, 70, '"Arial Black", Impact, sans-serif', '#fff', { align: 'left', max: 840 });
  title(g, `${album.artist} · ${album.year}`, 110, 230, 40, 'Arial, sans-serif', album.color, { align: 'left', weight: 700 });
  title(g, 'LADO A', 110, 380, 30, 'Arial, sans-serif', '#888', { align: 'left', weight: 700, spacing: '8px' });
  album.tracks.forEach((t, i) => {
    title(g, `${i + 1}.  ${t}`, 110, 450 + i * 74, 50, 'Georgia, serif', '#eee', { align: 'left', weight: 400, max: 820 });
  });
  title(g, '33⅓ RPM · STEREO · VINIL AR', S / 2, S - 80, 28, 'Arial, sans-serif', '#666', { weight: 700, spacing: '6px' });
  grain(g, S, r, 5000);
  return toTexture(c);
}

// ---------------------------------------------------------------- pôster (arte + faixa de texto)
export function makePoster(album, index, image) {
  const W = 760, H = 1000;
  const [c, g] = canvas(W, H);
  g.fillStyle = '#0c0c0f';
  g.fillRect(0, 0, W, H);
  g.drawImage(image || makeCoverCanvas(album, index + 10), 0, 0, W, W);
  g.fillStyle = album.color;
  g.fillRect(40, W + 34, 80, 8);
  title(g, album.title.toUpperCase(), 40, W + 96, 54, '"Arial Black", Impact, sans-serif', '#fff', { align: 'left', max: W - 80 });
  title(g, album.artist, 40, W + 172, 38, 'Arial, sans-serif', album.color, { align: 'left', weight: 700 });
  title(g, String(album.year), W - 40, W + 172, 38, 'Arial, sans-serif', '#8a8a92', { align: 'right', weight: 700 });
  return toTexture(c);
}

// ---------------------------------------------------------------- selo central do disco
export function makeLabel(album) {
  const S = 512;
  const [c, g] = canvas(S);
  const R = S / 2;
  g.fillStyle = '#0b0b0c';
  g.fillRect(0, 0, S, S);
  const grad = g.createRadialGradient(R, R, 10, R, R, R);
  grad.addColorStop(0, '#111');
  grad.addColorStop(0.3, album.color);
  grad.addColorStop(1, '#111');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(R, R, R - 4, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.7)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(R, R, R - 22, 0, Math.PI * 2);
  g.stroke();
  title(g, album.artist.toUpperCase(), R, R - 120, 44, '"Arial Black", sans-serif', '#fff', { max: 330 });
  title(g, album.title, R, R + 110, 38, 'Georgia, serif', '#fff', { max: 360, weight: 700 });
  title(g, `${album.year} · 33⅓`, R, R + 165, 24, 'Arial, sans-serif', '#fff', { weight: 700 });
  return toTexture(c);
}

// ---------------------------------------------------------------- rótulo 3D (sprite)
export function makeTextSprite(text, { color = '#ffffff', bg = 'rgba(12,12,16,0.82)', border = '#ffc400', height = 0.05 } = {}) {
  const pad = 28, fs = 56;
  const [m, mg] = canvas(8);
  mg.font = `700 ${fs}px Arial, sans-serif`;
  const w = Math.ceil(mg.measureText(text).width) + pad * 2;
  const h = fs + pad * 1.4;
  const [c, g] = canvas(w, h);
  g.fillStyle = bg;
  g.strokeStyle = border;
  g.lineWidth = 5;
  g.beginPath();
  g.roundRect(3, 3, w - 6, h - 6, h / 2.2);
  g.fill();
  g.stroke();
  g.font = `700 ${fs}px Arial, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(text, w / 2, h / 2 + 3);
  const tex = toTexture(c);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set((height * w) / h, height, 1);
  sprite.renderOrder = 10;
  return sprite;
}

// ---------------------------------------------------------------- ícone de alerta (sprite)
export function makeAlertTexture(color) {
  const S = 256;
  const [c, g] = canvas(S);
  g.lineJoin = 'round';
  g.fillStyle = color;
  g.strokeStyle = '#111';
  g.lineWidth = 16;
  g.beginPath();
  g.moveTo(S / 2, 26);
  g.lineTo(S - 22, S - 34);
  g.lineTo(22, S - 34);
  g.closePath();
  g.stroke();
  g.fill();
  g.fillStyle = '#111';
  g.fillRect(S / 2 - 11, 92, 22, 72);
  g.beginPath();
  g.arc(S / 2, 190, 13, 0, Math.PI * 2);
  g.fill();
  return toTexture(c);
}
