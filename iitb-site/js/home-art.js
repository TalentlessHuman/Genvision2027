/*
 * Home page artwork, painted on canvas so it reads like real microscopy:
 *  - paintField(): the specimen slide under the microscope (fluorescence and
 *    electron-microscope looks: cultured cells, leaf veins, honeycomb wax,
 *    butterfly wing scales, shark-skin denticles, gecko setae).
 *  - drawHelix(): a shaded 3D B-DNA molecule (sugar-phosphate beads, coloured
 *    A–T / G–C base pairs, major and minor grooves), redrawn while scrolling.
 * World size of the slide is 1600 × 900 (same as the label overlay).
 */
(function () {
    const IN_WORKER = typeof window === 'undefined';
    const SELF_URL = IN_WORKER ? null : (document.currentScript && document.currentScript.src);
    const W = 1600, H = 900;
    const TAU = Math.PI * 2;

    function rng(a) {
        return function () {
            a |= 0; a = a + 0x6D2B79F5 | 0;
            let t = Math.imul(a ^ a >>> 15, 1 | a);
            t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
            return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
    }
    const canvas = (w, h) => { w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };

    // Paint one specimen into its own layer, fade its edges, then lay it on the slide.
    function region(main, S, box, paint, { mode = 'source-over', bloom = 0, fade = .62 } = {}) {
        const { cx, cy, rx, ry } = box;
        const c = canvas(rx * 2 * S, ry * 2 * S), g = c.getContext('2d');
        g.scale(S, S); g.translate(rx - cx, ry - cy);
        paint(g, S);
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = 'destination-in';
        g.translate(rx * S, ry * S); g.scale(rx * S, ry * S);
        const m = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        m.addColorStop(0, '#000'); m.addColorStop(fade, 'rgba(0,0,0,.92)'); m.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = m; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill();
        const x = (cx - rx) * S, y = (cy - ry) * S;
        main.save(); main.setTransform(1, 0, 0, 1, 0, 0); main.globalCompositeOperation = mode;
        if (bloom && 'filter' in main) { main.filter = `blur(${bloom * S}px)`; main.globalAlpha = .75; main.drawImage(c, x, y); main.filter = 'none'; main.globalAlpha = 1; }
        main.drawImage(c, x, y);
        main.restore();
    }

    // ---------- Honeycomb: wax cells under a stereo microscope ----------
    function honeycomb(g) {
        const R = rng(11), a = 30, dx = Math.sqrt(3) * a, cx0 = 250, cy0 = 260;
        g.fillStyle = '#160b02'; g.fillRect(cx0 - 340, cy0 - 340, 680, 680);
        for (let j = -2; j < 16; j++) for (let i = -2; i < 14; i++) {
            const cx = cx0 - 330 + i * dx + (j & 1) * dx / 2, cy = cy0 - 330 + j * 1.5 * a;
            const pts = [];
            for (let k = 0; k < 6; k++) { const ang = Math.PI / 6 + k * Math.PI / 3, jr = a * (.97 + R() * .06); pts.push([cx + jr * Math.cos(ang) + (R() - .5) * 1.6, cy + jr * Math.sin(ang) + (R() - .5) * 1.6]); }
            const wall = g.createLinearGradient(cx - a, cy - a, cx + a, cy + a);
            wall.addColorStop(0, '#f2c46e'); wall.addColorStop(.5, '#c88a32'); wall.addColorStop(1, '#5e360b');
            poly(g, pts); g.fillStyle = wall; g.fill();
            const inner = pts.map(([x, y]) => [cx + (x - cx) * .8, cy + (y - cy) * .8]);
            poly(g, inner);
            const kind = R();
            if (kind < .22) { // capped cell: a wax dome
                const d = g.createRadialGradient(cx - 7, cy - 8, 1, cx, cy, a * .85);
                d.addColorStop(0, '#fff1c8'); d.addColorStop(.25, '#efc77a'); d.addColorStop(.75, '#b67722'); d.addColorStop(1, '#5a330a');
                g.fillStyle = d; g.fill();
            } else if (kind < .42) { // honey inside, with a glossy rim light
                const d = g.createRadialGradient(cx + 4, cy + 6, 2, cx, cy, a * .85);
                d.addColorStop(0, '#ffb12a'); d.addColorStop(.6, '#b65d00'); d.addColorStop(1, '#4a2100');
                g.fillStyle = d; g.fill();
                g.beginPath(); g.ellipse(cx - 6, cy - 9, 9, 3.2, -.5, 0, TAU); g.fillStyle = 'rgba(255,248,220,.55)'; g.fill();
            } else { // empty, deep cell
                const d = g.createRadialGradient(cx + 3, cy + 5, 1, cx, cy, a * .85);
                d.addColorStop(0, '#120801'); d.addColorStop(.65, '#2f1906'); d.addColorStop(1, '#93591a');
                g.fillStyle = d; g.fill();
            }
        }
    }

    // ---------- Cultured cells: fluorescence (DAPI nuclei, actin, membrane) ----------
    function cells(g) {
        const R = rng(21), box = { cx: 760, cy: 200 }, list = [];
        for (let tries = 0; list.length < 62 && tries < 4000; tries++) {
            const x = box.cx + (R() - .5) * 780, y = box.cy + (R() - .5) * 500, rad = 22 + R() * 17;
            if (list.every(c => Math.hypot(c.x - x, c.y - y) > (c.rad + rad) * .74)) list.push({ x, y, rad });
        }
        for (const c of list) {
            const p = [R() * TAU, R() * TAU, R() * TAU], spike = R() < .45 ? R() * TAU : null, rot = R() * TAU;
            const shape = th => c.rad * (1 + .2 * Math.sin(2 * th + p[0]) + .1 * Math.sin(3 * th + p[1]) + .06 * Math.sin(5 * th + p[2])
                + (spike !== null ? .55 * Math.exp(-Math.pow(Math.atan2(Math.sin(th - spike), Math.cos(th - spike)) / .35, 2)) : 0));
            const pts = [];
            for (let k = 0; k < 64; k++) { const th = k / 64 * TAU, r = shape(th); pts.push([c.x + r * Math.cos(th), c.y + r * Math.sin(th)]); }
            poly(g, pts);
            const cyto = g.createRadialGradient(c.x, c.y, 2, c.x, c.y, c.rad * 1.3);
            cyto.addColorStop(0, 'rgba(70,220,140,.22)'); cyto.addColorStop(1, 'rgba(40,160,110,.08)');
            g.fillStyle = cyto; g.fill();
            g.save(); poly(g, pts); g.clip();
            g.lineCap = 'round';
            for (let k = 0; k < 46; k++) { // actin stress fibres along the long axis
                const ang = rot + (R() - .5) * .7, d = (R() - .5) * c.rad * 1.6;
                const sx = c.x + Math.cos(ang + Math.PI / 2) * d - Math.cos(ang) * c.rad * 1.3, sy = c.y + Math.sin(ang + Math.PI / 2) * d - Math.sin(ang) * c.rad * 1.3;
                g.beginPath(); g.moveTo(sx, sy);
                g.quadraticCurveTo(c.x + (R() - .5) * c.rad * .6, c.y + (R() - .5) * c.rad * .6, sx + Math.cos(ang) * c.rad * 2.6, sy + Math.sin(ang) * c.rad * 2.6);
                g.strokeStyle = `rgba(255,${70 + R() * 60 | 0},${70 + R() * 40 | 0},${.12 + R() * .16})`; g.lineWidth = .5 + R() * .7; g.stroke();
            }
            g.restore();
            poly(g, pts); g.strokeStyle = 'rgba(120,255,190,.32)'; g.lineWidth = 1.3; g.stroke();
            // nucleus with chromatin texture and nucleoli
            const nx = c.x + (R() - .5) * c.rad * .3, ny = c.y + (R() - .5) * c.rad * .3, nrx = c.rad * (.34 + R() * .08), nry = nrx * (.72 + R() * .2), na = R() * Math.PI;
            g.save(); g.translate(nx, ny); g.rotate(na);
            const nuc = g.createRadialGradient(0, 0, 0, 0, 0, nrx * 1.08);
            nuc.addColorStop(0, 'rgba(150,185,255,.95)'); nuc.addColorStop(.75, 'rgba(70,110,255,.85)'); nuc.addColorStop(1, 'rgba(50,80,240,0)');
            g.beginPath(); g.ellipse(0, 0, nrx * 1.08, nry * 1.08, 0, 0, TAU); g.fillStyle = nuc; g.fill();
            for (let k = 0; k < 40; k++) { const t = R() * TAU, rr = Math.sqrt(R()) * .85; g.beginPath(); g.arc(Math.cos(t) * nrx * rr, Math.sin(t) * nry * rr, .5 + R() * 1.3, 0, TAU); g.fillStyle = `rgba(215,230,255,${.25 + R() * .4})`; g.fill(); }
            for (let k = 0; k < 2; k++) { g.beginPath(); g.arc((R() - .5) * nrx * .9, (R() - .5) * nry * .9, 1.6 + R() * 1.8, 0, TAU); g.fillStyle = 'rgba(20,30,110,.75)'; g.fill(); }
            g.restore();
        }
    }

    // ---------- Leaf: chloroplast autofluorescence with lignified veins ----------
    function leaf(g) {
        const R = rng(31), cx = 1290, cy = 300;
        // palisade cells, each ringed by chloroplasts
        for (let y = cy - 300; y < cy + 300; y += 17) for (let x = cx - 360; x < cx + 360; x += 17) {
            const px = x + (R() - .5) * 7, py = y + (R() - .5) * 7, n = 6 + (R() * 4 | 0);
            for (let k = 0; k < n; k++) {
                const t = k / n * TAU + R() * .4, rr = 5.5 + R() * 1.6;
                g.beginPath(); g.ellipse(px + Math.cos(t) * rr, py + Math.sin(t) * rr, 1.9 + R() * .8, 1.3, t, 0, TAU);
                g.fillStyle = `rgba(255,${40 + R() * 50 | 0},${60 + R() * 40 | 0},${.28 + R() * .3})`; g.fill();
            }
        }
        const veins = [];
        const branch = (x, y, ang, len, w, depth) => {
            const pts = [[x, y]], steps = Math.max(4, len / 9 | 0);
            for (let i = 1; i <= steps; i++) { ang += (R() - .5) * .16; x += Math.cos(ang) * len / steps; y += Math.sin(ang) * len / steps; pts.push([x, y]); }
            veins.push({ pts, w });
            if (depth <= 0) return;
            for (let i = 2; i < pts.length - 1; i += 2) if (R() < .7) {
                const side = R() < .5 ? -1 : 1;
                branch(pts[i][0], pts[i][1], ang + side * (.9 + R() * .5), len * (.32 + R() * .18), w * .5, depth - 1);
            }
        };
        // midrib, then secondaries curving towards the tip
        const mid = [];
        for (let t = 0; t <= 1.001; t += .02) mid.push([1010 + 600 * t - 50 * Math.sin(t * Math.PI), 600 - 560 * t + 40 * Math.sin(t * Math.PI)]);
        veins.push({ pts: mid, w: 8 });
        for (let k = 2; k < mid.length - 3; k += 4) {
            const [x, y] = mid[k], [x2, y2] = mid[k + 1], dir = Math.atan2(y2 - y, x2 - x);
            branch(x, y, dir - .95 + (R() - .5) * .2, 190 + R() * 60, 3.2, 0);
            branch(x, y, dir + .95 + (R() - .5) * .2, 190 + R() * 60, 3.2, 0);
        }
        // minor veins: a net of small closed areoles between the big veins
        const step = 30, grid = {};
        for (let y = cy - 330; y < cy + 330; y += step) for (let x = cx - 380; x < cx + 380; x += step) grid[x + ',' + y] = [x + (R() - .5) * step * .7, y + (R() - .5) * step * .7];
        for (let y = cy - 330; y < cy + 330; y += step) for (let x = cx - 380; x < cx + 380; x += step) {
            const a = grid[x + ',' + y];
            for (const [ox, oy] of [[step, 0], [0, step]]) {
                const b = grid[(x + ox) + ',' + (y + oy)];
                if (!b || R() < .12) continue;
                const mx = (a[0] + b[0]) / 2 + (R() - .5) * 6, my = (a[1] + b[1]) / 2 + (R() - .5) * 6;
                veins.push({ pts: [a, [mx, my], b], w: .7 + R() * .5 });
            }
        }
        g.lineCap = 'round'; g.lineJoin = 'round';
        const stroke = (style, extra) => veins.forEach(v => { g.beginPath(); v.pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = style; g.lineWidth = v.w + extra; g.stroke(); });
        stroke('#000', 3);                      // clear the chloroplasts along the vein
        stroke('rgba(110,255,215,.55)', 1.4);  // lignified walls
        stroke('rgba(4,16,14,.95)', 0);        // hollow xylem inside the walls
        // stomata
        for (let k = 0; k < 9; k++) {
            const x = cx + (R() - .5) * 520, y = cy + (R() - .5) * 420, a = R() * Math.PI;
            g.save(); g.translate(x, y); g.rotate(a);
            for (const s of [-1, 1]) { g.beginPath(); g.ellipse(0, s * 4.2, 10, 4, 0, 0, TAU); g.fillStyle = 'rgba(150,255,205,.45)'; g.fill(); }
            g.beginPath(); g.ellipse(0, 0, 7, 1.2, 0, 0, TAU); g.fillStyle = '#000'; g.fill();
            g.restore();
        }
    }

    // ---------- Butterfly wing: iridescent scales with ridges ----------
    function scales(g, S) {
        const R = rng(41), cx = 470, cy = 700;
        g.fillStyle = '#04061a'; g.fillRect(cx - 360, cy - 260, 720, 520);
        const len = 50, wid = 23;
        for (let j = 26; j >= -2; j--) for (let i = -1; i < 30; i++) {
            const x = cx - 360 + i * 25 + (j & 1) * 12.5 + (R() - .5) * 3, y = cy - 290 + j * 21 + (R() - .5) * 3, rot = -.2 + (R() - .5) * .14;
            const hue = 200 + 38 * Math.sin(x / 140 + y / 95) + (R() - .5) * 14;
            g.save(); g.translate(x, y); g.rotate(rot);
            const path = () => {
                g.beginPath(); g.moveTo(-wid * .22, 0);
                g.quadraticCurveTo(-wid * .55, len * .5, -wid * .5, len * .9);
                const teeth = 4;
                for (let t = 0; t < teeth; t++) { const x0 = -wid * .5 + wid * t / teeth; g.quadraticCurveTo(x0 + wid / teeth / 2, len * 1.04, x0 + wid / teeth, len * .9); }
                g.quadraticCurveTo(wid * .55, len * .5, wid * .22, 0); g.closePath();
            };
            path(); g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 6 * S; g.shadowOffsetX = 1.5 * S; g.shadowOffsetY = 3 * S;
            const f = g.createLinearGradient(0, 0, 0, len);
            f.addColorStop(0, `hsl(${hue + 25},70%,18%)`); f.addColorStop(.55, `hsl(${hue},92%,50%)`); f.addColorStop(1, `hsl(${hue - 12},100%,${62 + R() * 10}%)`);
            g.fillStyle = f; g.fill();
            g.shadowColor = 'transparent';
            g.save(); path(); g.clip();
            for (let k = -5; k <= 5; k++) { g.beginPath(); g.moveTo(k * 2.2, 0); g.lineTo(k * 2.6, len); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = .55; g.stroke(); }
            for (let k = 4; k < len; k += 5) { g.beginPath(); g.moveTo(-wid, k); g.lineTo(wid, k); g.strokeStyle = 'rgba(0,0,30,.18)'; g.lineWidth = .4; g.stroke(); }
            g.restore();
            g.restore();
        }
    }

    // ---------- Shark skin: placoid denticles (SEM) ----------
    function denticles(g, S) {
        const R = rng(51), cx = 1120, cy = 720;
        g.fillStyle = '#090c10'; g.fillRect(cx - 330, cy - 250, 660, 500);
        for (let j = -1; j < 14; j++) for (let i = -1; i < 18; i++) {
            const x = cx - 330 + i * 40 + (j & 1) * 20 + (R() - .5) * 5, y = cy - 250 + j * 34 + (R() - .5) * 5;
            g.save(); g.translate(x, y); g.rotate(.32 + (R() - .5) * .18); const k = .9 + R() * .2; g.scale(k, k);
            g.beginPath(); g.moveTo(-20, -13); g.quadraticCurveTo(5, -19, 22, -8); g.lineTo(14, -4); g.lineTo(29, 0); g.lineTo(14, 4); g.lineTo(22, 8); g.quadraticCurveTo(5, 19, -20, 13); g.quadraticCurveTo(-27, 0, -20, -13); g.closePath();
            g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 8 * S; g.shadowOffsetX = 3 * S; g.shadowOffsetY = 4 * S;
            const f = g.createLinearGradient(-15, -18, 10, 18);
            f.addColorStop(0, '#e3e9ef'); f.addColorStop(.45, '#8794a2'); f.addColorStop(1, '#232a32');
            g.fillStyle = f; g.fill(); g.shadowColor = 'transparent';
            for (const [a, b, c2, d] of [[-14, -7, 19, -6], [-16, 0, 26, 0], [-14, 7, 19, 6]]) {
                g.beginPath(); g.moveTo(a, b + 1.3); g.lineTo(c2, d + 1.3); g.strokeStyle = 'rgba(10,14,20,.45)'; g.lineWidth = 1.4; g.stroke();
                g.beginPath(); g.moveTo(a, b); g.lineTo(c2, d); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.1; g.stroke();
            }
            g.restore();
        }
    }

    // ---------- Gecko toe: lamellae of setae with spatula tips (SEM) ----------
    function setae(g) {
        const R = rng(61), cx = 1500, cy = 620;
        g.fillStyle = '#0c0b0a'; g.fillRect(cx - 280, cy - 320, 560, 640);
        g.lineCap = 'round';
        for (let band = 0; band < 6; band++) {
            const base = y0 => cy - 300 + band * 115 + 30 * Math.sin((y0 - cx) / 160);
            const shade = g.createLinearGradient(0, base(cx) - 80, 0, base(cx) + 10);
            shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.85)');
            g.fillStyle = shade; g.fillRect(cx - 280, base(cx) - 80, 560, 90);
            for (let k = 0; k < 230; k++) {
                const x = cx - 290 + R() * 580, y = base(x) + R() * 6, l = 70 + R() * 45, lean = .5 + R() * .35;
                const tx = x + l * Math.sin(lean) * .55, ty = y - l * Math.cos(lean * .4);
                const tone = 150 + R() * 90 | 0, al = .35 + R() * .5;
                g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * .05, y - l * .6, tx, ty);
                g.strokeStyle = `rgba(${tone},${tone - 8},${tone - 22},${al})`; g.lineWidth = .7 + R() * .8; g.stroke();
                for (let s = 0; s < 5; s++) { // branching spatulae
                    const a = -1.2 + s * .45 + (R() - .5) * .2;
                    g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + Math.cos(a) * 6, ty - 3 + Math.sin(a) * 4);
                    g.strokeStyle = `rgba(${tone + 30},${tone + 20},${tone},${al * .7})`; g.lineWidth = .4; g.stroke();
                }
            }
        }
    }

    function paintField(target, scale) {
        const S = scale || 1.5;
        target.width = W * S; target.height = H * S;
        const g = target.getContext('2d');
        g.fillStyle = '#02050c'; g.fillRect(0, 0, target.width, target.height);
        region(g, S, { cx: 250, cy: 260, rx: 330, ry: 320 }, honeycomb);
        region(g, S, { cx: 470, cy: 700, rx: 360, ry: 250 }, scales);
        region(g, S, { cx: 1120, cy: 720, rx: 330, ry: 245 }, denticles);
        region(g, S, { cx: 1500, cy: 620, rx: 280, ry: 320 }, setae);
        region(g, S, { cx: 1290, cy: 300, rx: 360, ry: 300 }, leaf, { mode: 'lighter', bloom: 3 });
        region(g, S, { cx: 760, cy: 200, rx: 400, ry: 260 }, cells, { mode: 'lighter', bloom: 5 });
        // film grain and a soft vignette, like a camera on the eyepiece
        const R = rng(71), n = canvas(256, 256), ng = n.getContext('2d'), id = ng.createImageData(256, 256);
        for (let i = 0; i < id.data.length; i += 4) { const v = R() * 255 | 0; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 22; }
        ng.putImageData(id, 0, 0);
        g.save(); g.globalCompositeOperation = 'overlay'; g.fillStyle = g.createPattern(n, 'repeat'); g.fillRect(0, 0, target.width, target.height); g.restore();
        const v = g.createRadialGradient(target.width / 2, target.height / 2, target.height * .3, target.width / 2, target.height / 2, target.width * .62);
        v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)');
        g.fillStyle = v; g.fillRect(0, 0, target.width, target.height);
        return target;
    }

    // ---------- DNA: glossy blue backbone tubes and two-colour base-pair cylinders ----------
    function mix(hex, k) { // k < 1 darkens, k > 1 lightens
        const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, k <= 1 ? v * k : v + (255 - v) * (k - 1))) | 0;
        return `rgb(${f(n >> 16 & 255)},${f(n >> 8 & 255)},${f(n & 255)})`;
    }
    const BASE = { A: '#ff3346', T: '#c4e83c', G: '#ff9a2e', C: '#9a4dff' };
    const PAIR = { A: 'T', T: 'A', G: 'C', C: 'G' };
    const seq = k => 'ATGCGTACCATGGCTAGTCAGT'[((k * 7 + (k >> 3) * 5) % 22 + 22) % 22];

    // Draw a vertical stretch of double helix into context g, from y = 0 to h (local),
    // where local y 0 is worldTop along a molecule of length totalH.
    function renderDNA(g, { cx, h, worldTop = 0, totalH = Infinity, amp, lam, phase = 0, tube, fadeEnds = 90 }) {
        const groove = 2.25, items = [];
        const fade = wy => fadeEnds ? Math.max(0, Math.min(1, wy / fadeEnds, (totalH - wy) / fadeEnds)) : 1;
        // backbone as short runs of tube, so the strands can pass in front of and behind each other
        const step = Math.max(2, tube * .4), RUN = 6;
        const y0 = Math.floor(worldTop / (step * RUN)) * step * RUN - step * RUN, yEnd = worldTop + h + step * RUN;
        for (let s = 0; s < 2; s++) for (let wy = y0; wy < yEnd; wy += step * RUN) {
            const pts = [];
            let zs = 0;
            for (let i = 0; i <= RUN; i++) {
                const yy = Math.max(0, Math.min(totalH, wy + i * step)), a = yy / lam * TAU + phase + s * groove;
                pts.push([cx + amp * Math.sin(a), yy - worldTop]); zs += Math.cos(a);
            }
            if (wy + step * RUN < 0 || wy > totalH) continue;
            items.push({ t: 0, pts, z: zs / (RUN + 1), f: fade(Math.max(0, Math.min(totalH, wy + step * RUN / 2))) });
        }
        const bp = lam / 10;
        for (let n = Math.floor(worldTop / bp) - 1; n * bp < worldTop + h + bp; n++) {
            const wy = n * bp + bp / 2; if (wy < 0 || wy > totalH) continue;
            const th = wy / lam * TAU + phase, za = Math.cos(th), zb = Math.cos(th + groove);
            items.push({ t: 1, xa: cx + amp * Math.sin(th), xb: cx + amp * Math.sin(th + groove), y: wy - worldTop, z: Math.min(za, zb) - .15, za, zb, b: seq(n), f: fade(wy) });
        }
        items.sort((p, q) => p.z - q.z);
        const lerp = (c1, c2, t) => `rgb(${c1.map((v, i) => Math.round(v + (c2[i] - v) * t)).join(',')})`;
        const RIM = [[6, 16, 52], [10, 30, 110]], BODY = [[18, 42, 120], [40, 98, 236]], SHEEN = [[70, 110, 200], [170, 205, 255]];
        g.lineCap = 'round';
        for (const it of items) {
            const depth = (it.z + 1) / 2;
            if (it.t === 0) {
                const r = tube * (.85 + .15 * depth), P = it.pts;
                const offs = P.map((p, i) => { // per-point normal towards the light (upper left)
                    const q = P[Math.min(P.length - 1, i + 1)], o = P[Math.max(0, i - 1)], dx = q[0] - o[0], dy = q[1] - o[1], L = Math.hypot(dx, dy) || 1;
                    let nx = -dy / L, ny = dx / L; if (nx + ny > 0) { nx = -nx; ny = -ny; } return [nx, ny];
                });
                const run = (off, wdt, col) => { g.beginPath(); P.forEach((p, i) => { const x = p[0] + offs[i][0] * off, y = p[1] + offs[i][1] * off; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.strokeStyle = col; g.lineWidth = wdt; g.stroke(); };
                g.globalAlpha = it.f; g.lineCap = 'butt'; g.lineJoin = 'round';
                run(0, r * 2, lerp(RIM[0], RIM[1], depth));
                run(r * .14, r * 1.55, lerp(BODY[0], BODY[1], depth));
                run(r * .3, r * .95, lerp(BODY[0], [64, 124, 255], depth));
                run(r * .46, r * .32, lerp(SHEEN[0], SHEEN[1], depth));
            } else {
                const half = tube * .62, mid = (it.xa + it.xb) / 2;
                const cyl = (x1, x2, col, zz) => {
                    const lo = Math.min(x1, x2), hi = Math.max(x1, x2), k = .72 + .28 * (zz + 1) / 2;
                    const gr = g.createLinearGradient(0, it.y - half, 0, it.y + half);
                    gr.addColorStop(0, mix(col, .35 * k)); gr.addColorStop(.3, mix(col, 1.25 * k > 1 ? 1 + (k - .8) : k * 1.1));
                    gr.addColorStop(.45, mix(col, k)); gr.addColorStop(1, mix(col, .3 * k));
                    g.fillStyle = gr; g.beginPath();
                    if (g.roundRect) g.roundRect(lo, it.y - half, hi - lo, half * 2, half * .5); else g.rect(lo, it.y - half, hi - lo, half * 2);
                    g.fill();
                };
                g.globalAlpha = it.f;
                cyl(it.xa, mid - .6, BASE[it.b], it.za);
                cyl(mid + .6, it.xb, BASE[PAIR[it.b]], it.zb);
            }
        }
        g.globalAlpha = 1;
    }

    function drawHelix(cv, worldTop, totalH, phase) {
        const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
        if (!w || !h) return;
        if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
        const g = cv.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
        const k = Math.min(1, Math.max(.4, w / 200));
        renderDNA(g, { cx: w / 2, h, worldTop, totalH, amp: w * .3, lam: 380 * Math.max(.6, k), phase, tube: 9 * k });
    }

    // ---------- Deep-field backdrop: the sample seen far out of focus ----------
    // A tile that repeats vertically without a seam (shapes crossing the edge are drawn twice).
    function paintAmbient(done) {
        const TW = 1600, TH = 1800, c = canvas(TW, TH), g = c.getContext('2d'), R = rng(91);
        const wrap = fn => { for (const dy of [-TH, 0, TH]) { g.save(); g.translate(0, dy); fn(); g.restore(); } };
        // colour clouds
        for (const [x, y, r, col] of [[260, 300, 620, '40,120,255'], [1350, 700, 700, '120,90,255'], [400, 1300, 650, '30,200,200'], [1250, 1620, 560, '60,90,220']]) wrap(() => {
            const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${col},.16)`); gr.addColorStop(1, `rgba(${col},0)`);
            g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
        });
        // out-of-focus DNA in the distance, like a shallow depth of field
        for (const [x, y, ang, len, scale, blur, al] of [[330, 520, 1.05, 1500, .9, 4, .85], [1300, 1280, -1.15, 1500, .75, 6, .7], [1000, 230, 1.3, 1300, .6, 9, .55]]) {
            const amp = 60 * scale, tube = 9 * scale, wdt = Math.ceil(amp * 2 + tube * 6), sc = canvas(wdt, len), sg = sc.getContext('2d');
            renderDNA(sg, { cx: wdt / 2, h: len, totalH: len, amp, lam: 380 * scale, phase: x, tube, fadeEnds: 200 });
            wrap(() => { g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha = al; if ('filter' in g) g.filter = `blur(${blur}px)`; g.drawImage(sc, -wdt / 2, -len / 2); g.restore(); });
        }
        // faint fibres far away
        g.lineCap = 'round';
        for (let i = 0; i < 60; i++) {
            const x = R() * TW, y = R() * TH, a = R() * TAU, l = 200 + R() * 400;
            wrap(() => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + .6) * l * .5, y + Math.sin(a + .6) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.strokeStyle = `rgba(${R() < .5 ? '92,225,230' : '139,123,255'},.05)`; g.lineWidth = 1 + R() * 1.5; g.stroke(); });
        }
        // out-of-focus cells, three depths; each one is blurred on its own small canvas
        const sprite = (r, blur, alpha, tint) => {
            const pad = blur * 3, size = Math.ceil(r * 2.8 + pad * 2), sc = canvas(size, size), sg = sc.getContext('2d'), m = size / 2;
            if ('filter' in sg) sg.filter = `blur(${blur}px)`;
            const ph = [R() * TAU, R() * TAU];
            sg.beginPath();
            for (let k = 0; k <= 48; k++) { const t = k / 48 * TAU, rr = r * (1 + .18 * Math.sin(2 * t + ph[0]) + .1 * Math.sin(3 * t + ph[1])); k ? sg.lineTo(m + rr * Math.cos(t), m + rr * Math.sin(t)) : sg.moveTo(m + rr * Math.cos(t), m + rr * Math.sin(t)); }
            sg.fillStyle = `rgba(${tint},${alpha})`; sg.fill();
            const nx = m + (R() - .5) * r * .3, ny = m + (R() - .5) * r * .3;
            sg.beginPath(); sg.arc(nx, ny, r * .32, 0, TAU); sg.fillStyle = `rgba(120,160,255,${Math.min(.6, alpha * 3)})`; sg.fill();
            return sc;
        };
        for (const [n, blur, alpha, size] of [[16, 18, .1, 90], [22, 8, .13, 55], [30, 2.5, .16, 30]]) {
            for (let i = 0; i < n; i++) {
                const x = R() * TW, y = R() * TH, r = size * (.7 + R() * .6), sp = sprite(r, blur, alpha, R() < .6 ? '80,220,200' : '150,130,255');
                wrap(() => g.drawImage(sp, x - sp.width / 2, y - sp.height / 2));
            }
        }
        // bokeh specks
        for (let i = 0; i < 140; i++) {
            const x = R() * TW, y = R() * TH, r = 1.5 + Math.pow(R(), 3) * 14, col = ['92,225,230', '139,123,255', '255,207,115'][R() * 3 | 0], al = .12 + R() * .35;
            wrap(() => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${col},${al})`); gr.addColorStop(.7, `rgba(${col},${al * .4})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); });
        }
        if (c.convertToBlob) c.convertToBlob({ type: 'image/webp', quality: .85 }).then(done);
        else c.toBlob(done, 'image/webp', .85);
    }

    // ---------- Run the heavy painting in a worker so the page never freezes ----------
    if (IN_WORKER) {
        self.onmessage = e => {
            const { id, job, scale } = e.data;
            if (job === 'field') {
                const c = paintField(canvas(1, 1), scale);
                const bmp = c.transferToImageBitmap();
                self.postMessage({ id, job, bmp }, [bmp]);
            } else if (job === 'ambient') {
                paintAmbient(blob => self.postMessage({ id, job, blob }));
            }
        };
        return;
    }
    let worker = null, nextId = 0;
    function inWorker(job, scale) {
        const id = ++nextId;
        return new Promise((resolve, reject) => {
            try {
                if (typeof OffscreenCanvas === 'undefined' || !SELF_URL || !('transferToImageBitmap' in OffscreenCanvas.prototype)) throw new Error('no offscreen');
                worker = worker || new Worker(SELF_URL);
                const onMsg = e => { if (e.data.id !== id) return; worker.removeEventListener('message', onMsg); resolve(e.data); };
                worker.addEventListener('message', onMsg);
                worker.addEventListener('error', reject, { once: true });
                worker.postMessage({ id, job, scale });
            } catch (err) { reject(err); }
        });
    }
    // Paint the slide (bitmap) and the backdrop (image URL), off the main thread when possible.
    // Each picture is painted once per page view; later renders reuse it.
    const memo = {};
    function fieldImage(scale) {
        return memo['f' + scale] || (memo['f' + scale] = paintFieldImage(scale));
    }
    function paintFieldImage(scale) {
        return inWorker('field', scale).then(d => d.bmp).catch(() => new Promise(r => setTimeout(() => r(paintField(document.createElement('canvas'), scale)), 50)));
    }
    function ambientURL() {
        return memo.amb || (memo.amb = inWorker('ambient').then(d => URL.createObjectURL(d.blob))
            .catch(() => new Promise(r => setTimeout(() => paintAmbient(b => r(URL.createObjectURL(b))), 50))));
    }

    window.GVArt = { paintField, drawHelix, paintAmbient, fieldImage, ambientURL, W, H };
})();
