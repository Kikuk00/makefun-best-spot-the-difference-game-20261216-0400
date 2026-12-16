// render.js — canvas painting for THE CLOCKWORK GREENHOUSE.
//
// One panel is 600x500 logical units. The left panel draws a house as the
// gardener left it; the right panel draws the same house with its fifteen
// overnight changes applied. Every object is painted from shapes — no
// images, no fonts beyond the system stack, no network.

import { PANEL_W, PANEL_H } from './world.js';

const TAU = Math.PI * 2;

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, rot, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

function leaf(ctx, x, y, len, angle, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.32, len, 0);
  ctx.quadraticCurveTo(len * 0.5, len * 0.32, 0, 0);
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.restore();
}

// Deterministic jitter from an object id, so leaves do not swim between
// frames or between the two panels.
function wobble(id, n) {
  const v = Math.sin(id * 127.1 + n * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

const GREENS = ['#3e7d44', '#4c9950', '#2f6638', '#63b06a', '#578f4e'];

// One flower head: five petals around a golden centre when open, a tight
// teardrop bud when closed. The open/closed difference kind lives here.
function bloom(ctx, x, y, r, colour, open) {
  if (!open) {
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.5);
    ctx.quadraticCurveTo(x + r * 0.85, y - r * 0.2, x + r * 0.4, y + r * 0.7);
    ctx.quadraticCurveTo(x, y + r * 1.05, x - r * 0.4, y + r * 0.7);
    ctx.quadraticCurveTo(x - r * 0.85, y - r * 0.2, x, y - r * 1.5);
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    return;
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU - Math.PI / 2;
    ellipse(ctx, x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72, r * 0.62, r * 0.45, a, colour);
  }
  circle(ctx, x, y, r * 0.42, '#f7b731');
  circle(ctx, x - r * 0.12, y - r * 0.12, r * 0.14, '#ffe29a');
}

// The leafy top of a potted plant, by species. Flower heads fan out on
// stems; ferns arch; cacti stand; succulents rosette.
function plantTop(ctx, item) {
  const id = item.id;
  if (item.plant === 'fern') {
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.34;
      ctx.strokeStyle = GREENS[i % GREENS.length];
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.quadraticCurveTo(Math.cos(a) * 26, -26 + Math.sin(a) * 30, Math.cos(a) * 40, -26 + Math.sin(a) * 34 + 14);
      ctx.stroke();
      leaf(ctx, Math.cos(a) * 30, -26 + Math.sin(a) * 32 + 6, 13, a + 0.7, GREENS[(i + 2) % GREENS.length]);
    }
    return;
  }
  if (item.plant === 'cactus') {
    ctx.fillStyle = '#3e8a52';
    ctx.beginPath();
    ctx.roundRect(-9, -72, 18, 48, 9);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-24, -56, 11, 26, 6);
    ctx.roundRect(13, -62, 11, 30, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(-5 + i * 3, -68);
      ctx.lineTo(-5 + i * 3, -30);
      ctx.stroke();
    }
    bloom(ctx, 0, -78, 8, item.colour, item.open);
    return;
  }
  if (item.plant === 'succulent') {
    for (let ring = 0; ring < 3; ring++) {
      const n = 8 - ring * 2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + ring * 0.4;
        leaf(ctx, Math.cos(a) * ring * 5, -30 + Math.sin(a) * ring * 3, 20 - ring * 5, a, GREENS[(i + ring) % GREENS.length]);
      }
    }
    return;
  }
  // flower / tulip / herb: stems, leaves, then heads.
  const heads = item.heads || 4;
  for (let i = 0; i < heads; i++) {
    const spread = heads === 1 ? 0 : (i / (heads - 1) - 0.5) * 52;
    const topY = -62 - wobble(id, i) * 22 - (item.plant === 'tulip' ? 8 : 0);
    ctx.strokeStyle = '#3e7d44';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.quadraticCurveTo(spread * 0.4, -46, spread, topY + 8);
    ctx.stroke();
    leaf(ctx, spread * 0.45, -42 - wobble(id, i + 9) * 8, 15, i % 2 ? 0.5 : Math.PI - 0.5, GREENS[i % GREENS.length]);
    if (item.plant === 'herb') {
      for (let k = 0; k < 4; k++) leaf(ctx, spread, topY + k * 5, 12, -0.9 + k * 0.55, GREENS[(i + k) % GREENS.length]);
    } else if (item.plant === 'tulip' && item.open) {
      ctx.beginPath();
      ctx.moveTo(spread - 8, topY - 8);
      ctx.quadraticCurveTo(spread - 9, topY + 10, spread, topY + 12);
      ctx.quadraticCurveTo(spread + 9, topY + 10, spread + 8, topY - 8);
      ctx.lineTo(spread + 3, topY - 2);
      ctx.lineTo(spread, topY - 10);
      ctx.lineTo(spread - 3, topY - 2);
      ctx.closePath();
      ctx.fillStyle = item.colour;
      ctx.fill();
    } else {
      bloom(ctx, spread, topY, item.plant === 'tulip' ? 8 : 9.5, item.colour, item.open);
    }
  }
  leaf(ctx, -8, -28, 20, Math.PI - 0.35, GREENS[1]);
  leaf(ctx, 8, -28, 20, 0.35, GREENS[3]);
}

