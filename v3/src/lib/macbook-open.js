import * as THREE from 'three';

/*!
 * macbook-open.js  v1.0.0
 * A photoreal, real-time 3D laptop opening animation packaged as a drop-in Web Component.
 *
 *   <script src="macbook-open.js"></script>
 *   <macbook-open screen="/img/your-screenshot.png"></macbook-open>
 *
 * - No build step, no dependencies to install. three.js is loaded on demand from jsDelivr
 *   (or set window.MACBOOK_THREE = THREE before this script to use your own copy).
 * - Works in plain HTML, React, Next.js, Vue, Svelte, Webflow, WordPress, Framer embeds…
 * - Real-world proportions (14" pro laptop, in centimetres), PBR aluminium, studio HDR lighting,
 *   glass reflections, backlit keyboard, soft shadows. Renders only while something moves.
 *
 * See README.md for every attribute, method and event.
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !('customElements' in window)) return;
  if (customElements.get('macbook-open')) return;

  /* ------------------------------------------------------------------ loader */
  function loadThree() { return Promise.resolve(THREE); }

  /* ------------------------------------------------------------------ math */
  var DEG = Math.PI / 180;
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeInOutSine(t) { return -(Math.cos(Math.PI * t) - 1) / 2; }

  /* ------------------------------------------------------------------ real-world dimensions (cm) */
  var W = 31.26, D = 22.12;                 // footprint of a 14" pro laptop
  var BASE_H = 0.95, LID_T = 0.55;          // base + lid ≈ 1.5 cm closed
  var CORNER = 1.05;                        // plan-view corner radius
  var FEET = 0.08;                          // rubber feet lift
  var LID_GAP = 0.09;                       // gasket gap when closed
  var HINGE_R = 0.34, HINGE_Y = BASE_H + 0.33;
  var PIVOT_Y = BASE_H + LID_GAP + LID_T / 2;
  var PIVOT_Z = -D / 2 + HINGE_R;
  var LID_Z0 = 0.40;                        // lid starts this far in front of the hinge axis
  var LID_D = D - HINGE_R - LID_Z0;
  var SCREEN_ASPECT = 3024 / 1964;
  var GLASS_INSET = 0.1, BEZEL = 0.40;
  var SCREEN_W = W - 2 * GLASS_INSET - 2 * BEZEL;
  var SCREEN_H = SCREEN_W / SCREEN_ASPECT;
  var SCREEN_TOP_Z = LID_Z0 + LID_D - GLASS_INSET - BEZEL;
  var NOTCH_W = 3.1, NOTCH_H = 0.76;

  // keyboard
  var KU = 1.82, KR = 1.76, KGAP = 0.26, KEY_H = 0.055;
  var KB_W = 14.5 * KU, KB_D = 6 * KR;
  var KB_BACK = -D / 2 + 1.45;
  var TP_W = 14.6, TP_D = 8.55;
  var TP_Z = KB_BACK + KB_D + 0.78 + TP_D / 2;
  var GR_W = 1.45, GR_X = (KB_W / 2 + 0.25 + W / 2) / 2 + 0.05;

  var FINISHES = {
    'silver':      { color: 0xd6d8db, metalness: 1.0, roughness: 0.34, hinge: 0x1a1b1d, key: 0x0d0d0f },
    'space-gray':  { color: 0x86888c, metalness: 1.0, roughness: 0.36, hinge: 0x161719, key: 0x0b0b0c },
    'space-black': { color: 0x2c2d30, metalness: 0.85, roughness: 0.40, hinge: 0x111213, key: 0x09090a },
    'midnight':    { color: 0x2a3140, metalness: 0.85, roughness: 0.38, hinge: 0x101318, key: 0x0a0b0d },
    'gold':        { color: 0xe6d3b8, metalness: 1.0, roughness: 0.34, hinge: 0x1a1918, key: 0x0d0d0f },
    'champagne':   { color: 0xd9cfbb, metalness: 0.92, roughness: 0.42, hinge: 0x241c14, key: 0x1b150f }
  };

  // Camera views: azimuth / elevation in degrees. Distance and target are solved every frame
  // so the laptop is always perfectly framed, whatever the element's aspect ratio.
  var VIEW_END   = { az: -3,  el: 9 };
  var VIEW_START = { az: -28, el: 30 };
  var VIEW_ANGLE = { az: -34, el: 16 };
  var VIEWS = {
    'dynamic':       { a: VIEW_START, b: VIEW_END },
    'dynamic-angle': { a: VIEW_START, b: VIEW_ANGLE },
    'front':         { a: VIEW_END, b: VIEW_END },
    'angle':         { a: VIEW_ANGLE, b: VIEW_ANGLE }
  };

  /* ------------------------------------------------------------------ geometry builders */

  // Rounded slab: rounded-rect footprint (w × d, corner r) of height h, with circular
  // edge fillets eb (bottom) and et (top). Built analytically so normals are perfect —
  // that is what makes metal edges catch light like the real thing.
  function slab(T, w, d, h, r, eb, et, cornerSeg, edgeSeg) {
    cornerSeg = cornerSeg || 10; edgeSeg = edgeSeg || 5;
    var outline = [], hw = w / 2 - r, hd = d / 2 - r;
    var cs = [[hw, hd], [-hw, hd], [-hw, -hd], [hw, -hd]];
    for (var c = 0; c < 4; c++) {
      for (var i = 0; i <= cornerSeg; i++) {
        var a = (c + i / cornerSeg) * Math.PI / 2, nx = Math.cos(a), nz = Math.sin(a);
        outline.push([cs[c][0] + nx * r, cs[c][1] + nz * r, nx, nz]);
      }
    }
    var prof = [], k, p;
    for (k = 0; k <= edgeSeg; k++) { p = -Math.PI / 2 + (k / edgeSeg) * Math.PI / 2; prof.push([eb * (1 - Math.cos(p)), eb + eb * Math.sin(p), Math.cos(p), Math.sin(p)]); }
    for (k = 0; k <= edgeSeg; k++) { p = (k / edgeSeg) * Math.PI / 2; prof.push([et * (1 - Math.cos(p)), h - et + et * Math.sin(p), Math.cos(p), Math.sin(p)]); }

    var pos = [], nor = [], uv = [], idx = [], N = outline.length, M = prof.length, j, m;
    for (m = 0; m < M; m++) {
      var pr = prof[m];
      for (j = 0; j < N; j++) {
        var o = outline[j];
        pos.push(o[0] - o[2] * pr[0], pr[1], o[1] - o[3] * pr[0]);
        nor.push(o[2] * pr[2], pr[3], o[3] * pr[2]);
        uv.push(j / N, pr[1] / h);
      }
    }
    for (m = 0; m < M - 1; m++) {
      for (j = 0; j < N; j++) {
        var j2 = (j + 1) % N, A = m * N + j, B = m * N + j2, C = (m + 1) * N + j2, Dd = (m + 1) * N + j;
        idx.push(A, C, B, A, Dd, C);
      }
    }
    function cap(y, ins, up) {
      var base = pos.length / 3, ny = up ? 1 : -1;
      pos.push(0, y, 0); nor.push(0, ny, 0); uv.push(0.5, 0.5);
      for (var q = 0; q < N; q++) {
        var o2 = outline[q], px = o2[0] - o2[2] * ins, pz = o2[1] - o2[3] * ins;
        pos.push(px, y, pz); nor.push(0, ny, 0); uv.push(px / w + 0.5, pz / d + 0.5);
      }
      for (q = 0; q < N; q++) {
        var a1 = base + 1 + q, b1 = base + 1 + (q + 1) % N;
        if (up) idx.push(base, b1, a1); else idx.push(base, a1, b1);
      }
    }
    cap(h, et, true);
    cap(0, eb, false);
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }

  function mergeGeos(T, geos) {
    var pos = [], nor = [], uv = [], idx = [], off = 0;
    geos.forEach(function (g) {
      var P = g.attributes.position.array, Nn = g.attributes.normal.array, U = g.attributes.uv.array, I = g.index.array, i;
      for (i = 0; i < P.length; i++) { pos.push(P[i]); nor.push(Nn[i]); }
      for (i = 0; i < U.length; i++) uv.push(U[i]);
      for (i = 0; i < I.length; i++) idx.push(I[i] + off);
      off += P.length / 3;
    });
    var out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    out.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    out.setIndex(idx);
    return out;
  }

  function rrShape(T, w, h, rTop, rBot) {
    var s = new T.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + rBot, y);
    s.lineTo(x + w - rBot, y);
    if (rBot) s.absarc(x + w - rBot, y + rBot, rBot, -Math.PI / 2, 0, false);
    s.lineTo(x + w, y + h - rTop);
    if (rTop) s.absarc(x + w - rTop, y + h - rTop, rTop, 0, Math.PI / 2, false);
    s.lineTo(x + rTop, y + h);
    if (rTop) s.absarc(x + rTop, y + h - rTop, rTop, Math.PI / 2, Math.PI, false);
    s.lineTo(x, y + rBot);
    if (rBot) s.absarc(x + rBot, y + rBot, rBot, Math.PI, Math.PI * 1.5, false);
    return s;
  }

  // Flat rounded-rect lying in XZ. faceUp → normal +y (shape top = back, -z).
  // !faceUp → normal -y (shape top = +z). UVs normalised 0..1.
  function rrGeo(T, w, h, r, faceUp, rTop, rBot) {
    if (rTop === undefined) rTop = r;
    if (rBot === undefined) rBot = r;
    var g = new T.ShapeGeometry(rrShape(T, w, h, rTop, rBot), 12);
    var p = g.attributes.position, uv = g.attributes.uv;
    for (var i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
    g.rotateX(faceUp ? -Math.PI / 2 : Math.PI / 2);
    return g;
  }

  /* ------------------------------------------------------------------ procedural textures */

  function canvasEl(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  function roundRectPath(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }

  var FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "Segoe UI", Roboto, Arial, sans-serif';

  // Default screen content: an original abstract wallpaper with a minimal desktop UI.
  function drawWallpaper(cv) {
    var g = cv.getContext('2d'), w = cv.width, h = cv.height, i;
    var gr = g.createLinearGradient(0, 0, w * 0.35, h);
    gr.addColorStop(0, '#08113a'); gr.addColorStop(0.5, '#170c45'); gr.addColorStop(1, '#2c0a35');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    function blob(x, y, r, col, a) {
      var rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = a; g.fillStyle = rg; g.fillRect(0, 0, w, h); g.globalAlpha = 1;
    }
    g.globalCompositeOperation = 'lighter';
    blob(w * 0.16, h * 0.95, w * 0.55, '#ff3b6b', 0.55);
    blob(w * 0.60, h * 0.80, w * 0.50, '#7b34ff', 0.62);
    blob(w * 0.96, h * 0.18, w * 0.48, '#1d63ff', 0.55);
    blob(w * 0.42, h * 1.08, w * 0.36, '#ff9b3d', 0.45);
    blob(w * 0.05, h * 0.10, w * 0.30, '#2a48ff', 0.25);
    // silk ribbons
    for (i = 0; i < 90; i++) {
      var t = i / 89, s = Math.sin(t * Math.PI);
      g.beginPath();
      g.moveTo(-w * 0.05, h * (0.74 + 0.20 * t));
      g.bezierCurveTo(w * (0.28 + 0.04 * t), h * (1.02 - 0.34 * t), w * (0.56 - 0.05 * t), h * (0.10 + 0.42 * t), w * 1.05, h * (0.30 - 0.14 * t));
      var sg = g.createLinearGradient(0, 0, w, 0);
      sg.addColorStop(0, 'rgba(255,80,120,0)');
      sg.addColorStop(0.28, 'rgba(255,130,160,' + (0.04 + 0.07 * s).toFixed(3) + ')');
      sg.addColorStop(0.62, 'rgba(170,120,255,' + (0.05 + 0.06 * s).toFixed(3) + ')');
      sg.addColorStop(1, 'rgba(70,150,255,0)');
      g.strokeStyle = sg; g.lineWidth = w * (0.0025 + 0.003 * s); g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
    var vg = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.35)');
    g.fillStyle = vg; g.fillRect(0, 0, w, h);

    // menu bar
    var mb = Math.round(h * 0.0377);
    g.fillStyle = 'rgba(8,8,28,0.30)'; g.fillRect(0, 0, w, mb);
    g.fillStyle = 'rgba(255,255,255,0.93)'; g.textBaseline = 'middle';
    var x = mb * 0.95, items = ['Studio', 'File', 'Edit', 'View', 'Window', 'Help'];
    items.forEach(function (s, k) {
      g.font = (k ? '500 ' : '700 ') + Math.round(mb * 0.5) + 'px ' + FONT;
      g.fillText(s, x, mb / 2 + 1); x += g.measureText(s).width + mb * 0.9;
    });
    g.textAlign = 'right'; g.font = '500 ' + Math.round(mb * 0.5) + 'px ' + FONT;
    var rx = w - mb * 0.85; g.fillText('Tue 10:24', rx, mb / 2 + 1);
    rx -= g.measureText('Tue 10:24').width + mb * 0.8;
    // battery
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2;
    var bw = mb * 0.95, bh = mb * 0.46; roundRectPath(g, rx - bw, mb / 2 - bh / 2, bw, bh, bh * 0.28); g.stroke();
    g.fillRect(rx - bw + 3, mb / 2 - bh / 2 + 3, (bw - 6) * 0.78, bh - 6);
    g.fillRect(rx + 2, mb / 2 - bh * 0.18, 2.5, bh * 0.36);
    rx -= bw + mb * 0.75;
    // wifi
    g.lineCap = 'round'; g.lineWidth = mb * 0.075;
    for (i = 0; i < 3; i++) { g.beginPath(); g.arc(rx - mb * 0.35, mb * 0.72, mb * (0.12 + i * 0.16), -Math.PI * 0.78, -Math.PI * 0.22); g.stroke(); }
    rx -= mb * 1.3;
    // search
    g.beginPath(); g.arc(rx - mb * 0.38, mb * 0.46, mb * 0.17, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(rx - mb * 0.26, mb * 0.58); g.lineTo(rx - mb * 0.12, mb * 0.72); g.stroke();
    g.textAlign = 'left';

    // dock
    var n = 11, ic = h * 0.058, gap = ic * 0.22, dw = n * ic + (n + 1) * gap, dh = ic + gap * 2;
    var dx = (w - dw) / 2, dy = h - dh - h * 0.012;
    roundRectPath(g, dx, dy, dw, dh, dh * 0.3);
    g.fillStyle = 'rgba(255,255,255,0.16)'; g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 1.5; g.stroke();
    var cols = [['#3aa0ff', '#1450ff'], ['#ffffff', '#d9dde5'], ['#38e07b', '#0fa956'], ['#ffd34d', '#ff9f1a'], ['#ff6b8b', '#ff2d55'],
      ['#b78bff', '#7b42ff'], ['#5ee7f5', '#1aa9d6'], ['#2e2f36', '#0d0e12'], ['#ff8a3d', '#ff5a1f'], ['#9ea3ad', '#646a75'], ['#56c1ff', '#2a7bff']];
    for (i = 0; i < n; i++) {
      var ix = dx + gap + i * (ic + gap), iy = dy + gap;
      var lg = g.createLinearGradient(0, iy, 0, iy + ic);
      lg.addColorStop(0, cols[i][0]); lg.addColorStop(1, cols[i][1]);
      roundRectPath(g, ix, iy, ic, ic, ic * 0.23); g.fillStyle = lg; g.fill();
      // simple glyphs
      g.fillStyle = i === 1 ? 'rgba(30,40,60,0.85)' : 'rgba(255,255,255,0.92)';
      var cx = ix + ic / 2, cy = iy + ic / 2;
      g.beginPath();
      switch (i % 5) {
        case 0: g.arc(cx, cy, ic * 0.24, 0, Math.PI * 2); break;
        case 1: roundRectPath(g, cx - ic * 0.25, cy - ic * 0.18, ic * 0.5, ic * 0.36, ic * 0.06); break;
        case 2: g.moveTo(cx - ic * 0.2, cy + ic * 0.22); g.lineTo(cx, cy - ic * 0.24); g.lineTo(cx + ic * 0.2, cy + ic * 0.22); g.closePath(); break;
        case 3: g.arc(cx, cy, ic * 0.26, 0.25 * Math.PI, 1.75 * Math.PI); g.lineTo(cx, cy); g.closePath(); break;
        default: roundRectPath(g, cx - ic * 0.07, cy - ic * 0.26, ic * 0.14, ic * 0.52, ic * 0.07);
      }
      g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,0.8)';
    for (i = 0; i < 4; i++) { g.beginPath(); g.arc(dx + gap + [0, 1, 2, 4][i] * (ic + gap) + ic / 2, dy + dh - gap * 0.45, 2.5, 0, Math.PI * 2); g.fill(); }
  }

  function grilleCanvas() {
    var S = 72, c = canvasEl(Math.round(GR_W * S), Math.round(KB_D * S)), g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#fff';
    var pitch = 0.12 * S, rad = 0.043 * S, row = 0;
    for (var y = pitch * 0.6; y < c.height - pitch * 0.4; y += pitch * 0.866, row++) {
      for (var x = pitch * 0.6 + (row % 2 ? pitch / 2 : 0); x < c.width - pitch * 0.4; x += pitch) {
        g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
      }
    }
    return c;
  }

  function contactShadowCanvas() {
    var c = canvasEl(512, 400), g = c.getContext('2d');
    var PW = W + 12, PD = D + 12, sx = c.width / PW, sy = c.height / PD, OFF = 2000;
    function shadow(inset, blur, alpha) {
      g.save();
      g.shadowColor = 'rgba(0,0,0,' + alpha + ')'; g.shadowBlur = blur; g.shadowOffsetX = OFF;
      g.fillStyle = '#000';
      var x = (6 + inset) * sx - OFF, y = (6 + inset) * sy, w = (W - 2 * inset) * sx, h = (D - 2 * inset) * sy;
      roundRectPath(g, x, y, w, h, CORNER * sx); g.fill();
      g.restore();
    }
    shadow(-0.6, 46, 0.55);
    shadow(0.2, 16, 0.75);
    shadow(0.8, 6, 0.6);
    return c;
  }

  // Key legends. Coordinates in cm on the keyboard plane; canvas top = back of the laptop.
  function legendCanvas(keys) {
    var S = 80, c = canvasEl(Math.ceil(KB_W * S), Math.ceil(KB_D * S)), g = c.getContext('2d');
    var L = -KB_W / 2;
    g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.textBaseline = 'middle';
    function font(sz, wt) { g.font = (wt || 400) + ' ' + Math.round(sz * S) + 'px ' + FONT; }
    keys.forEach(function (k) {
      var x = (k.x0 - L) * S, y = (k.z0 - KB_BACK) * S, w = k.w * S, h = k.d * S, pad = 0.16 * S, parts;
      switch (k.kind) {
        case 'c': font(0.36, 400); g.textAlign = 'center'; g.fillText(k.label, x + w / 2, y + h / 2); break;
        case 'd': parts = k.label.split('\n'); font(0.25, 400); g.textAlign = 'center';
          g.fillText(parts[0], x + w / 2, y + h * 0.32); g.fillText(parts[1], x + w / 2, y + h * 0.70); break;
        case 'f': font(0.2, 400); g.textAlign = 'center'; g.fillText(k.label, x + w / 2, y + h * 0.74);
          g.beginPath(); g.arc(x + w / 2, y + h * 0.36, 0.09 * S, 0, Math.PI * 2); g.lineWidth = 0.025 * S; g.stroke(); break;
        case 'l': font(0.2, 400); g.textAlign = 'left'; g.fillText(k.label, x + pad, y + h - pad * 1.25); break;
        case 'r': font(0.2, 400); g.textAlign = 'right'; g.fillText(k.label, x + w - pad, y + h - pad * 1.25); break;
        case 'm': case 'mr': parts = k.label.split('\n'); var right = k.kind === 'mr';
          font(0.26, 400); g.textAlign = right ? 'left' : 'right'; g.fillText(parts[0], right ? x + pad : x + w - pad, y + pad * 1.5);
          font(0.19, 400); g.textAlign = right ? 'right' : 'left'; g.fillText(parts[1], right ? x + w - pad : x + pad, y + h - pad * 1.25); break;
        case 'fn': font(0.2, 400); g.textAlign = 'left'; g.fillText('fn', x + pad, y + pad * 1.5);
          g.beginPath(); g.arc(x + pad + 0.1 * S, y + h - pad * 1.4, 0.1 * S, 0, Math.PI * 2); g.lineWidth = 0.02 * S; g.stroke();
          g.beginPath(); g.ellipse(x + pad + 0.1 * S, y + h - pad * 1.4, 0.045 * S, 0.1 * S, 0, 0, Math.PI * 2); g.stroke(); break;
        case 'arrow': var cx = x + w / 2, cy = y + h / 2, s = 0.09 * S, dir = k.label;
          g.beginPath();
          if (dir === 'L') { g.moveTo(cx - s, cy); g.lineTo(cx + s * 0.7, cy - s * 0.8); g.lineTo(cx + s * 0.7, cy + s * 0.8); }
          if (dir === 'R') { g.moveTo(cx + s, cy); g.lineTo(cx - s * 0.7, cy - s * 0.8); g.lineTo(cx - s * 0.7, cy + s * 0.8); }
          if (dir === 'U') { g.moveTo(cx, cy - s); g.lineTo(cx - s * 0.8, cy + s * 0.7); g.lineTo(cx + s * 0.8, cy + s * 0.7); }
          if (dir === 'D') { g.moveTo(cx, cy + s); g.lineTo(cx - s * 0.8, cy - s * 0.7); g.lineTo(cx + s * 0.8, cy - s * 0.7); }
          g.closePath(); g.fill(); break;
      }
    });
    return c;
  }

  function keyboardLayout() {
    var F = [];
    for (var i = 1; i <= 12; i++) F.push(['F' + i, 1, 'f']);
    function chars(s) { return s.split('').map(function (ch) { return [ch, 1, 'c']; }); }
    return [
      [['esc', 1.5, 'l']].concat(F, [['', 1, 'n']]),
      [['~\n`', 1, 'd'], ['!\n1', 1, 'd'], ['@\n2', 1, 'd'], ['#\n3', 1, 'd'], ['$\n4', 1, 'd'], ['%\n5', 1, 'd'], ['^\n6', 1, 'd'],
        ['&\n7', 1, 'd'], ['*\n8', 1, 'd'], ['(\n9', 1, 'd'], [')\n0', 1, 'd'], ['_\n–', 1, 'd'], ['+\n=', 1, 'd'], ['delete', 1.5, 'r']],
      [['tab', 1.5, 'l']].concat(chars('QWERTYUIOP'), [['{\n[', 1, 'd'], ['}\n]', 1, 'd'], ['|\n\\', 1, 'd']]),
      [['caps lock', 1.75, 'l']].concat(chars('ASDFGHJKL'), [[':\n;', 1, 'd'], ['"\n\'', 1, 'd'], ['return', 1.75, 'r']]),
      [['shift', 2.25, 'l']].concat(chars('ZXCVBNM'), [['<\n,', 1, 'd'], ['>\n.', 1, 'd'], ['?\n/', 1, 'd'], ['shift', 2.25, 'r']]),
      [['', 1, 'fn'], ['⌃\ncontrol', 1, 'm'], ['⌥\noption', 1, 'm'], ['⌘\ncommand', 1.25, 'm'], ['', 5, 'n'],
        ['⌘\ncommand', 1.25, 'mr'], ['⌥\noption', 1, 'mr'], ['', 3, 'arrows']]
    ];
  }

  // Studio HDR environment, generated on the GPU (no image download).
  function studioEnvironment(T, renderer) {
    var scene = new T.Scene(), R = 60;
    var sky = new T.SphereGeometry(R, 48, 24), p = sky.attributes.position, cols = new Float32Array(p.count * 3);
    for (var i = 0; i < p.count; i++) {
      var y = p.getY(i) / R, v = y >= 0 ? 0.36 + 0.42 * Math.pow(y, 0.8) : 0.36 - 0.33 * Math.pow(-y, 0.45);
      cols[i * 3] = v; cols[i * 3 + 1] = v; cols[i * 3 + 2] = v * 1.03;
    }
    sky.setAttribute('color', new T.BufferAttribute(cols, 3));
    var objs = [];
    function add(geo, mat, x, y, z) { var m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.lookAt(0, 0, 0); scene.add(m); objs.push(m); }
    add(sky, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide }), 0, 0, 0);
    function panel(w, h, I, x, y, z) { add(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(I, I, I), side: T.DoubleSide }), x, y, z); }
    panel(50, 24, 7.0, 0, 44, 4);       // overhead softbox
    panel(10, 46, 4.0, -46, 12, 12);    // left strip
    panel(10, 46, 3.0, 46, 14, -4);     // right strip
    panel(44, 14, 1.6, 0, 9, 48);       // front fill
    panel(54, 9, 3.2, 0, 26, -44);      // back rim (sweeps across the lid as it opens)
    panel(30, 6, 1.8, -20, 8, -44);     // low back accent
    var pm = new T.PMREMGenerator(renderer);
    var rt = pm.fromScene(scene, 0.03);
    pm.dispose();
    objs.forEach(function (o) { o.geometry.dispose(); o.material.dispose(); });
    return rt;
  }

  /* ------------------------------------------------------------------ component */
  var STYLE =
    ':host{display:block;position:relative;width:100%;aspect-ratio:16/10;contain:layout paint;-webkit-tap-highlight-color:transparent}' +
    ':host([hidden]){display:none}' +
    '.wrap{position:absolute;inset:0}' +
    'canvas{position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity .7s ease;touch-action:pan-y;outline:none}' +
    'canvas.on{opacity:1}' +
    ':host([drag]) canvas{cursor:grab} :host([drag]) canvas.grabbing{cursor:grabbing}' +
    ':host([trigger="click"]) canvas{cursor:pointer}' +
    '.fallback{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}' +
    '.fallback.hide{display:none}' +
    '::slotted(img){max-width:100%;max-height:100%;object-fit:contain}';

  var REDUCED = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  class MacbookOpen extends HTMLElement {
    static get observedAttributes() {
      return ['screen', 'color', 'exposure', 'shadow', 'notch', 'trigger', 'scroll-target', 'camera', 'zoom', 'open-angle', 'screen-fit'];
    }

    constructor() {
      super();
      var root = this.attachShadow({ mode: 'open' });
      root.innerHTML = '<style>' + STYLE + '</style><div class="wrap" part="wrap"><div class="fallback" part="fallback"><slot></slot></div></div>';
      this._wrap = root.querySelector('.wrap');
      this._fallback = root.querySelector('.fallback');
      this._p = 0; this._target = 0; this._tween = null;
      this._raf = 0; this._last = 0; this._visible = true;
      this._pp = { x: 0, y: 0 }; this._pt = { x: 0, y: 0 };
      this._yaw = 0; this._pitch = 0; this._vyaw = 0; this._vpitch = 0; this._dragging = false;
      this._screenSrc = null; this._played = false; this._wanted = null;
      var self = this;
      this.ready = new Promise(function (res) { self._resolveReady = res; });
      this._frame = this._frame.bind(this);
      this._onScroll = this._onScroll.bind(this);
      this._onPointerMove = this._onPointerMove.bind(this);
      this._onClick = this._onClick.bind(this);
      this._onEnter = this._onEnter.bind(this);
      this._onLeave = this._onLeave.bind(this);
      this._onDown = this._onDown.bind(this);
      this._onUp = this._onUp.bind(this);
    }

    /* ---------- public API ---------- */
    get progress() { return this._p; }
    set progress(v) { this._tween = null; this._p = this._target = clamp(+v || 0, 0, 1); this._invalidate(); }
    get isOpen() { return this._p >= 0.999; }
    open(opts) { this._animateTo(1, opts); }
    close(opts) { this._animateTo(0, opts); }
    toggle(opts) { var cur = this._tween ? this._tween.to : this._p; this._animateTo(cur >= 0.5 ? 0 : 1, opts); }
    replay() { this.progress = 0; var self = this; requestAnimationFrame(function () { self.open(); }); }
    /** Image/video URL, or an HTMLImageElement / HTMLVideoElement / HTMLCanvasElement. null → default wallpaper. */
    setScreen(src) { this._screenSrc = src; if (this._T) this._loadScreen(src); }
    /** Call after drawing into a canvas passed to setScreen(). */
    refreshScreen() { if (this._screenTex) { this._screenTex.needsUpdate = true; this._invalidate(); } }

    /* ---------- lifecycle ---------- */
    connectedCallback() {
      if (this._disposeTimer) { clearTimeout(this._disposeTimer); this._disposeTimer = 0; return; }
      if (this._initStarted) return;
      this._initStarted = true;
      var self = this;
      loadThree(this.getAttribute('three-src')).then(function (T) {
        if (!self.isConnected) { self._initStarted = false; return; }
        if (self._T) return;
        try { self._init(T); } catch (e) { self._fail(e); }
      }).catch(function (e) { self._fail(e); });
    }

    disconnectedCallback() {
      var self = this;
      // defer so moving the element in the DOM (or React strict-mode remounts) doesn't rebuild it
      this._disposeTimer = setTimeout(function () { self._disposeTimer = 0; self._teardown(); }, 0);
    }

    attributeChangedCallback(name) {
      if (!this._T) return;
      switch (name) {
        case 'screen': this._screenSrc = this.getAttribute('screen'); this._loadScreen(this._screenSrc); break;
        case 'screen-fit': this._fitScreen(); break;
        case 'color': this._applyFinish(); break;
        case 'exposure': this._renderer.toneMappingExposure = this._num('exposure', 1); break;
        case 'shadow': this._applyShadow(); break;
        case 'notch': this._notch.visible = this._bool('notch', true); break;
        case 'trigger': case 'scroll-target': this._bindTrigger(); break;
      }
      this._invalidate();
    }

    /* ---------- helpers ---------- */
    _num(n, d) { var v = parseFloat(this.getAttribute(n)); return isFinite(v) ? v : d; }
    _bool(n, d) { if (!this.hasAttribute(n)) return d; var v = (this.getAttribute(n) || '').toLowerCase(); return !(v === 'false' || v === '0' || v === 'off' || v === 'no'); }
    _emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail: detail, bubbles: true, composed: true })); }
    _trigger() { return (this.getAttribute('trigger') || 'visible').toLowerCase(); }

    _fail(err) {
      console.warn('[macbook-open] falling back to slotted content:', err);
      this._fallback.classList.remove('hide');
      this._emit('error', { error: err });
    }

    /* ---------- init ---------- */
    _init(T) {
      this._T = T;
      var canvas = document.createElement('canvas');
      canvas.setAttribute('part', 'canvas');
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', this.getAttribute('aria-label') || 'Laptop opening animation');
      this._wrap.appendChild(canvas);
      this._canvas = canvas;

      var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this._num('max-dpr', 2)));
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.NeutralToneMapping !== undefined ? T.NeutralToneMapping : T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = this._num('exposure', 1);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.VSMShadowMap;
      renderer.setClearColor(0x000000, 0);
      this._renderer = renderer;
      this._aniso = renderer.capabilities.getMaxAnisotropy();

      var scene = new T.Scene();
      this._scene = scene;
      this._envRT = studioEnvironment(T, renderer);
      scene.environment = this._envRT.texture;

      this._camera = new T.PerspectiveCamera(26, 1.6, 2, 600);
      this._buildModel();
      this._buildLights();

      this._legOff = new T.Color(0x7d7d80);
      this._legOn = new T.Color(0xfff4e6);

      this._screenSrc = this._screenSrc || this.getAttribute('screen');
      this._loadScreen(this._screenSrc);
      this._applyFinish();
      this._applyShadow();
      this._notch.visible = this._bool('notch', true);

      // observers
      var self = this;
      this._ro = new ResizeObserver(function () { self._resize(); });
      this._ro.observe(this);
      this._io = new IntersectionObserver(function (entries) { self._onIntersect(entries[entries.length - 1]); }, { threshold: [0, 0.3, 0.6] });
      this._io.observe(this);
      window.addEventListener('pointermove', this._onPointerMove, { passive: true });
      canvas.addEventListener('pointerdown', this._onDown);
      window.addEventListener('pointerup', this._onUp);
      window.addEventListener('pointercancel', this._onUp);
      this._bindTrigger();

      this._resize();
      if (this._wanted !== null) { var w = this._wanted; this._wanted = null; this._animateTo(w); }
      else if (this._trigger() === 'scroll') { this._p = this._target = this._scrollProgress(); }
      else if (REDUCED.matches) { this._p = this._target = 1; }

      this._renderNow();
      canvas.classList.add('on');
      this._fallback.classList.add('hide');
      this._resolveReady(this);
      this._emit('ready');

      if (this._trigger() === 'load') {
        this._loadTimer = setTimeout(function () { self.open(); }, this._num('delay', 250));
      }
    }

    _buildModel() {
      var T = this._T, mats = {}, self = this;
      mats.alu = new T.MeshStandardMaterial({ color: 0xd9cfbb, metalness: 0.92, roughness: 0.42 });
      mats.aluInner = new T.MeshStandardMaterial({ color: 0xd9cfbb, metalness: 0.92, roughness: 0.38 });
      mats.trackpad = new T.MeshStandardMaterial({ color: 0xcfc5b0, metalness: 0.86, roughness: 0.30 });
      mats.groove = new T.MeshStandardMaterial({ color: 0x3a3b3e, metalness: 0.6, roughness: 0.5 });
      mats.well = new T.MeshStandardMaterial({ color: 0x050506, metalness: 0.2, roughness: 0.75 });
      mats.key = new T.MeshStandardMaterial({ color: 0x0d0d0f, metalness: 0.0, roughness: 0.62, envMapIntensity: 0.45 });
      mats.hinge = new T.MeshStandardMaterial({ color: 0x1a1b1d, metalness: 0.55, roughness: 0.42 });
      mats.port = new T.MeshStandardMaterial({ color: 0x050505, metalness: 0.2, roughness: 0.6 });
      mats.bezel = new T.MeshStandardMaterial({ color: 0x020203, metalness: 0.0, roughness: 0.06 });
      mats.lens = new T.MeshStandardMaterial({ color: 0x0b1222, metalness: 0.3, roughness: 0.12 });
      mats.screen = new T.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
      mats.glare = new T.MeshStandardMaterial({ color: 0x000000, metalness: 0, roughness: 0.04, transparent: true, blending: T.AdditiveBlending, depthWrite: false });

      var grT = new T.CanvasTexture(grilleCanvas()); grT.anisotropy = this._aniso;
      mats.grille = new T.MeshStandardMaterial({ color: 0x060606, roughness: 0.9, metalness: 0, alphaMap: grT, transparent: true, depthWrite: false });
      this._mats = mats;

      var laptop = new T.Group(); laptop.position.y = FEET; this._scene.add(laptop); this._laptop = laptop;
      function mesh(geo, mat, x, y, z, parent) { var m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); (parent || laptop).add(m); return m; }

      // --- base
      var base = mesh(slab(T, W, D, BASE_H, CORNER, 0.38, 0.12, 14, 6), mats.alu); base.castShadow = true;
      var top = BASE_H;
      mesh(rrGeo(T, KB_W + 0.5, KB_D + 0.5, 0.55, true), mats.well, 0, top + 0.002, KB_BACK + KB_D / 2);
      mesh(rrGeo(T, TP_W + 0.07, TP_D + 0.07, 0.64, true), mats.groove, 0, top + 0.002, TP_Z);
      mesh(rrGeo(T, TP_W, TP_D, 0.6, true), mats.trackpad, 0, top + 0.004, TP_Z);
      [-1, 1].forEach(function (s) { mesh(rrGeo(T, GR_W, KB_D, 0.2, true), mats.grille, s * GR_X, top + 0.003, KB_BACK + KB_D / 2); });

      // keys
      var rows = keyboardLayout(), geos = [], labels = [], L = -KB_W / 2;
      function addKey(x0, z0, w, d, label, kind, r) {
        var g = slab(T, w, d, KEY_H, r, 0.012, 0.028, 3, 2);
        g.translate(x0 + w / 2, top + 0.002, z0 + d / 2);
        geos.push(g);
        if (kind !== 'n') labels.push({ x0: x0, z0: z0, w: w, d: d, label: label, kind: kind });
      }
      rows.forEach(function (row, ri) {
        var cx = 0, zr = KB_BACK + ri * KR;
        row.forEach(function (k) {
          var label = k[0], wu = k[1], kind = k[2];
          var zA = zr + KGAP / 2, zB = zr + KR - KGAP / 2;
          if (kind === 'arrows') {
            var hh = (zB - zA - 0.07) / 2, kw = KU - KGAP;
            [[0, 1, 'L'], [1, 0, 'U'], [1, 1, 'D'], [2, 1, 'R']].forEach(function (a) {
              addKey(L + (cx + a[0]) * KU + KGAP / 2, a[1] ? zA + hh + 0.07 : zA, kw, hh, a[2], 'arrow', 0.12);
            });
          } else {
            addKey(L + cx * KU + KGAP / 2, zA, wu * KU - KGAP, zB - zA, label, kind, 0.16);
          }
          cx += wu;
        });
      });
      var keyGeo = mergeGeos(T, geos); geos.forEach(function (g) { g.dispose(); });
      mesh(keyGeo, mats.key);
      var legT = new T.CanvasTexture(legendCanvas(labels)); legT.anisotropy = this._aniso; legT.colorSpace = T.SRGBColorSpace;
      mats.legend = new T.MeshBasicMaterial({ map: legT, transparent: true, depthWrite: false, color: 0x7d7d80 });
      var legGeo = new T.PlaneGeometry(KB_W, KB_D); legGeo.rotateX(-Math.PI / 2);
      mesh(legGeo, mats.legend, 0, top + 0.002 + KEY_H + 0.002, KB_BACK + KB_D / 2);

      // side ports (decals on the flat part of the side walls)
      function port(side, z, len, h, r) {
        var g = new T.ShapeGeometry(rrShape(T, len, h, r, r), 8);
        g.rotateY(side < 0 ? -Math.PI / 2 : Math.PI / 2);
        mesh(g, mats.port, side * (W / 2 + 0.003), 0.6, z);
      }
      port(-1, -7.0, 1.55, 0.22, 0.11);   // magnetic charger
      port(-1, -4.6, 0.86, 0.30, 0.13);   // usb-c
      port(-1, -3.2, 0.86, 0.30, 0.13);   // usb-c
      port(-1, 4.6, 0.36, 0.36, 0.18);    // headphone
      port(1, -6.6, 0.86, 0.30, 0.13);    // usb-c
      port(1, -4.6, 1.45, 0.34, 0.06);    // hdmi
      port(1, 2.4, 2.4, 0.13, 0.05);      // sd slot

      // hinge
      var hg = new T.CylinderGeometry(HINGE_R, HINGE_R, W - 7.2, 40, 1); hg.rotateZ(Math.PI / 2);
      var hinge = mesh(hg, mats.hinge, 0, HINGE_Y, PIVOT_Z); hinge.castShadow = true;

      // --- lid
      var lid = new T.Group(); lid.position.set(0, PIVOT_Y, PIVOT_Z); laptop.add(lid); this._lid = lid;
      var shellG = slab(T, W, LID_D, LID_T, CORNER, 0.1, 0.24, 14, 6);
      shellG.translate(0, -LID_T / 2, LID_Z0 + LID_D / 2);
      var shell = mesh(shellG, mats.alu, 0, 0, 0, lid); shell.castShadow = true;
      var inner = -LID_T / 2, lidCZ = LID_Z0 + LID_D / 2, scrCZ = SCREEN_TOP_Z - SCREEN_H / 2;
      mesh(rrGeo(T, W - 2 * GLASS_INSET, LID_D - 2 * GLASS_INSET, CORNER - GLASS_INSET, false), mats.bezel, 0, inner - 0.004, lidCZ, lid);
      var scrGeo = rrGeo(T, SCREEN_W, SCREEN_H, 0, false, 0.36, 0.06);
      // layered display stack (front to back: lens, notch, glass glare, pixels, black glass)
      this._screenMesh = mesh(scrGeo, mats.screen, 0, inner - 0.009, scrCZ, lid);
      mesh(scrGeo.clone(), mats.glare, 0, inner - 0.013, scrCZ, lid);
      var notch = new T.Group(); lid.add(notch); this._notch = notch;
      mesh(rrGeo(T, NOTCH_W, NOTCH_H + 0.04, 0, false, 0, 0.2), mats.bezel, 0, inner - 0.017, SCREEN_TOP_Z - NOTCH_H / 2 + 0.02, notch);
      var lensG = new T.CircleGeometry(0.075, 24); lensG.rotateX(Math.PI / 2);
      mesh(lensG, mats.lens, 0, inner - 0.020, SCREEN_TOP_Z - NOTCH_H / 2 + 0.03, notch);

      // --- ground: contact shadow + cast shadow catcher
      var csT = new T.CanvasTexture(contactShadowCanvas());
      var csG = new T.PlaneGeometry(W + 12, D + 12); csG.rotateX(-Math.PI / 2);
      this._contact = new T.Mesh(csG, new T.MeshBasicMaterial({ map: csT, transparent: true, depthWrite: false, color: 0x000000, opacity: 0.7 }));
      this._contact.position.y = 0.004; this._contact.renderOrder = -1;
      this._scene.add(this._contact);
      // kept inside the shadow camera's bounds so its edge never shows
      var gG = new T.PlaneGeometry(70, 64); gG.rotateX(-Math.PI / 2); gG.translate(0, 0, -8);
      this._ground = new T.Mesh(gG, new T.ShadowMaterial({ opacity: 0.2, depthWrite: false }));
      this._ground.receiveShadow = true;
      this._scene.add(this._ground);
    }

    _buildLights() {
      var T = this._T;
      var key = new T.DirectionalLight(0xffffff, 0.35);
      key.position.set(-8, 52, 16);
      key.target.position.set(0, 0, -6);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      var sc = key.shadow.camera; sc.left = -42; sc.right = 42; sc.top = 42; sc.bottom = -42; sc.near = 5; sc.far = 140;
      key.shadow.radius = 26; key.shadow.blurSamples = 25; key.shadow.bias = -0.0004;
      this._scene.add(key, key.target);
      this._key = key;
    }

    _applyFinish() {
      var name = (this.getAttribute('color') || 'champagne').toLowerCase(), f = FINISHES[name], T = this._T, m = this._mats;
      if (!f) {
        var c = new T.Color(name); // any CSS colour
        var lum = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
        f = { color: c.getHex(), metalness: lum < 0.1 ? 0.85 : 1, roughness: 0.36, hinge: 0x151618, key: 0x0c0c0e };
      }
      m.alu.color.setHex(f.color); m.alu.metalness = f.metalness; m.alu.roughness = f.roughness;
      m.trackpad.color.setHex(f.color).multiplyScalar(0.96); m.trackpad.metalness = f.metalness * 0.9;
      m.hinge.color.setHex(f.hinge); m.key.color.setHex(f.key);
      this._invalidate();
    }

    _applyShadow() {
      var on = this._bool('shadow', true);
      this._contact.visible = on; this._ground.visible = on;
      this._key.castShadow = on;
    }

    /* ---------- screen content ---------- */
    _loadScreen(src) {
      var T = this._T, self = this;
      if (this._video && this._video !== src) { if (this._ownVideo) { this._video.pause(); this._video.removeAttribute('src'); this._video.load(); } this._video = null; }
      function use(tex, w, h) {
        if (self._screenTex && self._screenTex !== tex) self._screenTex.dispose();
        tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = self._aniso;
        self._screenTex = tex; self._srcW = w; self._srcH = h;
        self._mats.screen.map = tex; self._mats.screen.needsUpdate = true;
        self._fitScreen(); self._invalidate();
      }
      if (!src) {
        var cv = canvasEl(2048, Math.round(2048 / SCREEN_ASPECT)); drawWallpaper(cv);
        use(new T.CanvasTexture(cv), cv.width, cv.height); return;
      }
      if (typeof src !== 'string') {
        if (src instanceof HTMLVideoElement) { this._video = src; this._ownVideo = false; var vt = new T.VideoTexture(src); var vgo = function () { use(vt, src.videoWidth || 16, src.videoHeight || 10); }; src.readyState >= 1 ? vgo() : src.addEventListener('loadedmetadata', vgo, { once: true }); return; }
        if (src instanceof HTMLCanvasElement) { use(new T.CanvasTexture(src), src.width, src.height); return; }
        if (src instanceof HTMLImageElement) { var go = function () { var t = new T.Texture(src); t.needsUpdate = true; use(t, src.naturalWidth, src.naturalHeight); }; src.complete && src.naturalWidth ? go() : src.addEventListener('load', go, { once: true }); return; }
        return;
      }
      var isVideo = /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(src) || this.getAttribute('screen-type') === 'video';
      if (isVideo) {
        var v = document.createElement('video');
        v.crossOrigin = 'anonymous'; v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true;
        v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
        v.src = src;
        this._video = v; this._ownVideo = true;
        v.addEventListener('loadedmetadata', function () { if (self._video === v) use(new T.VideoTexture(v), v.videoWidth, v.videoHeight); }, { once: true });
        v.addEventListener('playing', function () { self._invalidate(); });
        var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
        return;
      }
      var img = new Image();
      if (!/^(data|blob):/.test(src)) img.crossOrigin = 'anonymous';
      img.onload = function () { if (self._screenSrc !== src) return; var t = new T.Texture(img); t.needsUpdate = true; use(t, img.naturalWidth, img.naturalHeight); };
      img.onerror = function () { console.warn('[macbook-open] could not load screen image (check the path / CORS):', src); };
      img.src = src;
    }

    _fitScreen() {
      var t = this._screenTex; if (!t || !this._srcW) return;
      var fit = (this.getAttribute('screen-fit') || 'cover').toLowerCase();
      var A = SCREEN_W / SCREEN_H, S = this._srcW / this._srcH;
      t.repeat.set(1, 1); t.offset.set(0, 0);
      if (fit !== 'fill') {
        if (S > A) { t.repeat.x = A / S; t.offset.x = (1 - t.repeat.x) / 2; }
        else if (S < A) { t.repeat.y = S / A; t.offset.y = 1 - t.repeat.y; } // keep the top of tall screenshots
      }
      this._invalidate();
    }

    /* ---------- triggers & input ---------- */
    _bindTrigger() {
      this.removeEventListener('click', this._onClick);
      this.removeEventListener('pointerenter', this._onEnter);
      this.removeEventListener('pointerleave', this._onLeave);
      window.removeEventListener('scroll', this._onScroll, true);
      window.removeEventListener('resize', this._onScroll);
      var t = this._trigger();
      if (t === 'click') this.addEventListener('click', this._onClick);
      if (t === 'hover') { this.addEventListener('pointerenter', this._onEnter); this.addEventListener('pointerleave', this._onLeave); }
      if (t === 'scroll') {
        window.addEventListener('scroll', this._onScroll, { passive: true, capture: true });
        window.addEventListener('resize', this._onScroll, { passive: true });
        this._onScroll();
      }
    }

    _scrollProgress() {
      var sel = this.getAttribute('scroll-target'), el = sel ? document.querySelector(sel) : null;
      var vh = window.innerHeight || 800, r;
      if (el) {
        r = el.getBoundingClientRect();
        var total = r.height - vh;
        return total > 1 ? clamp(-r.top / total, 0, 1) : (r.top <= 0 ? 1 : 0);
      }
      r = this.getBoundingClientRect();
      var start = vh * 0.92, end = vh * 0.5 - r.height / 2;
      return clamp((start - r.top) / Math.max(1, start - end), 0, 1);
    }

    _onScroll() { if (this._trigger() !== 'scroll') return; this._target = this._scrollProgress(); this._invalidate(); }
    _onClick() { this.toggle(); }
    _onEnter() { this.open(); }
    _onLeave() { this.close(); }

    _onIntersect(e) {
      if (!e) return;
      this._visible = e.isIntersecting;
      if (this._visible) this._invalidate();
      if (this._trigger() === 'visible') {
        if (e.intersectionRatio >= 0.3 && !this._played) {
          this._played = true;
          var self = this;
          clearTimeout(this._visTimer);
          this._visTimer = setTimeout(function () { self.open(); }, this._num('delay', 150));
        } else if (!e.isIntersecting && this._played && this.hasAttribute('replay')) {
          this._played = false; clearTimeout(this._visTimer); this.progress = 0;
        }
      }
    }

    _onPointerMove(ev) {
      if (this._dragging) {
        var dx = ev.clientX - this._lx, dy = ev.clientY - this._ly;
        this._lx = ev.clientX; this._ly = ev.clientY;
        this._vyaw = -dx * 0.35; this._vpitch = dy * 0.2;
        this._yaw = clamp(this._yaw + this._vyaw, -75, 75);
        this._pitch = clamp(this._pitch + this._vpitch, -10, 40);
        this._invalidate();
        return;
      }
      if (!this._bool('parallax', true) || REDUCED.matches || !this._visible) return;
      var r = this.getBoundingClientRect(); if (!r.width) return;
      this._pt.x = clamp((ev.clientX - (r.left + r.width / 2)) / (r.width / 2), -1.5, 1.5) / 1.5;
      this._pt.y = clamp((ev.clientY - (r.top + r.height / 2)) / (r.height / 2), -1.5, 1.5) / 1.5;
      this._invalidate();
    }

    _onDown(ev) {
      if (!this.hasAttribute('drag')) return;
      this._dragging = true; this._lx = ev.clientX; this._ly = ev.clientY;
      this._canvas.classList.add('grabbing');
      try { this._canvas.setPointerCapture(ev.pointerId); } catch (e) {}
    }
    _onUp() { if (!this._dragging) return; this._dragging = false; this._canvas.classList.remove('grabbing'); this._invalidate(); }

    /* ---------- animation ---------- */
    _animateTo(to, o) {
      o = o || {};
      if (!this._T) { this._wanted = to; return; }
      if (REDUCED.matches || o.instant) {
        this._tween = null; this._p = this._target = to; this._invalidate(); this._emit(to ? 'opened' : 'closed'); return;
      }
      var from = this._p; if (Math.abs(from - to) < 1e-4) return;
      var dur = (o.duration !== undefined ? o.duration : this._num('duration', 2600)) * Math.abs(to - from);
      this._tween = { from: from, to: to, t0: performance.now(), dur: Math.max(1, dur) };
      this._emit(to ? 'opening' : 'closing');
      this._invalidate();
    }

    _invalidate() { if (!this._raf && this._renderer) this._raf = requestAnimationFrame(this._frame); }

    _frame(now) {
      this._raf = 0;
      var dt = this._last ? Math.min(0.1, (now - this._last) / 1000) : 1 / 60;
      this._last = now;
      var active = false, k;

      if (this._tween) {
        var tw = this._tween; k = clamp((now - tw.t0) / tw.dur, 0, 1);
        this._p = lerp(tw.from, tw.to, k);
        if (k >= 1) { this._tween = null; this._target = this._trigger() === 'scroll' ? this._target : this._p; this._emit(tw.to >= 1 ? 'opened' : 'closed'); }
        else active = true;
      } else if (this._trigger() === 'scroll') {
        var d = this._target - this._p;
        if (Math.abs(d) > 1e-4) { this._p += d * (1 - Math.exp(-dt * this._num('smooth', 7))); active = true; }
        else this._p = this._target;
      }

      // parallax smoothing
      k = 1 - Math.exp(-dt * 3.2);
      var ex = this._pt.x - this._pp.x, ey = this._pt.y - this._pp.y;
      if (Math.abs(ex) > 1e-4 || Math.abs(ey) > 1e-4) { this._pp.x += ex * k; this._pp.y += ey * k; active = true; }

      // drag inertia
      if (!this._dragging && (Math.abs(this._vyaw) > 0.01 || Math.abs(this._vpitch) > 0.01)) {
        var f = Math.exp(-dt * 5);
        this._vyaw *= f; this._vpitch *= f;
        this._yaw = clamp(this._yaw + this._vyaw, -75, 75);
        this._pitch = clamp(this._pitch + this._vpitch, -10, 40);
        active = true;
      }

      this._renderNow();
      var playing = this._video && !this._video.paused && this._mats.screen.color.r > 0.01;
      if ((active || playing) && this._visible) this._invalidate();
      else if (!active) this._last = 0;
    }

    _apply() {
      var p = this._p;
      var openAngle = clamp(this._num('open-angle', 108), 10, 135);
      var lidK = easeInOutCubic(clamp((p - 0.04) / 0.9, 0, 1));
      var ang = openAngle * lidK;
      this._lid.rotation.x = -ang * DEG;

      var on = smoothstep(openAngle * 0.22, openAngle * 0.62, ang);
      this._mats.screen.color.setScalar(on * this._num('screen-brightness', 1));
      this._mats.legend.color.copy(this._legOff).lerp(this._legOn, smoothstep(0.55, 0.95, lidK) * (this._bool('backlight', true) ? 1 : 0));

      // camera
      var V = VIEWS[(this.getAttribute('camera') || 'dynamic').toLowerCase()] || VIEWS.dynamic;
      var c = V.a === V.b ? 1 : easeInOutSine(clamp(p, 0, 1));
      var a = V.a, b = V.b, cam = this._camera;
      var par = this._bool('parallax', true) && !REDUCED.matches ? 1 : 0;
      var az = (lerp(a.az, b.az, c) + this._pp.x * 6 * par + this._yaw) * DEG;
      var el = clamp(lerp(a.el, b.el, c) - this._pp.y * 3 * par + this._pitch, -4, 85) * DEG;
      // Frame the base fully open/closed shape rather than the in-between one, so the camera
      // glides on one smooth curve instead of breathing with the lid.
      var fa = this._frameFor(az, el, 0), fb = this._frameFor(az, el, openAngle);
      var k = smoothstep(0, 1, c);
      var tx = lerp(fa.t[0], fb.t[0], k), ty = lerp(fa.t[1], fb.t[1], k), tz = lerp(fa.t[2], fb.t[2], k);
      var dist = lerp(fa.d, fb.d, k);
      cam.position.set(tx + dist * Math.cos(el) * Math.sin(az), ty + dist * Math.sin(el), tz + dist * Math.cos(el) * Math.cos(az));
      cam.lookAt(tx, ty, tz);
    }

    // Exact perspective fit: the smallest camera distance at which every corner of the laptop's
    // bounding volume (for a given lid angle) sits inside the frustum, with a margin.
    _frameFor(az, el, angleDeg) {
      var ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el);
      var f = [-ce * sa, -se, -ce * ca];                    // camera → target
      var r = [ca, 0, -sa];                                  // right
      var u = [-se * sa, ce, -se * ca];                      // up
      var pts = this._cornerCache || (this._cornerCache = []);
      pts.length = 0;
      var x, y, z, i;
      for (i = 0; i < 8; i++) pts.push([(i & 1 ? 1 : -1) * W / 2, FEET + (i & 2 ? BASE_H : 0), (i & 4 ? 1 : -1) * D / 2]);
      var A = -angleDeg * DEG, cA = Math.cos(A), sA = Math.sin(A);
      for (i = 0; i < 8; i++) {
        x = (i & 1 ? 1 : -1) * W / 2; y = (i & 2 ? 1 : -1) * LID_T / 2; z = i & 4 ? LID_Z0 + LID_D : LID_Z0;
        pts.push([x, FEET + PIVOT_Y + y * cA - z * sA, PIVOT_Z + y * sA + z * cA]);
      }
      var mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      pts.forEach(function (p) { for (var q = 0; q < 3; q++) { mn[q] = Math.min(mn[q], p[q]); mx[q] = Math.max(mx[q], p[q]); } });
      var t = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
      var m = clamp(this._num('zoom', 1), 0.2, 3) * 0.9;
      var tv = Math.tan(this._camera.fov * DEG / 2) * m, th = tv * this._camera.aspect, d = 0;
      pts.forEach(function (p) {
        var qx = p[0] - t[0], qy = p[1] - t[1], qz = p[2] - t[2];
        var px = qx * r[0] + qy * r[1] + qz * r[2], py = qx * u[0] + qy * u[1] + qz * u[2], pz = qx * f[0] + qy * f[1] + qz * f[2];
        d = Math.max(d, Math.abs(px) / th - pz, Math.abs(py) / tv - pz);
      });
      return { d: d, t: t };
    }

    _renderNow() {
      if (!this._renderer) return;
      this._apply();
      this._renderer.render(this._scene, this._camera);
    }

    _resize() {
      var w = this.clientWidth, h = this.clientHeight;
      if (!w || !h || !this._renderer) return;
      this._renderer.setSize(w, h, false);
      this._camera.aspect = w / h;
      this._camera.updateProjectionMatrix();
      this._renderNow();
      this._invalidate();
    }

    _teardown() {
      if (!this._renderer) { this._initStarted = false; return; }
      cancelAnimationFrame(this._raf); this._raf = 0;
      clearTimeout(this._loadTimer); clearTimeout(this._visTimer);
      this._ro && this._ro.disconnect(); this._io && this._io.disconnect();
      window.removeEventListener('pointermove', this._onPointerMove);
      window.removeEventListener('pointerup', this._onUp);
      window.removeEventListener('pointercancel', this._onUp);
      window.removeEventListener('scroll', this._onScroll, true);
      window.removeEventListener('resize', this._onScroll);
      if (this._video && this._ownVideo) { this._video.pause(); this._video.removeAttribute('src'); this._video.load(); }
      this._video = null;
      this._scene.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
        if (o.material) { if (o.material.map) o.material.map.dispose(); if (o.material.alphaMap) o.material.alphaMap.dispose(); o.material.dispose(); }
      });
      if (this._screenTex) this._screenTex.dispose();
      this._envRT.dispose();
      this._renderer.dispose();
      this._renderer.forceContextLoss();
      this._canvas.remove();
      this._renderer = null; this._T = null; this._screenTex = null; this._initStarted = false; this._played = false;
    }
  }

  customElements.define('macbook-open', MacbookOpen);
  window.MacbookOpen = MacbookOpen;
})();
