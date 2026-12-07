// The campus furniture, drawn with the office floor's own primitives (boxes,
// flat quads and lines in the same isometric projection), so the university
// sits in the same low-poly look as every office.

const BOOK_COLORS = ['#8a3a36', '#2f5fae', '#d9a65a', '#3f7a46', '#6b46c1', '#c9a24a', '#556b7a', '#a0522d', '#1f4f5f'];
const WOOD = '#6b4226';
const SEAT_RED = '#8e3434';

/** Make the campus drawers for one office canvas. `kit` is the canvas's primitives. */
export function createCampusDrawers(kit) {
  const { ctx, box, poly, seg, dot, iso, shade } = kit;
  const scale = () => kit.scale();
  const facesCamera = (facing) => Math.sin(facing) + Math.cos(facing) > 0;

  /** A quad on a wall that runs along x (the plane y = constant). */
  const wallQuad = (x0, x1, y, z0, z1, fill, stroke = null) => poly([iso(x0, y, z0), iso(x1, y, z0), iso(x1, y, z1), iso(x0, y, z1)], fill, stroke);

  /** Text written on a wall that runs along x, starting at (x, y, z), sheared to lie in the wall. */
  function wallText(x, y, z, text, size, color, font = '700') {
    const p = iso(x, y, z);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.transform(1, 0.5, 0, 1, 0, 0);
    ctx.font = `${font} ${Math.max(5, size * scale())}px Barlow, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  function papers(x, y, z) {
    [[0, 0, 7], [0.5, 0.1, 11], [1.0, -0.05, 4]].forEach(([dx, dy, h], index) => {
      box(x + dx, y + dy, z, 0.42, 0.32, h, index === 1 ? '#efe8d6' : '#f6f3ea');
      box(x + dx + 0.02, y + dy + 0.02, z + h, 0.38, 0.28, 0.6, '#e2dccb');
    });
  }

  // ── Seats ──────────────────────────────────────────────────────────

  /** A chair back on the side away from where the sitter faces. */
  function chairBack(x, y, z, facing, color, height = 18) {
    const bx = x - Math.cos(facing) * 0.32;
    const by = y - Math.sin(facing) * 0.32;
    const alongX = Math.abs(Math.sin(facing)) > 0.5;
    if (alongX) box(bx - 0.32, by - 0.05, z + 16, 0.64, 0.1, height, color);
    else box(bx - 0.05, by - 0.32, z + 16, 0.1, 0.64, height, color);
  }

  function chairBase(x, y, z, color, legs = '#3a3530', seatZ = 14) {
    for (const [dx, dy] of [[-0.25, -0.25], [0.2, -0.25], [-0.25, 0.2], [0.2, 0.2]]) box(x + dx, y + dy, z, 0.06, 0.06, seatZ, legs);
    box(x - 0.3, y - 0.3, z + seatZ, 0.6, 0.6, 3, color);
  }

  const SEATS = {
    tablet(entry, occupied, part) {
      const { x, y } = entry;
      const z = entry.seat.z;
      if (part === 'back') {
        box(x + 0.1, y + 0.72, z + 15, 0.7, 0.1, 20, shade(SEAT_RED, -0.15));
        box(x + 0.1, y + 0.8, z + 15, 0.7, 0.04, 20, WOOD);
        return;
      }
      box(x + 0.4, y + 0.4, z, 0.1, 0.1, 13, '#3a3530');
      box(x + 0.1, y + 0.15, z + 13, 0.7, 0.62, 3, SEAT_RED);
      box(x + 0.86, y + 0.45, z + 13, 0.05, 0.05, 11, '#3a3530');
      box(x + 0.62, y - 0.05, z + 24, 0.36, 0.6, 1.4, '#d8c39a');
      if (!occupied) return;
      if ((entry.column + entry.row) % 4 === 0) {
        box(x + 0.66, y + 0.02, z + 25.4, 0.28, 0.38, 0.8, '#3a3f47');
        poly([iso(x + 0.66, y + 0.02, z + 26.2), iso(x + 0.94, y + 0.02, z + 26.2), iso(x + 0.94, y + 0.02, z + 33), iso(x + 0.66, y + 0.02, z + 33)], '#9fc4e0', '#3a3f47');
      } else box(x + 0.66, y + 0.04, z + 25.4, 0.28, 0.4, 0.8, '#f6f3ea');
    },
    reading(entry, occupied, part) {
      const { x, y, z } = entry.seat;
      if (part === 'back') return chairBack(x, y, z, entry.facing, shade(WOOD, -0.1));
      chairBase(x, y, z, WOOD);
    },
    club(entry, occupied, part) {
      const { x, y, z } = entry.seat;
      const color = ['#d9534f', '#4aa3d9', '#e9b949', '#59a85a'][entry.column % 4];
      if (part === 'back') return chairBack(x, y, z, entry.facing, shade(color, -0.1));
      chairBase(x, y, z, color, '#9aa3ad');
    },
    stool(entry, occupied, part) {
      if (part === 'back') return;
      const { x, y, z } = entry.seat;
      box(x - 0.05, y - 0.05, z, 0.1, 0.1, 20, '#9aa3ad');
      box(x - 0.25, y - 0.25, z + 2, 0.5, 0.5, 1, '#9aa3ad');
      box(x - 0.28, y - 0.28, z + 20, 0.56, 0.56, 3, '#2b2f36');
    },
    carrel(entry, occupied, part) {
      const { x, y } = entry;
      const { x: sx, y: sy, z } = entry.seat;
      if (part === 'back') return chairBack(sx, sy, z, entry.facing, shade('#3f5f4f', -0.1));
      box(x, y, 0, 1.6, 0.9, 26, shade(WOOD, -0.1));
      box(x - 0.02, y - 0.02, 26, 1.64, 0.94, 2.5, '#8a5a34');
      box(x, y, 28.5, 1.6, 0.08, 32, '#7a5232');
      box(x, y, 28.5, 0.08, 0.9, 32, '#86603e');
      box(x + 1.52, y, 28.5, 0.08, 0.9, 32, '#86603e');
      box(x + 0.1, y + 0.08, 48, 1.4, 0.3, 1.5, '#7a5232');
      for (let book = 0; book < 5; book += 1) box(x + 0.15 + book * 0.2, y + 0.1, 49.5, 0.14, 0.24, 8 + (book % 3) * 2, BOOK_COLORS[(book + entry.column) % BOOK_COLORS.length]);
      if (occupied) {
        box(x + 0.45, y + 0.45, 28.5, 0.36, 0.3, 0.8, '#f6f3ea');
        box(x + 0.82, y + 0.45, 28.5, 0.36, 0.3, 0.8, '#efe8d6');
      }
      chairBase(sx, sy, z, '#3f5f4f');
    },
    bench(entry, occupied, part) {
      const { x, y } = entry;
      if (part === 'back') return;
      for (const dx of [0.1, 1.6]) box(x + dx, y + 0.1, 0, 0.1, 0.5, 12, '#2b2f36');
      for (let slat = 0; slat < 3; slat += 1) box(x, y + 0.08 + slat * 0.2, 12, 1.8, 0.16, 2, '#9c6b3e');
      box(x, y, 16, 1.8, 0.1, 6, '#8a5a34');
      box(x, y, 24, 1.8, 0.1, 6, '#8a5a34');
      for (const dx of [0.1, 1.6]) box(x + dx, y, 12, 0.1, 0.1, 20, '#2b2f36');
    },
  };

  /** Draw a seat's base or its back. The back is drawn after the sitter when it is on the camera's side. */
  function seat(entry, occupied, part = 'base') {
    SEATS[entry.style]?.(entry, occupied, part);
  }
  const backInFront = (entry) => !facesCamera(entry.facing);

  // ── Furniture ──────────────────────────────────────────────────────

  function riser(entry) {
    box(entry.x, entry.y, 0, entry.w, entry.d, entry.h, '#a87c50');
    box(entry.x, entry.y, entry.h - 0.2, entry.w, 0.12, 0.4, '#d8b27c');
    seg(iso(entry.x, entry.y, entry.h), iso(entry.x + entry.w, entry.y, entry.h), '#5a3d24', 1.4);
  }

  function stack(entry) {
    const { x, y, w, d } = entry;
    const h = entry.h ?? 100;
    box(x, y, 0, w, d, h, '#5e3f26');
    const front = y + d;
    const rows = Math.floor((h - 8) / 24);
    for (let row = 0; row < rows; row += 1) {
      const z = 6 + row * 24;
      wallQuad(x + 0.06, x + w - 0.06, front + 0.001, z - 1, z + 20, '#3c2716');
      let bx = x + 0.1;
      let book = 0;
      while (bx < x + w - 0.16) {
        const bw = 0.12 + ((book * 7 + row * 3 + Math.round(x * 10)) % 4) * 0.025;
        const bh = 13 + ((book * 5 + row * 11) % 6);
        wallQuad(bx, Math.min(x + w - 0.08, bx + bw), front + 0.002, z, z + bh, BOOK_COLORS[(book * 3 + row * 2 + Math.round(x)) % BOOK_COLORS.length]);
        bx += bw + 0.015;
        book += 1;
      }
    }
    box(x - 0.04, y - 0.04, h, w + 0.08, d + 0.08, 3, '#4a311d');
  }

  function bankerLamp(x, y, z) {
    box(x - 0.12, y - 0.1, z, 0.24, 0.2, 1.5, '#b08d3c');
    box(x - 0.02, y - 0.02, z + 1.5, 0.04, 0.04, 8, '#b08d3c');
    box(x - 0.32, y - 0.14, z + 9, 0.64, 0.28, 4, '#1f6b3a');
    box(x - 0.3, y - 0.12, z + 13, 0.6, 0.24, 1, '#2f8f52');
    const glow = iso(x, y + 0.3, z);
    ctx.fillStyle = 'rgba(255,226,150,0.22)';
    ctx.beginPath();
    ctx.ellipse(glow.x, glow.y, 22 * scale(), 10 * scale(), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function readingTable(entry) {
    const { x, y, w, d } = entry;
    for (const [dx, dy] of [[0.1, 0.1], [w - 0.22, 0.1], [0.1, d - 0.22], [w - 0.22, d - 0.22]]) box(x + dx, y + dy, 0, 0.12, 0.12, 27, '#4a2f1d');
    box(x, y, 27, w, d, 3.5, '#6b4226');
    if (entry.lamp) bankerLamp(x + w, y + d / 2, 30.5);
    if (entry.books) {
      box(x + 0.25, y + 0.2, 30.5, 0.5, 0.35, 2.4, '#2f5fae');
      box(x + 0.3, y + 0.24, 32.9, 0.42, 0.3, 2, '#8a3a36');
      box(x + 0.5, y + 0.85, 30.5, 0.55, 0.38, 0.8, '#f6f3ea');
    }
  }

  function labRow(entry) {
    const { x, y, w, d } = entry;
    box(x, y, 0, w, d, 30, '#e3e7ea');
    box(x + 0.1, y + d, 4, w - 0.2, 0.02, 22, '#c9d0d6');
    box(x - 0.04, y - 0.04, 30, w + 0.08, d + 0.08, 2.5, '#2b2f36');
    if (entry.gear) {
      box(x + 0.3, y + 0.3, 32.5, 0.5, 0.4, 2, '#2b2f36');
      box(x + 0.5, y + 0.35, 34.5, 0.12, 0.12, 14, '#3a3f47');
      box(x + 0.42, y + 0.55, 44, 0.28, 0.22, 4, '#3a3f47');
    } else {
      box(x + 0.3, y + 0.5, 32.5, 0.55, 0.4, 0.8, '#3a3f47');
      poly([iso(x + 0.3, y + 0.5, 33.3), iso(x + 0.85, y + 0.5, 33.3), iso(x + 0.85, y + 0.5, 41), iso(x + 0.3, y + 0.5, 41)], '#9fc4e0', '#3a3f47');
    }
    for (let flask = 0; flask < 3; flask += 1) box(x + 1.1 + flask * 0.28, y + 0.35, 32.5, 0.16, 0.16, 7 + (flask % 2) * 3, ['#7fd0ff', '#59d37a', '#e9b949'][flask]);
  }

  function lectern(entry) {
    const { x, y, w, d } = entry;
    box(x, y, 0, w, d, 34, WOOD);
    box(x - 0.05, y - 0.05, 34, w + 0.1, d + 0.1, 3, '#4a2f1d');
    dot(iso(x + w / 2, y + d, 20), 4, '#c9a24a');
    box(x + 0.2, y + 0.2, 37, 0.04, 0.04, 9, '#2b2f36');
    dot(iso(x + 0.22, y + 0.22, 47), 1.6, '#2b2f36');
    box(x + 0.4, y + 0.2, 37, 0.42, 0.32, 0.8, '#f6f3ea');
  }

  function blackboard(entry) {
    const { x, y, w } = entry;
    wallQuad(x - 0.15, x + w + 0.15, y, 30, 114, '#7a5232');
    wallQuad(x, x + w, y + 0.01, 34, 110, '#2f4a3b');
    box(x, y, 30, w, 0.25, 2, '#8a5a34');
    for (let stick = 0; stick < 3; stick += 1) box(x + 1 + stick * 0.4, y + 0.05, 32, 0.25, 0.06, 1, '#f4f1e6');
    box(x + w - 1.4, y + 0.04, 32, 0.6, 0.15, 2, '#4a4f58');
    const chalk = 'rgba(240,244,236,0.88)';
    wallText(x + 0.4, y + 0.02, 100, 'F = ma', 13, chalk, 'italic 600');
    wallText(x + 0.4, y + 0.02, 84, '∫ f(x) dx = F(b) − F(a)', 10, chalk, 'italic 500');
    wallText(x + 0.4, y + 0.02, 70, 'Δx · Δp ≥ ħ/2', 10, chalk, 'italic 500');
    wallText(x + w * 0.62, y + 0.02, 100, 'Midterm: Oct 14', 9, 'rgba(255,214,140,0.9)', '600');
    // A sine curve, axes, and a boxed result.
    const ox = x + w * 0.42;
    seg(iso(ox, y + 0.02, 44), iso(ox, y + 0.02, 98), chalk, 1);
    seg(iso(ox, y + 0.02, 70), iso(ox + 3.4, y + 0.02, 70), chalk, 1);
    ctx.strokeStyle = chalk;
    ctx.lineWidth = Math.max(0.8, 1.3 * scale());
    ctx.beginPath();
    for (let step = 0; step <= 30; step += 1) {
      const u = step / 30;
      const p = iso(ox + u * 3.2, y + 0.02, 70 + Math.sin(u * Math.PI * 3) * 18 * (1 - u * 0.5));
      if (step === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    wallQuad(x + w * 0.62, x + w * 0.62 + 3, y + 0.02, 52, 74, 'rgba(0,0,0,0)', chalk);
    wallText(x + w * 0.62 + 0.25, y + 0.02, 58, 'E = mc²', 12, chalk, 'italic 600');
    wallQuad(x + 0.3, x + 2.4, y + 0.02, 40, 48, 'rgba(255,255,255,0.08)');
  }

  function projScreen(entry) {
    const { x, y, w } = entry;
    box(x - 0.2, y, 150, w + 0.4, 0.3, 6, '#3a3f47');
    wallQuad(x, x + w, y + 0.01, 64, 148, '#f4f6f8', '#aab2bb');
    wallQuad(x + 0.3, x + w - 0.3, y + 0.02, 126, 140, '#2f5fae');
    wallText(x + 0.45, y + 0.03, 129, 'Week 6: Waves', 8, '#ffffff', '700');
    for (let line = 0; line < 3; line += 1) wallQuad(x + 0.5, x + 0.5 + 2.2 - line * 0.4, y + 0.02, 112 - line * 10, 115 - line * 10, '#9aa7b3');
    for (let bar = 0; bar < 4; bar += 1) wallQuad(x + 3.2 + bar * 0.5, x + 3.55 + bar * 0.5, y + 0.02, 74, 84 + bar * 7, ['#e24b4b', '#e9b949', '#59a85a', '#2f6bd8'][bar]);
  }

  function sign(entry) {
    const { x, y, w } = entry;
    const height = entry.small ? 10 : 16;
    wallQuad(x, x + w, y, entry.z - height, entry.z, entry.small ? '#2f3e5c' : '#3a2a1c', '#c9a24a');
    wallText(x + 0.3, y + 0.01, entry.z - height * 0.25, entry.text, entry.small ? 7 : 12, '#f2e3b8');
  }

  function noticeboard(entry) {
    const { x, y, w } = entry;
    const [z0, z1] = entry.tall ? [48, 108] : [22, 64];
    wallQuad(x - 0.1, x + w + 0.1, y, z0 - 3, z1 + 3, '#7a5232');
    wallQuad(x, x + w, y + 0.01, z0, z1, '#c49a62');
    const flyers = ['#f7f3e6', '#ffd966', '#9fd3f0', '#f4a6a6', '#b8e0a8', '#ffffff', '#f7c7e6'];
    for (let flyer = 0; flyer < Math.floor(w * 2.2); flyer += 1) {
      const fx = x + 0.15 + (flyer * 0.47) % (w - 0.6);
      const fz = z0 + 4 + ((flyer * 13) % Math.max(4, (z1 - z0) - 20));
      const tilt = ((flyer * 5) % 5 - 2) * 0.6;
      poly([iso(fx, y + 0.02, fz + tilt), iso(fx + 0.42, y + 0.02, fz - tilt), iso(fx + 0.42, y + 0.02, fz + 14 - tilt), iso(fx, y + 0.02, fz + 14 + tilt)], flyers[flyer % flyers.length]);
      seg(iso(fx + 0.08, y + 0.03, fz + 9), iso(fx + 0.34, y + 0.03, fz + 9), '#7a7f88', 0.6);
      seg(iso(fx + 0.08, y + 0.03, fz + 6), iso(fx + 0.28, y + 0.03, fz + 6), '#7a7f88', 0.6);
      dot(iso(fx + 0.21, y + 0.03, fz + 13), 1.3, ['#e24b4b', '#2f6bd8', '#59a85a'][flyer % 3]);
    }
  }

  function posters(entry) {
    const { x, y } = entry;
    const designs = [['#2f3e5c', '#e9b949', 'DEBATE'], ['#8e3434', '#f4f1e6', 'FILM'], ['#2e5e4e', '#ffd966', 'CHESS']];
    designs.forEach(([back, front, text], index) => {
      const px = x + index * 1.6;
      wallQuad(px, px + 1.2, y, 26, 66, back, '#1b2433');
      dot(iso(px + 0.6, y + 0.01, 50), 6, front);
      wallText(px + 0.12, y + 0.01, 31, text, 6, front);
    });
  }

  function tree(entry) {
    const { x, y } = entry;
    const size = entry.big ? 2.2 : 1;
    if (!entry.big) {
      box(x, y, 0, 0.9, 0.9, 14, '#8a6a4a');
      box(x + 0.05, y + 0.05, 14, 0.8, 0.8, 1, '#4a3a2a');
    }
    box(x + 0.4, y + 0.4, entry.big ? 0 : 15, 0.1 * size, 0.1 * size, 44 * size, '#6b4a2e');
    const base = iso(x + 0.45, y + 0.45, 64 * size);
    for (const [dx, dy, r, color] of [[0, 0, 17, '#3f7a46'], [-9, 5, 12, '#4f8f52'], [9, 4, 12, '#356b3d'], [0, -10, 12, '#5aa064'], [-5, 9, 9, '#3f7a46']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(base.x + dx * scale() * size, base.y + dy * scale() * size, r * scale() * size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function roundTable(entry) {
    const cx = entry.x + entry.w / 2;
    const cy = entry.y + entry.d / 2;
    const r = entry.w / 2;
    box(cx - 0.12, cy - 0.12, 0, 0.24, 0.24, 26, '#4a4f58');
    const ring = (z, radius) => Array.from({ length: 20 }, (_, step) => iso(cx + Math.cos(step / 20 * Math.PI * 2) * radius, cy + Math.sin(step / 20 * Math.PI * 2) * radius, z));
    poly(ring(26, r), '#8a5a34');
    poly(ring(29, r), '#b07a48');
    box(cx - 0.5, cy - 0.5, 29, 1, 1, 0.8, '#f4f1e6');
    for (let square = 0; square < 4; square += 1) box(cx - 0.5 + (square % 2) * 0.5, cy - 0.5 + Math.floor(square / 2) * 0.5, 29.8, 0.5, 0.5, 0.2, square % 3 === 0 ? '#2b2f36' : '#f4f1e6');
    box(cx + 0.7, cy - 0.3, 29, 0.25, 0.25, 6, '#e24b4b');
  }

  function profDesk(entry) {
    const { x, y, w, d } = entry;
    box(x, y, 0, w, d, 26, shade(WOOD, -0.05));
    box(x + 0.15, y + d, 4, 0.9, 0.02, 18, shade(WOOD, 0.1));
    box(x + w - 1.05, y + d, 4, 0.9, 0.02, 18, shade(WOOD, 0.1));
    box(x - 0.05, y - 0.05, 26, w + 0.1, d + 0.1, 3, '#4a2f1d');
    papers(x + 0.2, y + 0.3, 29);
    box(x + 1.8, y + 0.2, 29, 0.5, 0.36, 2.4, '#2f5fae');
    box(x + 1.85, y + 0.24, 31.4, 0.42, 0.3, 2.4, '#3f7a46');
    bankerLamp(x + w - 0.3, y + 0.4, 29);
    box(x + 1.4, y + 0.75, 29, 0.18, 0.18, 4, '#f4f1e6');
  }

  function visitorChair(entry) {
    chairBase(entry.x, entry.y, 0, '#5a6b7a');
    chairBack(entry.x, entry.y, 0, entry.facing, '#4a5a68');
  }

  /** The view through a campus window: a lawn and trees, darker at night. */
  function lawn(corners, along, start, end, light) {
    const dark = (color) => shade(color, -0.65 * light.night);
    const lawnTop = along(start).y - 18 * scale();
    ctx.fillStyle = dark('#7cb35a');
    ctx.fillRect(Math.min(corners[0].x, corners[1].x) - 4, Math.min(lawnTop, along(end).y - 18 * scale()), Math.abs(corners[1].x - corners[0].x) + 8, 400);
    for (let index = 0; index < (end - start) * 1.2; index += 1) {
      const base = along(start + 0.4 + index * 0.83);
      const lift = (8 + (index * 5) % 9) * scale();
      const r = (12 + (index * 7) % 8) * scale();
      ctx.fillStyle = dark('#5a3d24');
      ctx.fillRect(base.x - 1.5 * scale(), base.y - lift - 20 * scale(), 3 * scale(), 24 * scale());
      ctx.fillStyle = dark(['#3f7a46', '#4f8f52', '#356b3d'][index % 3]);
      ctx.beginPath();
      ctx.arc(base.x, base.y - lift - 22 * scale() - r * 0.6, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return {
    seat, backInFront, papers, lawn,
    items: {
      riser, stack, readingtable: readingTable, labrow: labRow, lectern, blackboard, projscreen: projScreen, sign,
      noticeboard, posters, tree,
      bench: (entry) => SEATS.bench(entry, false, 'base'),
      kerb: (entry) => box(entry.x, entry.y, 0, entry.w, entry.d, 6, '#b9ae98'), roundtable: roundTable, profdesk: profDesk, visitorchair: visitorChair,
    },
  };
}