function drawPot(ctx, item) {
  plantTop(ctx, item);
  ctx.fillStyle = item.potColour;
  ctx.beginPath();
  ctx.moveTo(-19, -28);
  ctx.lineTo(19, -28);
  ctx.lineTo(14, 0);
  ctx.lineTo(-14, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(-19, -28, 38, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(-14, -20, 5, 17);
  circle(ctx, 0, -13, 3.4, 'rgba(255,255,255,0.5)');
}

function drawBasket(ctx, item) {
  ctx.strokeStyle = 'rgba(70,50,30,0.75)';
  ctx.lineWidth = 1.8;
  for (const dx of [-20, 0, 20]) {
    ctx.beginPath();
    ctx.moveTo(dx, -4);
    ctx.lineTo(0, -52);
    ctx.stroke();
  }
  circle(ctx, 0, -54, 3.5, '#6e4525');
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    leaf(ctx, Math.cos(a) * 14, -10 + Math.sin(a) * 4, 17, a + 0.5, GREENS[i % GREENS.length]);
  }
  const heads = item.heads || 5;
  for (let i = 0; i < heads; i++) {
    const a = (i / heads) * TAU + 0.4;
    bloom(ctx, Math.cos(a) * 19, -16 + Math.sin(a) * 7, 7.5, item.colour, item.open);
  }
  ctx.fillStyle = item.potColour;
  ctx.beginPath();
  ctx.arc(0, -8, 23, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1.6;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 9, -8);
    ctx.lineTo(i * 6, 12);
    ctx.stroke();
  }
  // Trailing vines with leaves spilling over the rim.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#3e7d44';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(side * 20, -2);
    ctx.quadraticCurveTo(side * 30, 16, side * 24, 34);
    ctx.stroke();
    leaf(ctx, side * 27, 12, 11, side > 0 ? 0.8 : Math.PI - 0.8, GREENS[2]);
    leaf(ctx, side * 25, 28, 10, side > 0 ? 1.1 : Math.PI - 1.1, GREENS[4]);
  }
}

function drawClock(ctx, item) {
  circle(ctx, 0, 0, 34, '#6e4525');
  circle(ctx, 0, 0, 29.5, item.colour);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    circle(ctx, Math.sin(a) * 24, -Math.cos(a) * 24, i % 3 === 0 ? 2.9 : 1.6, '#5a4632');
  }
  const mins = ((item.minutes % 720) + 720) % 720;
  const hourA = (mins / 720) * TAU;
  const minA = ((mins % 60) / 60) * TAU;
  ctx.strokeStyle = '#33302a';
  ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.sin(hourA) * 15, -Math.cos(hourA) * 15);
  ctx.stroke();
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.sin(minA) * 22, -Math.cos(minA) * 22);
  ctx.stroke();
  circle(ctx, 0, 0, 3.4, '#c73e54');
}

function drawSign(ctx, item) {
  ctx.fillStyle = '#6e4525';
  ctx.fillRect(-3, 10, 6, 26);
  ctx.fillStyle = item.colour;
  ctx.beginPath();
  ctx.roundRect(-46, -20, 92, 34, 6);
  ctx.fill();
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#4a3220';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(item.word, 0, -2);
  circle(ctx, -38, -12, 2.4, '#8a5a33');
  circle(ctx, 38, -12, 2.4, '#8a5a33');
}

function drawThermo(ctx, item) {
  ctx.fillStyle = '#f6f0e6';
  ctx.beginPath();
  ctx.roundRect(-9, -44, 18, 76, 9);
  ctx.fill();
  ctx.strokeStyle = '#8a7a5f';
  ctx.lineWidth = 2;
  ctx.stroke();
  const h = 8 + item.level * 52;
  ctx.fillStyle = item.colour;
  ctx.beginPath();
  ctx.roundRect(-3.4, 24 - h, 6.8, h, 3.4);
  ctx.fill();
  circle(ctx, 0, 26, 8, item.colour);
  ctx.fillStyle = '#5a4632';
  for (let i = 0; i < 5; i++) ctx.fillRect(4, -36 + i * 13, 4, 1.8);
}

function drawLamp(ctx, item) {
  ctx.strokeStyle = 'rgba(60,45,30,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.lineTo(0, -16);
  ctx.stroke();
  if (item.lit) {
    const glow = ctx.createRadialGradient(0, 2, 4, 0, 2, 46);
    glow.addColorStop(0, 'rgba(255,214,120,0.55)');
    glow.addColorStop(1, 'rgba(255,214,120,0)');
    circle(ctx, 0, 2, 46, glow);
  }
  ctx.fillStyle = '#3f5a4a';
  ctx.beginPath();
  ctx.moveTo(-22, -2);
  ctx.quadraticCurveTo(0, -26, 22, -2);
  ctx.closePath();
  ctx.fill();
  circle(ctx, 0, 3, 8, item.lit ? '#ffd678' : '#cfd4d0');
}

function drawCan(ctx, item) {
  ctx.fillStyle = item.colour;
  ctx.beginPath();
  ctx.roundRect(-20, -34, 40, 34, 6);
  ctx.fill();
  ctx.beginPath(); // spout
  ctx.moveTo(16, -26);
  ctx.lineTo(44, -44);
  ctx.lineTo(49, -36);
  ctx.lineTo(20, -14);
  ctx.closePath();
  ctx.fill();
  ellipse(ctx, 48, -41, 7, 5, -0.6, item.colour);
  ctx.strokeStyle = item.colour;
  ctx.lineWidth = 5;
  ctx.beginPath(); // handle
  ctx.arc(-22, -20, 13, Math.PI * 0.45, Math.PI * 1.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -34, 13, Math.PI, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(-15, -30, 6, 26);
  circle(ctx, 2, -17, 5, 'rgba(255,255,255,0.55)');
}

function drawCat(ctx, item) {
  const c = item.colour;
  ctx.strokeStyle = c;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath(); // tail curling round the front
  ctx.moveTo(-16, -6);
  ctx.quadraticCurveTo(-34, -20, -26, -40);
  ctx.stroke();
  ellipse(ctx, 0, -18, 19, 20, 0, c); // body
  ellipse(ctx, 0, -12, 11, 13, 0, 'rgba(255,255,255,0.45)'); // chest
  circle(ctx, 4, -44, 15, c); // head
  for (const dx of [-8, 12]) { // ears
    ctx.beginPath();
    ctx.moveTo(dx - 6, -54);
    ctx.lineTo(dx, -68);
    ctx.lineTo(dx + 7, -54);
    ctx.closePath();
    ctx.fillStyle = c;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(dx - 2.5, -56);
    ctx.lineTo(dx, -63);
    ctx.lineTo(dx + 3.5, -56);
    ctx.closePath();
    ctx.fillStyle = '#ef9db4';
    ctx.fill();
  }
  circle(ctx, -1, -46, 2.2, '#2c2c34');
  circle(ctx, 10, -46, 2.2, '#2c2c34');
  ellipse(ctx, 4.5, -40, 2.6, 1.8, 0, '#d96a86');
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 3; i++) { // back stripes
    ctx.beginPath();
    ctx.moveTo(-15, -30 + i * 8);
    ctx.quadraticCurveTo(-6, -26 + i * 8, -14, -22 + i * 8);
    ctx.stroke();
  }
  ellipse(ctx, -9, -2, 8, 4, 0, c);
  ellipse(ctx, 12, -2, 8, 4, 0, c);
}

function drawTools(ctx, item) {
  ctx.strokeStyle = item.colour;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath(); // spade handle
  ctx.moveTo(-8, -58);
  ctx.lineTo(-4, -16);
  ctx.stroke();
  ctx.fillStyle = '#9aa5ad';
  ctx.beginPath();
  ctx.moveTo(-14, -18);
  ctx.lineTo(4, -18);
  ctx.quadraticCurveTo(2, 0, -5, 2);
  ctx.quadraticCurveTo(-13, 0, -14, -18);
  ctx.fill();
  ctx.strokeStyle = item.colour;
  ctx.beginPath(); // fork handle
  ctx.moveTo(16, -62);
  ctx.lineTo(13, -20);
  ctx.stroke();
  ctx.strokeStyle = '#9aa5ad';
  ctx.lineWidth = 3;
  for (const dx of [-6, 0, 6]) {
    ctx.beginPath();
    ctx.moveTo(13 + dx, -20);
    ctx.lineTo(13 + dx, -2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(6, -20);
  ctx.lineTo(20, -20);
  ctx.stroke();
  circle(ctx, -8, -60, 4.5, '#c73e54');
  circle(ctx, 16, -64, 4.5, '#3e92cc');
}

function drawCrate(ctx, item) {
  const heads = item.heads || 5;
  for (let i = 0; i < heads; i++) {
    const x = -26 + i * 13;
    leaf(ctx, x, -34, 16, -1.2 + i * 0.5, GREENS[i % GREENS.length]);
    bloom(ctx, x, -44 - (i % 2) * 7, 8, item.colour, item.open !== false);
  }
  ctx.fillStyle = '#a5713d';
  ctx.fillRect(-36, -32, 72, 32);
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(-36, -32, 72, 6);
  ctx.fillRect(-36, -14, 72, 5);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-36, -32, 72, 32);
  for (const x of [-24, 0, 24]) {
    ctx.beginPath();
    ctx.moveTo(x, -32);
    ctx.lineTo(x, 0);
    ctx.stroke();
  }
}

function drawBucket(ctx, item) {
  ctx.fillStyle = item.colour;
  ctx.beginPath();
  ctx.moveTo(-20, -36);
  ctx.lineTo(20, -36);
  ctx.lineTo(15, 0);
  ctx.lineTo(-15, 0);
  ctx.closePath();
  ctx.fill();
  ellipse(ctx, 0, -36, 20, 5, 0, '#7fc4e8');
  ellipse(ctx, -5, -37, 8, 2.4, 0, 'rgba(255,255,255,0.65)');
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, -36, 19, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(-14, -30, 5, 26);
}

function drawMushrooms(ctx, item) {
  const caps = [[-16, 0, 13], [4, 0, 17], [20, 0, 11]];
  for (const [x, , r] of caps) {
    ctx.fillStyle = '#f0e2cc';
    ctx.fillRect(x - r * 0.32, -r * 0.9, r * 0.64, r * 0.9);
    ctx.fillStyle = item.colour;
    ctx.beginPath();
    ctx.arc(x, -r * 0.85, r, Math.PI, TAU);
    ctx.closePath();
    ctx.fill();
    circle(ctx, x - r * 0.4, -r * 1.25, r * 0.2, 'rgba(255,255,255,0.85)');
    circle(ctx, x + r * 0.35, -r * 1.05, r * 0.15, 'rgba(255,255,255,0.85)');
  }
  leaf(ctx, -26, -2, 14, Math.PI - 0.4, GREENS[0]);
  leaf(ctx, 26, -2, 14, 0.4, GREENS[3]);
}

function drawFrog(ctx, item) {
  ellipse(ctx, 0, -11, 19, 12, 0, item.colour);
  ellipse(ctx, 0, -7, 11, 7, 0, '#d8efc0');
  for (const dx of [-9, 9]) {
    circle(ctx, dx, -24, 6.5, item.colour);
    circle(ctx, dx, -24, 4, '#ffffff');
    circle(ctx, dx + 1, -24, 2.1, '#243020');
  }
  ctx.strokeStyle = '#2f6638';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -16, 8, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  ellipse(ctx, -18, -3, 8, 4, 0.4, item.colour);
  ellipse(ctx, 18, -3, 8, 4, -0.4, item.colour);
  circle(ctx, -13, -15, 3, 'rgba(239,157,180,0.8)');
  circle(ctx, 13, -15, 3, 'rgba(239,157,180,0.8)');
}

function drawSnail(ctx, item) {
  ellipse(ctx, 4, -6, 24, 8, 0, '#c9b18a');
  circle(ctx, -6, -20, 16, item.colour);
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(-6, -20, 10, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-6, -20, 4.6, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#c9b18a';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const dx of [20, 27]) {
    ctx.beginPath();
    ctx.moveTo(dx - 4, -10);
    ctx.lineTo(dx, -24);
    ctx.stroke();
    circle(ctx, dx, -26, 3.4, '#8a6b45');
  }
}

function drawBee(ctx, item) {
  ctx.scale(1.65, 1.65); // a plump bee: its flip must read across the room
  ellipse(ctx, -4, -13, 11, 6, -0.5, 'rgba(220,240,255,0.85)');
  ellipse(ctx, 7, -13, 9, 5, 0.5, 'rgba(220,240,255,0.7)');
  ellipse(ctx, 0, 0, 17, 12, 0, item.colour);
  ctx.fillStyle = '#33302a';
  ctx.fillRect(-9, -11, 6, 22);
  ctx.fillRect(3, -11, 6, 22);
  circle(ctx, 14, -3, 2.4, '#33302a');
  ctx.beginPath();
  ctx.moveTo(-17, 0);
  ctx.lineTo(-24, 2);
  ctx.lineTo(-17, 5);
  ctx.closePath();
  ctx.fillStyle = '#33302a';
  ctx.fill();
}

function drawButterfly(ctx, item) {
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 13, -9, 14, 9, side * -0.55, item.colour);
    ellipse(ctx, side * 11, 7, 11, 8, side * 0.6, item.colour);
    circle(ctx, side * 15, -10, 3.4, 'rgba(255,255,255,0.8)');
    circle(ctx, side * 11, 7, 2.6, 'rgba(0,0,0,0.3)');
  }
  ellipse(ctx, 0, 0, 4, 15, 0, '#3b2f2f');
  circle(ctx, 0, -16, 4.4, '#3b2f2f');
  ctx.strokeStyle = '#3b2f2f';
  ctx.lineWidth = 1.8;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(side * 8, -28, side * 13, -26);
    ctx.stroke();
    circle(ctx, side * 13, -26, 2, '#3b2f2f');
  }
}

function drawBird(ctx, item) {
  ctx.scale(1.3, 1.3);
  ellipse(ctx, 0, 0, 17, 12, -0.25, item.colour);
  ellipse(ctx, 3, 4, 10, 7, -0.25, 'rgba(255,255,255,0.75)');
  circle(ctx, 14, -9, 9, item.colour);
  ctx.beginPath();
  ctx.moveTo(22, -10);
  ctx.lineTo(32, -7);
  ctx.lineTo(22, -4);
  ctx.closePath();
  ctx.fillStyle = '#e09f3e';
  ctx.fill();
  circle(ctx, 16, -11, 2.2, '#243020');
  ellipse(ctx, -4, -3, 11, 6, -0.5, 'rgba(0,0,0,0.22)');
  ctx.beginPath();
  ctx.moveTo(-15, -2);
  ctx.lineTo(-30, -9);
  ctx.lineTo(-27, 3);
  ctx.lineTo(-14, 5);
  ctx.closePath();
  ctx.fillStyle = item.colour;
  ctx.fill();
  ctx.strokeStyle = '#8a6b45';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 11);
  ctx.lineTo(0, 18);
  ctx.moveTo(7, 10);
  ctx.lineTo(7, 18);
  ctx.stroke();
}

function drawJar(ctx, item) {
  ctx.fillStyle = 'rgba(200,230,240,0.55)';
  ctx.beginPath();
  ctx.roundRect(-11, -30, 22, 30, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,120,130,0.7)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = item.colour;
  for (let i = 0; i < 6; i++) circle(ctx, -6 + (i % 3) * 6, -8 - Math.floor(i / 3) * 8, 3.6, item.colour);
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(-12, -36, 24, 7);
}

function drawPacket(ctx, item) {
  ctx.fillStyle = item.colour;
  ctx.beginPath();
  ctx.roundRect(-16, -42, 32, 42, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillRect(-16, -42, 32, 11);
  ctx.fillStyle = '#4a3220';
  ctx.font = 'bold 8.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(item.word || 'SEEDS', 0, -36);
  bloom(ctx, 0, -18, 8, '#ffffff', true);
  leaf(ctx, -4, -6, 12, Math.PI - 0.5, GREENS[1]);
  leaf(ctx, 4, -6, 12, 0.5, GREENS[3]);
}

const PAINTERS = {
  pot: drawPot, basket: drawBasket, clock: drawClock, sign: drawSign,
  thermo: drawThermo, lamp: drawLamp, can: drawCan, cat: drawCat,
  tools: drawTools, crate: drawCrate, bucket: drawBucket,
  mushrooms: drawMushrooms, frog: drawFrog, snail: drawSnail, bee: drawBee,
  butterfly: drawButterfly, bird: drawBird, jar: drawJar, packet: drawPacket,
};

// The picture behind the objects: sky through glass, hills, arch panes,
// shelves, floorboards, bunting and trailing vines. Identical on both
// panels — only the fifteen differences may change.
function drawBackdrop(ctx, house) {
  const p = house.palette;
  const sky = ctx.createLinearGradient(0, 0, 0, 430);
  sky.addColorStop(0, p.skyTop);
  sky.addColorStop(1, p.skyBot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, PANEL_W, PANEL_H);

  circle(ctx, 522, 58, 26, 'rgba(255,236,170,0.95)');
  circle(ctx, 522, 58, 38, 'rgba(255,236,170,0.3)');
  for (const [x, y, s] of [[110, 52, 1], [330, 38, 0.8], [440, 84, 0.65]]) {
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ellipse(ctx, x, y, 34 * s, 12 * s, 0, 'rgba(255,255,255,0.82)');
    ellipse(ctx, x + 22 * s, y + 3 * s, 24 * s, 9 * s, 0, 'rgba(255,255,255,0.82)');
    ellipse(ctx, x - 24 * s, y + 4 * s, 22 * s, 8 * s, 0, 'rgba(255,255,255,0.82)');
  }
  // Rolling hills and a hedgerow seen through the glass.
  ctx.fillStyle = p.hill;
  ctx.beginPath();
  ctx.moveTo(0, 330);
  ctx.quadraticCurveTo(150, 250, 320, 315);
  ctx.quadraticCurveTo(470, 365, 600, 300);
  ctx.lineTo(600, 440);
  ctx.lineTo(0, 440);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.hill2;
  ctx.beginPath();
  ctx.moveTo(0, 385);
  ctx.quadraticCurveTo(200, 325, 400, 380);
  ctx.quadraticCurveTo(520, 405, 600, 375);
  ctx.lineTo(600, 440);
  ctx.lineTo(0, 440);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 26; i++) {
    const x = 12 + i * 23 + wobble(house.index + 3, i) * 10;
    circle(ctx, x, 428 - wobble(house.index + 7, i) * 16, 9 + wobble(house.index + 11, i) * 7, i % 2 ? p.hill2 : p.hill);
  }

  // Glass arch: radial ribs from the crown and two curved transoms.
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 6; i++) {
    const x = i * 100;
    ctx.beginPath();
    ctx.moveTo(x, 440);
    ctx.quadraticCurveTo(300 + (x - 300) * 0.55, 120, 300 + (x - 300) * 0.32, 6);
    ctx.stroke();
  }
  for (const y of [110, 225, 340]) {
    ctx.beginPath();
    ctx.moveTo(0, y + 26);
    ctx.quadraticCurveTo(300, y - 34, 600, y + 26);
    ctx.stroke();
  }
  ctx.strokeStyle = p.frame;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, PANEL_W - 10, PANEL_H - 10);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(13, 13, PANEL_W - 26, PANEL_H - 26);

  // Bunting strung under the crown.
  const bunt = ['#e4572e', '#f2c14e', '#4c9950', '#3e92cc', '#d1495b', '#7c4dbd'];
  ctx.strokeStyle = 'rgba(90,70,50,0.65)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(24, 30);
  ctx.quadraticCurveTo(300, 86, 576, 30);
  ctx.stroke();
  for (let i = 0; i < 13; i++) {
    const t = (i + 0.5) / 13;
    const x = 24 + t * 552;
    const y = 30 + Math.sin(t * Math.PI) * 30;
    ctx.beginPath();
    ctx.moveTo(x - 11, y);
    ctx.lineTo(x + 11, y);
    ctx.lineTo(x, y + 19);
    ctx.closePath();
    ctx.fillStyle = bunt[i % bunt.length];
    ctx.fill();
  }

  // Floorboards and a woven rug.
  ctx.fillStyle = p.floor;
  ctx.fillRect(10, 440, PANEL_W - 20, 50);
  ctx.strokeStyle = p.floorLine;
  ctx.lineWidth = 2;
  for (let x = 40; x < PANEL_W; x += 52) {
    ctx.beginPath();
    ctx.moveTo(x, 440);
    ctx.lineTo(x - 14, 490);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(10, 440);
  ctx.lineTo(PANEL_W - 10, 440);
  ctx.stroke();
  ellipse(ctx, 300, 472, 150, 17, 0, 'rgba(164,66,74,0.5)');
  ellipse(ctx, 300, 472, 118, 12, 0, 'rgba(242,193,78,0.45)');
  ellipse(ctx, 300, 472, 82, 8, 0, 'rgba(76,153,80,0.4)');

  // Three wooden shelves with brackets.
  for (const y of [196, 292, 388]) {
    ctx.fillStyle = p.wood;
    ctx.fillRect(18, y, PANEL_W - 36, 11);
    ctx.fillStyle = p.woodDark;
    ctx.fillRect(18, y + 8, PANEL_W - 36, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(18, y, PANEL_W - 36, 3);
    for (const x of [70, 300, 530]) {
      ctx.fillStyle = p.woodDark;
      ctx.beginPath();
      ctx.moveTo(x - 8, y + 11);
      ctx.lineTo(x + 8, y + 11);
      ctx.lineTo(x, y + 27);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// Draw one object, applying its overnight change on the right panel.
function drawItem(ctx, item, diff) {
  if (diff && diff.kind === 'missing') return;
  const shown = { ...item };
  let dx = 0;
  let dy = 0;
  let scale = item.s || 1;
  let flip = item.flip || 1;
  if (diff) {
    if (diff.kind === 'colour') { shown.colour = diff.colour; shown.potColour = diff.colour; }
    if (diff.kind === 'moved') { dx = diff.dx; dy = diff.dy; }
    if (diff.kind === 'size') scale *= diff.scale;
    if (diff.kind === 'flip') flip = -flip;
    if (diff.kind === 'count') shown.heads = diff.heads;
    if (diff.kind === 'label') shown.word = diff.word;
    if (diff.kind === 'clock') shown.minutes = diff.minutes;
    if (diff.kind === 'bloom') shown.open = diff.open;
  }
  ctx.save();
  ctx.translate(item.x + dx, item.y + dy);
  ctx.scale(flip * scale, scale);
  // Soft contact shadow for things that sit on a surface.
  if (['pot', 'can', 'cat', 'crate', 'bucket', 'frog', 'snail', 'mushrooms'].includes(item.kind)) {
    ellipse(ctx, 0, 2, 24, 5, 0, 'rgba(60,40,20,0.22)');
  }
  PAINTERS[item.kind](ctx, shown);
  ctx.restore();
}

function ring(ctx, x, y, r, colour, width, dash) {
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

// Draw a whole panel. view carries the game state the painter needs:
// found difference ids, the hint target and pulse phase, a wrong-click
// flash, the keyboard cursor, and floating score text.
export function drawPanel(ctx, house, side, view) {
  drawBackdrop(ctx, house);
  const byTarget = new Map();
  for (const d of house.diffs) byTarget.set(d.targetId, d);

  const sorted = house.items.slice().sort((a, b) => a.y - b.y);
  for (const item of sorted) {
    drawItem(ctx, item, side === 'right' ? byTarget.get(item.id) : null);
  }
  if (side === 'right') {
    for (const d of house.diffs) {
      if (d.kind === 'added') drawItem(ctx, d.extra, null);
    }
  }

  // Found markers ring the change on BOTH panels, so the eye can compare.
  for (const d of house.diffs) {
    if (!view.found.has(d.id)) continue;
    const x = side === 'right' && d.x2 !== undefined ? d.x2 : d.x;
    const y = side === 'right' && d.y2 !== undefined ? d.y2 : d.y;
    ring(ctx, x, y, 34, 'rgba(255,255,255,0.9)', 7);
    ring(ctx, x, y, 34, '#2e9e4f', 4);
    circle(ctx, x + 24, y - 24, 10, '#2e9e4f');
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 19.5, y - 24);
    ctx.lineTo(x + 23, y - 20.5);
    ctx.lineTo(x + 29, y - 28);
    ctx.stroke();
  }

  // Hint: a pulsing amber ring around one unfound difference.
  if (view.hintId !== null && view.hintId !== undefined) {
    const d = house.diffs[view.hintId];
    if (d && !view.found.has(d.id)) {
      const x = side === 'right' && d.x2 !== undefined ? d.x2 : d.x;
      const y = side === 'right' && d.y2 !== undefined ? d.y2 : d.y;
      const pulse = 40 + Math.sin(view.t / 160) * 7;
      ring(ctx, x, y, pulse, 'rgba(255,255,255,0.85)', 8);
      ring(ctx, x, y, pulse, '#f59e0b', 4.5, [10, 7]);
      ring(ctx, x, y, 12, '#f59e0b', 3);
    }
  }

  // Wrong click: a red X where the player guessed.
  if (view.wrong && view.wrong.side === side) {
    const { x, y } = view.wrong;
    const age = Math.min(1, (view.t - view.wrong.at) / 650);
    ctx.save();
    ctx.globalAlpha = 1 - age * 0.7;
    ctx.strokeStyle = '#e23b3b';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    const r = 15;
    ctx.beginPath();
    ctx.moveTo(x - r, y - r);
    ctx.lineTo(x + r, y + r);
    ctx.moveTo(x + r, y - r);
    ctx.lineTo(x - r, y + r);
    ctx.stroke();
    ring(ctx, x, y, 24 + age * 12, 'rgba(226,59,59,0.7)', 3);
    ctx.restore();
  }

  // Keyboard cursor: a dashed ring the arrows carry around either panel.
  if (view.cursor && view.cursor.side === side && view.cursor.visible) {
    ring(ctx, view.cursor.x, view.cursor.y, 30, 'rgba(255,255,255,0.9)', 6);
    ring(ctx, view.cursor.x, view.cursor.y, 30, '#2456c8', 3.5, [8, 6]);
    circle(ctx, view.cursor.x, view.cursor.y, 3, '#2456c8');
  }

  // Floating score text rising from a fresh find.
  for (const f of view.floaters || []) {
    if (f.side !== side) continue;
    const age = (view.t - f.at) / 1100;
    if (age < 0 || age > 1) continue;
    ctx.save();
    ctx.globalAlpha = 1 - age;
    ctx.font = 'bold 21px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(40,60,30,0.85)';
    ctx.strokeText(f.text, f.x, f.y - 44 - age * 34);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(f.text, f.x, f.y - 44 - age * 34);
    ctx.restore();
  }

  // Sparkle burst on a fresh find.
  for (const s of view.sparkles || []) {
    if (s.side !== side) continue;
    const age = (view.t - s.at) / 700;
    if (age < 0 || age > 1) continue;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + s.seed;
      const dist = 12 + age * 38;
      circle(ctx, s.x + Math.cos(a) * dist, s.y + Math.sin(a) * dist, 3.4 * (1 - age), i % 2 ? '#ffd678' : '#7ed491');
    }
  }
}
