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

    // ---------- Honeycomb filled with honey, lit from behind ----------
    // Translucent amber cells, pale wax walls glowing between them, and crystallised honey
    // showing a cracked pattern in some cells. Cells are hexagonal with wax-rounded corners.
    function honeycomb(g) {
        const R = rng(11), a = 34, dx = Math.sqrt(3) * a, cx0 = 250, cy0 = 260;
        const wall = g.createRadialGradient(cx0 - 60, cy0 - 80, 20, cx0, cy0, 420);
        wall.addColorStop(0, '#fff6d6'); wall.addColorStop(.6, '#f3d58c'); wall.addColorStop(1, '#c9953a');
        g.fillStyle = wall; g.fillRect(cx0 - 360, cy0 - 360, 720, 720);
        for (let j = -2; j < 15; j++) for (let i = -2; i < 13; i++) {
            const cx = cx0 - 340 + i * dx + (j & 1) * dx / 2 + (R() - .5) * 3, cy = cy0 - 340 + j * 1.5 * a + (R() - .5) * 3;
            const ri = a * (.9 + (R() - .5) * .04), pts = [];
            for (let k = 0; k < 6; k++) { const ang = Math.PI / 6 + k * Math.PI / 3, jr = ri * (.95 + R() * .1); pts.push([cx + jr * Math.cos(ang), cy + jr * Math.sin(ang)]); }
            const cell = (sc = 1) => {
                const P = pts.map(([x, y]) => [cx + (x - cx) * sc, cy + (y - cy) * sc]), mid = (p1, p2) => [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2], m0 = mid(P[5], P[0]);
                g.beginPath(); g.moveTo(m0[0], m0[1]);
                for (let k = 0; k < 6; k++) { const m = mid(P[k], P[(k + 1) % 6]); g.arcTo(P[k][0], P[k][1], m[0], m[1], a * .42 * sc); }
                g.closePath();
            };
            const roll = R(), dark = roll < .16, pale = roll > .8;
            const hue = dark ? 26 + R() * 6 : 36 + R() * 10, lit = dark ? 40 + R() * 8 : pale ? 72 + R() * 8 : 54 + R() * 12;
            cell();
            const f = g.createRadialGradient(cx - a * .2, cy - a * .25, 2, cx, cy, ri * 1.05);
            f.addColorStop(0, `hsl(${hue + 4},95%,${Math.min(88, lit + 16)}%)`); f.addColorStop(.6, `hsl(${hue},92%,${lit}%)`); f.addColorStop(1, `hsl(${hue - 6},90%,${lit - 18}%)`);
            g.fillStyle = f; g.fill();
            g.save(); cell(); g.clip();
            if (!dark && R() < .75) { // crystallised honey: a net of fine cracks
                const st = 9 + R() * 3, pt = {}; // crystals crack into a net of small polygons
                for (let yy = -ri; yy <= ri + st; yy += st) for (let xx = -ri; xx <= ri + st; xx += st) pt[xx + ',' + yy] = [cx + xx + (R() - .5) * st * .8, cy + yy + (R() - .5) * st * .8];
                for (let yy = -ri; yy <= ri; yy += st) for (let xx = -ri; xx <= ri; xx += st) {
                    const p1 = pt[xx + ',' + yy];
                    for (const q of [pt[(xx + st) + ',' + yy], pt[xx + ',' + (yy + st)]]) {
                        if (!q || R() < .1) continue;
                        g.beginPath(); g.moveTo(p1[0], p1[1]); g.lineTo(q[0], q[1]); g.strokeStyle = 'rgba(150,80,15,.2)'; g.lineWidth = 1.5; g.stroke();
                        g.beginPath(); g.moveTo(p1[0] - .5, p1[1] - .5); g.lineTo(q[0] - .5, q[1] - .5); g.strokeStyle = 'rgba(255,244,210,.5)'; g.lineWidth = .75; g.stroke();
                    }
                }
            } else if (dark) { // darker honey: faint swirl of light through it
                g.beginPath(); g.ellipse(cx + 4, cy + 6, ri * .55, ri * .35, R() * Math.PI, 0, TAU); g.fillStyle = 'rgba(255,170,60,.25)'; g.fill();
            }
            g.beginPath(); g.ellipse(cx - ri * .3, cy - ri * .35, ri * .35, ri * .18, -.6, 0, TAU); g.fillStyle = 'rgba(255,255,240,.18)'; g.fill(); // soft sheen
            g.restore();
            cell(.95); g.strokeStyle = 'rgba(130,62,8,.35)'; g.lineWidth = 3.5; g.stroke();   // honey deepens at the wall
            cell(); g.strokeStyle = 'rgba(255,250,225,.75)'; g.lineWidth = 1.6; g.stroke();   // light through the thin wax edge
        }
    }

    // ---------- Cultured cells: fluorescence (DAPI nuclei, actin, membrane) ----------
    function cells(g) {
        const R = rng(21), box = { cx: 760, cy: 200 }, list = [];
        for (let tries = 0; list.length < 62 && tries < 4000; tries++) {
            const x = box.cx + (R() - .5) * 780, y = box.cy + (R() - .5) * 500, rad = 22 + R() * 17;
            if (list.every(c => Math.hypot(c.x - x, c.y - y) > (c.rad + rad) * .74)) list.push({ x, y, rad });
        }
        const mitotic = new Set([3, 17, 29]);
        list.forEach((c, idx) => {
            if (mitotic.has(idx)) return mitosis(g, c, R);
            const p = [R() * TAU, R() * TAU, R() * TAU], spike = R() < .45 ? R() * TAU : null, rot = R() * TAU;
            const shape = th => c.rad * (1 + .2 * Math.sin(2 * th + p[0]) + .1 * Math.sin(3 * th + p[1]) + .06 * Math.sin(5 * th + p[2])
                + (spike !== null ? .55 * Math.exp(-Math.pow(Math.atan2(Math.sin(th - spike), Math.cos(th - spike)) / .35, 2)) : 0));
            const pts = [];
            for (let k = 0; k < 64; k++) { const th = k / 64 * TAU, r = shape(th); pts.push([c.x + r * Math.cos(th), c.y + r * Math.sin(th)]); }
            const nx = c.x + (R() - .5) * c.rad * .3, ny = c.y + (R() - .5) * c.rad * .3, nrx = c.rad * (.34 + R() * .08), nry = nrx * (.72 + R() * .2), na = R() * Math.PI;
            poly(g, pts); g.fillStyle = 'rgba(40,140,90,.07)'; g.fill(); // faint cytoplasm
            g.save(); poly(g, pts); g.clip();
            g.lineCap = 'round';
            // microtubules (green) radiate from the centrosome beside the nucleus out to the edge
            const mt = [nx + Math.cos(na + 1.4) * nrx * 1.25, ny + Math.sin(na + 1.4) * nrx * 1.25];
            for (let k = 0; k < 60; k++) {
                const ang = R() * TAU, L = shape(ang) * (1.1 + R() * .3), bend = (R() - .5) * .9;
                g.beginPath(); g.moveTo(mt[0], mt[1]);
                g.quadraticCurveTo(mt[0] + Math.cos(ang + bend) * L * .5, mt[1] + Math.sin(ang + bend) * L * .5, c.x + Math.cos(ang) * L, c.y + Math.sin(ang) * L);
                g.strokeStyle = `rgba(90,255,150,${.1 + R() * .14})`; g.lineWidth = .45 + R() * .35; g.stroke();
            }
            g.beginPath(); g.arc(mt[0], mt[1], 2.2, 0, TAU); g.fillStyle = 'rgba(190,255,200,.9)'; g.fill();
            // actin stress fibres (red) run straight along the cell's long axis
            for (let k = 0; k < 30; k++) {
                const ang = rot + (R() - .5) * .35, d = (R() - .5) * c.rad * 1.6;
                const sx = c.x + Math.cos(ang + Math.PI / 2) * d - Math.cos(ang) * c.rad * 1.4, sy = c.y + Math.sin(ang + Math.PI / 2) * d - Math.sin(ang) * c.rad * 1.4;
                g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(ang) * c.rad * 2.8, sy + Math.sin(ang) * c.rad * 2.8);
                g.strokeStyle = `rgba(255,${60 + R() * 50 | 0},${60 + R() * 30 | 0},${.14 + R() * .18})`; g.lineWidth = .6 + R() * .8; g.stroke();
            }
            g.restore();
            // cortical actin lines the membrane
            poly(g, pts); g.strokeStyle = 'rgba(255,90,90,.42)'; g.lineWidth = 1.5; g.stroke();
            // nucleus (DAPI): chromatin texture and darker nucleoli
            g.save(); g.translate(nx, ny); g.rotate(na);
            const nuc = g.createRadialGradient(0, 0, 0, 0, 0, nrx * 1.08);
            nuc.addColorStop(0, 'rgba(150,185,255,.95)'); nuc.addColorStop(.75, 'rgba(70,110,255,.85)'); nuc.addColorStop(1, 'rgba(50,80,240,0)');
            g.beginPath(); g.ellipse(0, 0, nrx * 1.08, nry * 1.08, 0, 0, TAU); g.fillStyle = nuc; g.fill();
            for (let k = 0; k < 40; k++) { const t = R() * TAU, rr = Math.sqrt(R()) * .85; g.beginPath(); g.arc(Math.cos(t) * nrx * rr, Math.sin(t) * nry * rr, .5 + R() * 1.3, 0, TAU); g.fillStyle = `rgba(215,230,255,${.25 + R() * .4})`; g.fill(); }
            for (let k = 0; k < 2; k++) { g.beginPath(); g.arc((R() - .5) * nrx * .9, (R() - .5) * nry * .9, 1.6 + R() * 1.8, 0, TAU); g.fillStyle = 'rgba(20,30,110,.75)'; g.fill(); }
            g.restore();
        });
    }
    // A cell in metaphase: rounded up, chromosomes lined up on the plate, spindle from two poles
    function mitosis(g, c, R) {
        const r = c.rad * .85, ang = R() * Math.PI, ux = Math.cos(ang), uy = Math.sin(ang);
        g.beginPath(); g.arc(c.x, c.y, r, 0, TAU); g.fillStyle = 'rgba(40,140,90,.08)'; g.fill();
        g.strokeStyle = 'rgba(255,90,90,.5)'; g.lineWidth = 1.6; g.stroke();
        const poles = [[c.x + ux * r * .7, c.y + uy * r * .7], [c.x - ux * r * .7, c.y - uy * r * .7]];
        g.lineCap = 'round';
        for (const [px, py] of poles) {
            for (let k = 0; k < 26; k++) {
                const t = (k / 25 - .5) * 1.7, tx = c.x - uy * t * r * .55, ty = c.y + ux * t * r * .55;
                g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo((px + tx) / 2 - uy * t * 4, (py + ty) / 2 + ux * t * 4, tx, ty);
                g.strokeStyle = `rgba(90,255,150,${.18 + R() * .15})`; g.lineWidth = .6; g.stroke();
            }
            g.beginPath(); g.arc(px, py, 2.4, 0, TAU); g.fillStyle = 'rgba(200,255,210,.95)'; g.fill();
            for (let k = 0; k < 14; k++) { const t = R() * TAU, l = r * (.2 + R() * .2); g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(t) * l, py + Math.sin(t) * l); g.strokeStyle = 'rgba(90,255,150,.25)'; g.lineWidth = .5; g.stroke(); }
        }
        for (let k = 0; k < 16; k++) { // condensed chromosomes (DAPI) on the metaphase plate
            const t = (R() - .5) * 1.5, cxk = c.x - uy * t * r * .5 + ux * (R() - .5) * 3, cyk = c.y + ux * t * r * .5 + uy * (R() - .5) * 3;
            g.save(); g.translate(cxk, cyk); g.rotate(ang + (R() - .5) * .5);
            g.beginPath(); g.ellipse(0, 0, 3.4 + R() * 1.6, 1.3, 0, 0, TAU); g.fillStyle = 'rgba(140,175,255,.95)'; g.fill();
            g.restore();
        }
    }

    // ---------- Cell membrane: the fluid-mosaic model, drawn molecule by molecule ----------
    const ballCache = {};
    function ball(col) {
        if (ballCache[col]) return ballCache[col];
        const n = 48, c = canvas(n, n), g = c.getContext('2d');
        const gr = g.createRadialGradient(n * .36, n * .3, n * .03, n * .5, n * .5, n * .5);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(.2, mix(col, 1.2)); gr.addColorStop(.6, col); gr.addColorStop(1, mix(col, .22));
        g.fillStyle = gr; g.beginPath(); g.arc(n / 2, n / 2, n / 2, 0, TAU); g.fill();
        return (ballCache[col] = c);
    }
    const dot = (g, col, x, y, r, al = 1) => { g.globalAlpha = al; g.drawImage(ball(col), x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };
    function membrane(g, S) {
        const R = rng(23);
        g.save(); g.translate(760, 200);
        const bg = g.createLinearGradient(0, -300, 0, 300); bg.addColorStop(0, '#071a42'); bg.addColorStop(1, '#020714');
        g.fillStyle = bg; g.fillRect(-460, -320, 920, 640);
        // proteins drifting in the cytoplasm, far out of focus: drawn small, then enlarged (cheap blur)
        const q = 8, far = canvas(920 / q, 640 / q), fg = far.getContext('2d');
        fg.scale(1 / q, 1 / q); fg.translate(460, 320);
        for (let k = 0; k < 26; k++) {
            const x = (R() - .5) * 900, y = 130 + R() * 180, col = R() < .5 ? '#2a3f9a' : '#5a3a9a';
            for (let i = 0; i < 9; i++) dot(fg, col, x + (R() - .5) * 40, y + (R() - .5) * 30, 7 + R() * 9, .55);
        }
        g.imageSmoothingQuality = 'high'; g.drawImage(far, -460, -320, 920, 640);
        g.rotate(-.16);
        const HR = 8.5, SP = 17, topY = -14, botY = 86, midY = (topY + botY) / 2, X0 = -560, X1 = 560;
        const HEAD = '#2f8cff';
        const proteins = [
            { x: -250, w: 30, top: -88, bot: 128, col: '#8a3cc6', dimer: false, sugar: true },
            { x: 70, w: 26, top: -80, bot: 122, col: '#c04aa8', dimer: true, sugar: true },
            { x: 330, w: 30, top: -70, bot: 132, col: '#7340cf', dimer: false, sugar: false }
        ];
        const inProtein = (x, pad) => proteins.some(p => Math.abs(x - p.x) < (p.dimer ? p.w * 1.6 : p.w) + pad);
        // the outer surface seen in perspective: rows of head groups receding
        for (let k = 6; k >= 1; k--) {
            const y = topY - k * 13, sc = 1 - k * .055, shade = .95 - k * .1;
            for (let x = X0 + (k & 1) * SP / 2 + k * 8; x < X1; x += SP * sc) if (!inProtein(x - k * 6, 2)) dot(g, HEAD, x, y, HR * sc, shade);
        }
        // fatty-acid tails: two per lipid, one kinked by a cis double bond
        const tails = (x, y0, dir, al) => {
            for (const [off, kink] of [[-2.4, false], [2.4, true]]) {
                const L = Math.abs(midY - y0) - 2, n = 14;
                g.beginPath(); g.moveTo(x + off, y0);
                let px = x + off, py = y0, ang = Math.PI / 2 * dir;
                for (let i = 1; i <= n; i++) {
                    if (kink && i === 6) ang += .5; // cis double bond
                    px += Math.cos(ang) * L / n; py += Math.sin(ang) * L / n;
                    g.lineTo(px + Math.sin(i * 1.9) * .9, py);
                }
                g.strokeStyle = `rgba(150,215,255,${al})`; g.lineWidth = 1.2; g.stroke();
            }
        };
        const front = [], back = [];
        for (let x = X0; x < X1; x += SP) { if (!inProtein(x, 6)) front.push(x); if (!inProtein(x + SP / 2, 6)) back.push(x + SP / 2); }
        g.lineCap = 'round';
        back.forEach(x => tails(x, topY + HR * .5, 1, .35));   // lipids one row further back
        front.forEach(x => tails(x - SP / 2, botY - HR * .5, -1, .35));
        front.forEach(x => tails(x, topY + HR * .7, 1, .8));
        back.forEach(x => tails(x, botY - HR * .7, -1, .8));
        // cholesterol tucked between the tails of each leaflet
        for (const [y0, dir] of [[topY + HR + 2, 1], [botY - HR - 2, -1]]) for (let k = 0; k < 9; k++) {
            const x = X0 + 60 + R() * (X1 - X0 - 120); if (inProtein(x, 14)) continue;
            for (let i = 0; i < 5; i++) dot(g, '#ffcc2e', x + (i & 1 ? 2.4 : -2.4) * .6, y0 + dir * i * 6.2, 3.4);
        }
        front.forEach(x => dot(g, HEAD, x, topY, HR));
        back.forEach(x => dot(g, HEAD, x, botY, HR, .92));
        // transmembrane proteins: lumpy, made of many residues, spanning both leaflets and sticking out
        for (const p of proteins) {
            const cores = p.dimer ? [p.x - p.w * .62, p.x + p.w * .62] : [p.x];
            const atoms = [];
            for (const ccx of cores) for (let i = 0; i < 420; i++) {
                const y = p.top + R() * (p.bot - p.top), t = (y - p.top) / (p.bot - p.top);
                const hw = p.w * (.62 + .28 * Math.sin(t * Math.PI * 2 + ccx) + .12) * (1 - .2 * Math.exp(-Math.pow((y - midY) / 30, 2))) * (.55 + .45 * Math.sin(Math.min(1, t * 1.2) * Math.PI) + .1);
                const z = R() * 2 - 1;
                atoms.push({ x: ccx + (R() - .5) * 2 * hw * Math.sqrt(1 - z * z * .5), y, z, r: 3.4 + R() * 2.6 });
            }
            atoms.sort((a1, a2) => a1.z - a2.z);
            for (const at of atoms) dot(g, mix(p.col, .75 + .45 * (at.z + 1) / 2), at.x, at.y, at.r);
        }
        // sugar chains (glycocalyx) on glycoproteins and glycolipids, branching like antennae
        const glycan = (x, y) => {
            let px = x, py = y;
            const cols = ['#71b8ff', '#9e8cff', '#5ea0ff'];
            for (let i = 0; i < 5; i++) { py -= 8.5; px += (R() - .5) * 3; dot(g, cols[i % 3], px, py, 4.6); }
            const arms = 2 + (R() < .5 ? 1 : 0);
            for (let a = 0; a < arms; a++) {
                let ax = px, ay = py; const ang = -Math.PI / 2 + (a - (arms - 1) / 2) * .75 + (R() - .5) * .2;
                for (let i = 0; i < 4; i++) { ax += Math.cos(ang) * 8.5; ay += Math.sin(ang) * 8.5; dot(g, cols[(i + a) % 3], ax, ay, 4.3); }
            }
        };
        proteins.filter(p => p.sugar).forEach(p => glycan(p.x + (R() - .5) * 8, p.top + 4));
        [-430, -80, 200, 470].forEach(x => { const fx = front.reduce((b, v) => Math.abs(v - x) < Math.abs(b - x) ? v : b, front[0]); glycan(fx, topY - HR * .6); });
        g.restore();
    }

    // ---------- Leaf under a stereo microscope (brightfield): green tissue, pale veins ----------
    function leaf(g, S) {
        const R = rng(31), cx = 1290, cy = 300;
        const bg = g.createRadialGradient(cx - 40, cy - 30, 40, cx, cy, 440);
        bg.addColorStop(0, '#79a62a'); bg.addColorStop(.55, '#4f7d14'); bg.addColorStop(1, '#25410a');
        g.fillStyle = bg; g.fillRect(cx - 380, cy - 320, 760, 640);
        // mesophyll: thousands of out-of-focus cells give the grainy green texture
        for (let k = 0; k < 5200; k++) {
            const x = cx + (R() - .5) * 760, y = cy + (R() - .5) * 640, r = 1.5 + R() * 4.5, light = R() < .5;
            g.beginPath(); g.arc(x, y, r, 0, TAU);
            g.fillStyle = light ? `rgba(170,210,70,${.08 + R() * .14})` : `rgba(20,50,5,${.1 + R() * .18})`; g.fill();
        }
        const veins = [];
        const branch = (x, y, ang, len, w, depth) => {
            const pts = [[x, y]], steps = Math.max(4, len / 8 | 0);
            for (let i = 1; i <= steps; i++) { ang += (R() - .5) * .22; x += Math.cos(ang) * len / steps; y += Math.sin(ang) * len / steps; pts.push([x, y]); }
            veins.push({ pts, w: w, taper: true });
            if (depth <= 0) return;
            for (let i = 3; i < pts.length - 2; i += 3) if (R() < .6) branch(pts[i][0], pts[i][1], ang + (R() < .5 ? -1 : 1) * (.8 + R() * .5), len * (.3 + R() * .15), w * .45, depth - 1);
        };
        // midrib, then secondary veins leaving it at an angle and arching towards the tip
        const mid = [];
        for (let t = -.05; t <= 1.05; t += .02) mid.push([960 + 640 * t - 40 * Math.sin(t * Math.PI), 610 - 600 * t + 50 * Math.sin(t * Math.PI)]);
        veins.push({ pts: mid, w: 13 });
        for (let k = 3; k < mid.length - 3; k += 5) {
            const [x, y] = mid[k], [x2, y2] = mid[k + 1], dir = Math.atan2(y2 - y, x2 - x);
            branch(x, y, dir - .9 + (R() - .5) * .2, 220 + R() * 70, 4.6, 0);
            branch(x, y, dir + .9 + (R() - .5) * .2, 220 + R() * 70, 4.6, 0);
        }
        // the fine reticulate net (areoles) with freely ending veinlets
        const step = 26, grid = {};
        for (let y = cy - 340; y < cy + 340; y += step) for (let x = cx - 400; x < cx + 400; x += step) grid[x + ',' + y] = [x + (R() - .5) * step * .75, y + (R() - .5) * step * .75];
        for (let y = cy - 340; y < cy + 340; y += step) for (let x = cx - 400; x < cx + 400; x += step) {
            const a = grid[x + ',' + y];
            for (const [ox, oy] of [[step, 0], [0, step]]) {
                const b = grid[(x + ox) + ',' + (y + oy)];
                if (!b || R() < .15) continue;
                const m1 = [a[0] + (b[0] - a[0]) * .33 + (R() - .5) * 7, a[1] + (b[1] - a[1]) * .33 + (R() - .5) * 7], m2 = [a[0] + (b[0] - a[0]) * .66 + (R() - .5) * 7, a[1] + (b[1] - a[1]) * .66 + (R() - .5) * 7];
                veins.push({ pts: [a, m1, m2, b], w: .9 + R() * .9 });
            }
            if (R() < .5) { const t = R() * TAU, l = step * (.25 + R() * .25); veins.push({ pts: [a, [a[0] + Math.cos(t) * l * .55 + (R() - .5) * 4, a[1] + Math.sin(t) * l * .55], [a[0] + Math.cos(t) * l, a[1] + Math.sin(t) * l]], w: .8 }); }
        }
        veins.sort((p, q) => p.w - q.w); // thin veins first, big veins on top
        // draw veins on their own layer, then lay it down twice: soft glow + sharp
        const layer = canvas(g.canvas.width, g.canvas.height), v2 = layer.getContext('2d');
        v2.setTransform(g.getTransform());
        v2.lineCap = 'round'; v2.lineJoin = 'round';
        const path = (pts, a0 = 0, a1 = pts.length) => { v2.beginPath(); for (let i = a0; i < a1; i++) i > a0 ? v2.lineTo(pts[i][0], pts[i][1]) : v2.moveTo(pts[i][0], pts[i][1]); };
        for (const v of veins) {
            const col = v.w > 4 ? '#e6dfa2' : v.w > 2 ? '#d8d58a' : 'rgba(214,218,128,.8)';
            if (v.taper) { // veins narrow as they run out towards the margin
                for (let i = 0; i < v.pts.length - 1; i++) { path(v.pts, i, i + 2); v2.strokeStyle = col; v2.lineWidth = v.w * (1 - .75 * i / v.pts.length); v2.stroke(); }
            } else { path(v.pts); v2.strokeStyle = col; v2.lineWidth = v.w; v2.stroke(); }
            if (v.w > 4) { path(v.pts); v2.strokeStyle = 'rgba(255,252,228,.5)'; v2.lineWidth = v.w * .28; v2.stroke(); }
        }
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
        if ('filter' in g) { g.filter = `blur(${2.5 * S}px)`; g.globalAlpha = .9; g.drawImage(layer, 0, 0); g.filter = `blur(${.5 * S}px)`; g.globalAlpha = 1; }
        g.drawImage(layer, 0, 0); g.filter = 'none';
        g.restore();
    }

    // ---------- Butterfly wing (light microscope): large iridescent scales with fine ridges ----------
    function scales(g, S) {
        const R = rng(41), cx = 470, cy = 700;
        g.fillStyle = '#0b0604'; g.fillRect(cx - 380, cy - 280, 760, 560);
        g.save(); g.translate(cx, cy); g.rotate(-.42);
        const L = 92, Wd = 54, hueAt = (x, y) => { // colour drifts across the wing in broad bands
            const t = (Math.sin(x / 170 + .8) + Math.sin(y / 120 - x / 260)) * .5;
            return [24, 48, 110, 205, 265, 300][Math.floor((t + 1) / 2 * 5.99)];
        };
        for (let j = 9; j >= -9; j--) for (let i = -9; i <= 9; i++) {
            const x = i * (Wd * .95) + (j & 1) * Wd * .48 + (R() - .5) * 4, y = j * L * .62 + (R() - .5) * 4;
            const h0 = hueAt(x, y) + (R() - .5) * 24, rot = (R() - .5) * .06;
            g.save(); g.translate(x, y); g.rotate(rot);
            const shape = () => { // socket end narrow, broad body, gently scalloped tip
                g.beginPath(); g.moveTo(-Wd * .3, -L / 2);
                g.quadraticCurveTo(-Wd * .52, -L * .3, -Wd * .5, L * .38);
                const n = 3; for (let k = 0; k < n; k++) { const x0 = -Wd * .5 + Wd * k / n; g.quadraticCurveTo(x0 + Wd / n / 2, L * .52, x0 + Wd / n, L * .38 + (k === n - 1 ? 0 : 2)); }
                g.quadraticCurveTo(Wd * .52, -L * .3, Wd * .3, -L / 2); g.closePath();
            };
            shape(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 8 * S; g.shadowOffsetY = 4 * S;
            const f = g.createLinearGradient(-Wd / 2, -L / 2, Wd / 2, L / 2); // thin-film colour shifts along the scale
            f.addColorStop(0, `hsla(${h0 - 30},90%,${30 + R() * 10}%,.95)`); f.addColorStop(.45, `hsla(${h0},95%,${52 + R() * 12}%,.92)`); f.addColorStop(1, `hsla(${h0 + 35},90%,${40 + R() * 15}%,.95)`);
            g.fillStyle = f; g.fill(); g.shadowColor = 'transparent';
            g.save(); shape(); g.clip();
            if (R() < .5) { const bd = g.createLinearGradient(0, -L / 2, 0, L / 2); bd.addColorStop(0, 'rgba(0,0,0,0)'); bd.addColorStop(.5 + (R() - .5) * .3, 'rgba(0,0,0,.35)'); bd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = bd; g.fillRect(-Wd, -L, Wd * 2, L * 2); }
            for (let k = -Wd / 2; k <= Wd / 2; k += 2.1) { g.beginPath(); g.moveTo(k * .62, -L / 2); g.lineTo(k, L / 2); g.strokeStyle = 'rgba(30,12,4,.38)'; g.lineWidth = .55; g.stroke(); g.beginPath(); g.moveTo(k * .62 + .7, -L / 2); g.lineTo(k + .7, L / 2); g.strokeStyle = 'rgba(255,235,200,.16)'; g.lineWidth = .4; g.stroke(); }
            for (let k = -L / 2; k < L / 2; k += 3) { g.beginPath(); g.moveTo(-Wd, k); g.lineTo(Wd, k); g.strokeStyle = 'rgba(0,0,0,.07)'; g.lineWidth = .4; g.stroke(); }
            g.restore();
            shape(); g.strokeStyle = 'rgba(150,95,55,.55)'; g.lineWidth = .9; g.stroke();
            g.restore();
        }
        g.restore();
    }

    // ---------- Shark skin (SEM): shield-shaped placoid scales, all pointing tail-ward ----------
    function denticles(g, S) {
        const R = rng(51), cx = 1120, cy = 720;
        g.fillStyle = '#4b4b47'; g.fillRect(cx - 350, cy - 270, 700, 540);
        for (let k = 0; k < 2500; k++) { g.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},${.05 + R() * .08})`; g.fillRect(cx - 350 + R() * 700, cy - 270 + R() * 540, 1.5, 1.5); }
        const outline = () => {
            g.beginPath(); g.moveTo(0, -27);
            g.bezierCurveTo(7, -20, 12, -15, 13, -9); g.bezierCurveTo(17, -6, 19, 2, 17, 8);
            g.bezierCurveTo(15, 15, 9, 21, 0, 22); g.bezierCurveTo(-9, 21, -15, 15, -17, 8);
            g.bezierCurveTo(-19, 2, -17, -6, -13, -9); g.bezierCurveTo(-12, -15, -7, -20, 0, -27); g.closePath();
        };
        for (let j = -1; j < 20; j++) for (let i = -1; i < 22; i++) {
            const x = cx - 350 + i * 34 + (j & 1) * 17 + (R() - .5) * 5, y = cy - 270 + j * 29 + (R() - .5) * 5;
            g.save(); g.translate(x, y); g.rotate(.12 + (R() - .5) * .12); const k = .85 + R() * .25; g.scale(k, k);
            outline(); g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 7 * S; g.shadowOffsetX = 2 * S; g.shadowOffsetY = 5 * S;
            const f = g.createRadialGradient(-6, -10, 2, 0, 0, 26); f.addColorStop(0, '#dedcd6'); f.addColorStop(.55, '#a3a19b'); f.addColorStop(1, '#5d5c57');
            g.fillStyle = f; g.fill(); g.shadowColor = 'transparent';
            g.save(); outline(); g.clip();
            for (const [x0, x1] of [[0, 0], [-8, -10], [8, 10]]) { // three low keels
                g.beginPath(); g.moveTo(x0 * .5, -22); g.quadraticCurveTo(x0, -2, x1, 18); g.strokeStyle = 'rgba(60,60,56,.35)'; g.lineWidth = 3; g.stroke();
                g.beginPath(); g.moveTo(x0 * .5 - 1, -22); g.quadraticCurveTo(x0 - 1.2, -2, x1 - 1.2, 18); g.strokeStyle = 'rgba(255,255,250,.3)'; g.lineWidth = 1.4; g.stroke();
            }
            for (let n = 0; n < 40; n++) { g.fillStyle = `rgba(${R() < .5 ? '40,40,36' : '255,255,250'},${.12 + R() * .18})`; g.beginPath(); g.arc((R() - .5) * 34, (R() - .5) * 46, .5 + R() * .9, 0, TAU); g.fill(); }
            g.restore();
            outline(); g.strokeStyle = 'rgba(255,255,250,.5)'; g.lineWidth = 1.1; g.stroke(); // SEM edge brightening
            g.restore();
        }
    }

    // ---------- Gecko toe (SEM): fans of setae arching off each lamella, frayed tips ----------
    function setae(g) {
        const R = rng(61), cx = 1500, cy = 620;
        g.fillStyle = '#1c1b19'; g.fillRect(cx - 300, cy - 340, 600, 680);
        g.lineCap = 'round';
        for (let band = 0; band < 6; band++) {
            const baseY = x => cy - 280 + band * 118 + 34 * Math.sin((x - cx) / 180 + band);
            const hairs = [];
            for (let k = 0; k < 170; k++) {
                const bx = cx - 310 + (k / 170) * 620 + (R() - .5) * 4, by = baseY(bx), l = 135 + R() * 50;
                for (let q = 0; q < 3; q++) hairs.push({ x: bx + q * 2.2, y: by + R() * 3, l: l * (.94 + R() * .12), z: R() });
            }
            hairs.sort((a, b) => a.z - b.z);
            for (const h of hairs) {
                const ex = h.x + h.l * .78, ey = h.y - h.l * .02, c1x = h.x + h.l * .04, c1y = h.y - h.l * .72, c2x = h.x + h.l * .62, c2y = h.y - h.l * .62;
                const curve = (o, w, col) => { g.beginPath(); g.moveTo(h.x + o, h.y); g.bezierCurveTo(c1x + o, c1y + o, c2x + o, c2y + o, ex + o, ey); g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
                const t = 120 + h.z * 90 | 0;
                curve(0, 3.4, `rgba(30,29,27,.9)`);
                curve(-.4, 2.4, `rgb(${t},${t - 4},${t - 10})`);
                curve(-.9, .8, `rgba(240,236,228,${.35 + h.z * .4})`);
                for (let s2 = 0; s2 < 6; s2++) { // spatulae: the tip splits into a fine brush
                    const a = .9 + s2 * .14 + (R() - .5) * .1, ll = 6 + R() * 5;
                    g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex + Math.cos(a) * ll * .5, ey + Math.sin(a) * ll); g.strokeStyle = `rgba(${t + 40},${t + 36},${t + 30},.6)`; g.lineWidth = .5; g.stroke();
                }
            }
            // the lamella's fibrous rim
            for (let x = cx - 300; x < cx + 300; x += 2) { const y = baseY(x); g.fillStyle = `rgba(${150 + R() * 60 | 0},${145 + R() * 60 | 0},${135 + R() * 60 | 0},.7)`; g.fillRect(x, y - 2 + R() * 6, 1.6, 1.6); }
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
        region(g, S, { cx: 1290, cy: 300, rx: 360, ry: 300 }, leaf);
        region(g, S, { cx: 760, cy: 200, rx: 400, ry: 260 }, membrane, { fade: .7 });
        // scale bars (each specimen is shown at its own magnification)
        g.save(); g.scale(S, S);
        for (const [x, y, len, label] of [[330, 470, 55, '5 mm'], [540, 420, 100, '5 nm'], [1390, 95, 80, '500 µm'], [610, 905 - 40, 50, '100 µm'], [1250, 880, 50, '200 µm'], [1560, 880, 42, '50 µm']]) {
            g.fillStyle = 'rgba(2,5,12,.55)'; g.fillRect(x - 6, y - 18, len + 12, 26);
            g.fillStyle = '#fff'; g.fillRect(x, y, len, 3);
            g.font = '600 11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(label, x + len / 2, y - 5);
        }
        g.restore();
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
    function renderDNA(g, { cx, h, worldTop = 0, totalH = Infinity, amp, lam, phase = 0, tube, fadeEnds = 90, zones = [] }) {
        const groove = 2.25, items = [];
        // replication bubble: near an open zone the strands unwind and move apart
        const W = lam * .55, D = amp * 1.25;
        const open = wy => { let m = 0; for (const z of zones) m = Math.max(m, z.k * Math.exp(-Math.pow((wy - z.y) / W, 2))); return m; };
        const sx = (a, s, side) => cx - amp * Math.sin(a) * (1 - s) + side * s * D;
        const sz = (a, s) => Math.cos(a) * (1 - s) + s * .6;
        const fade = wy => fadeEnds ? Math.max(0, Math.min(1, wy / fadeEnds, (totalH - wy) / fadeEnds)) : 1;
        // backbone as short runs of tube, so the strands can pass in front of and behind each other
        const step = Math.max(2, tube * .4), RUN = 6;
        const y0 = Math.floor(worldTop / (step * RUN)) * step * RUN - step * RUN, yEnd = worldTop + h + step * RUN;
        for (let s = 0; s < 2; s++) for (let wy = y0; wy < yEnd; wy += step * RUN) {
            const pts = [];
            let zs = 0;
            for (let i = -1; i <= RUN + 1; i++) { // one step of overlap each side hides the joins
                const yy = Math.max(0, Math.min(totalH, wy + i * step)), a = yy / lam * TAU + phase + s * groove, op = open(yy);
                pts.push([sx(a, op, s ? 1 : -1), yy - worldTop]); zs += sz(a, op);
            }
            if (wy + step * RUN < 0 || wy > totalH) continue;
            items.push({ t: 0, pts, z: zs / (RUN + 3), f: fade(Math.max(0, Math.min(totalH, wy + step * RUN / 2))) });
        }
        const bp = lam / 10.5; // B-DNA: 10.5 base pairs per helical turn
        for (let n = Math.floor(worldTop / bp) - 1; n * bp < worldTop + h + bp; n++) {
            const wy = n * bp + bp / 2; if (wy < 0 || wy > totalH) continue;
            const th = wy / lam * TAU + phase, op = open(wy), za = sz(th, op), zb = sz(th + groove, op);
            items.push({ t: 1, xa: sx(th, op, -1), xb: sx(th + groove, op, 1), y: wy - worldTop, z: Math.min(za, zb) - .15, za, zb, b: seq(n), f: fade(wy), op });
        }
        items.sort((p, q) => p.z - q.z);
        const lerp = (c1, c2, t) => `rgb(${c1.map((v, i) => Math.round(v + (c2[i] - v) * t)).join(',')})`;
        const RIM = [[6, 16, 52], [10, 30, 110]], BODY = [[18, 42, 120], [40, 98, 236]], SHEEN = [[70, 110, 200], [170, 205, 255]];
        g.lineCap = 'round';
        for (const it of items) {
            const depth = (it.z + 1) / 2;
            if (it.t === 0) {
                const r = tube, P = it.pts;
                const offs = P.map((p, i) => { // per-point normal towards the light
                    const q = P[Math.min(P.length - 1, i + 1)], o = P[Math.max(0, i - 1)], dx = q[0] - o[0], dy = q[1] - o[1], L = Math.hypot(dx, dy) || 1;
                    let nx = -dy / L, ny = dx / L; if (ny > 0) { nx = -nx; ny = -ny; } return [nx, ny]; // light from above: the strand is never horizontal, so it never flips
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
                // purines (A, G: two rings) are longer than pyrimidines (T, C: one ring)
                const purine = it.b === 'A' || it.b === 'G', span = it.xb - it.xa, dir = Math.sign(span || 1);
                const gap = Math.max(2, tube * .32), u = Math.min(1, it.op * 1.7);
                // when unzipped, the pair breaks: each base stays on its own strand as a short stub
                const lenA = (Math.abs(span) * (purine ? .56 : .44) - gap / 2) * (1 - u) + tube * (purine ? 2.6 : 2.1) * u;
                const lenB = (Math.abs(span) * (purine ? .44 : .56) - gap / 2) * (1 - u) + tube * (purine ? 2.1 : 2.6) * u;
                g.globalAlpha = it.f;
                cyl(it.xa, it.xa + dir * lenA, BASE[it.b], it.za);
                cyl(it.xb - dir * lenB, it.xb, BASE[PAIR[it.b]], it.zb);
                if (u < .25) { // hydrogen bonds across the gap: A–T has 2, G–C has 3
                    const split = it.xa + dir * (lenA + gap / 2), hb = (it.b === 'A' || it.b === 'T') ? 2 : 3;
                    g.strokeStyle = `rgba(235,245,255,${(.55 + .4 * depth) * (1 - u * 4)})`; g.lineWidth = Math.max(.6, tube * .09); g.lineCap = 'butt';
                    for (let i = 0; i < hb; i++) { const yy = it.y + (i - (hb - 1) / 2) * half * .62; g.beginPath(); g.moveTo(split - gap / 2, yy); g.lineTo(split + gap / 2, yy); g.stroke(); }
                }
            }
        }
        g.globalAlpha = 1;
    }

    function drawHelix(cv, worldTop, totalH, phase, zones = []) {
        const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
        if (!w || !h) return;
        if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
        const g = cv.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
        const k = Math.min(1, Math.max(.4, w / 200));
        const amp = w * .3, tube = 9 * k;
        renderDNA(g, { cx: w / 2, h, worldTop, totalH, amp, lam: 1.7 * (2 * amp + 2 * tube), phase, tube, zones });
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
            renderDNA(sg, { cx: wdt / 2, h: len, totalH: len, amp, lam: 1.7 * (2 * amp + 2 * tube), phase: x, tube, fadeEnds: 200 });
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

    // ---------- A full-bleed panel of one specimen (used as the About magazine cover) ----------
    const PANELS = { leaf: [1290, 300, 720, 600, leaf], scales: [470, 700, 740, 540, scales] };
    function paintPanel(name, S) {
        const [cx, cy, w, h, paint] = PANELS[name] || PANELS.leaf;
        const c = canvas(w * S, h * S), g = c.getContext('2d');
        g.scale(S, S); g.translate(-(cx - w / 2), -(cy - h / 2));
        paint(g, S);
        return c;
    }

    // ---------- Run the heavy painting in a worker so the page never freezes ----------
    if (IN_WORKER) {
        self.onmessage = e => {
            const { id, job, scale } = e.data;
            if (job === 'field' || job.startsWith('panel:')) {
                // painted once, then saved as a picture so later visits skip the painting
                const c = job === 'field' ? paintField(canvas(1, 1), scale) : paintPanel(job.slice(6), scale);
                c.convertToBlob({ type: 'image/webp', quality: .92 }).then(blob => self.postMessage({ id, job, blob }));
            } else if (job === 'ambient') {
                paintAmbient(blob => self.postMessage({ id, job, blob }));
            }
        };
        return;
    }
    let worker = null, nextId = 0;
    // a page served sandboxed (as on the IITB server) may not start a worker from a script URL, but it may start one
    // from a small inline script that loads this file, which keeps the painting off the page
    function makeWorker() {
        try { return new Worker(SELF_URL); } catch (err) {
            const src = "importScripts(" + JSON.stringify(SELF_URL) + ");";
            return new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
        }
    }
    function inWorker(job, scale) {
        const id = ++nextId;
        return new Promise((resolve, reject) => {
            try {
                if (typeof OffscreenCanvas === 'undefined' || !SELF_URL || !('transferToImageBitmap' in OffscreenCanvas.prototype)) throw new Error('no offscreen');
                worker = worker || makeWorker();
                const onMsg = e => { if (e.data.id !== id) return; worker.removeEventListener('message', onMsg); resolve(e.data); };
                worker.addEventListener('message', onMsg);
                worker.addEventListener('error', reject, { once: true });
                worker.postMessage({ id, job, scale });
            } catch (err) { reject(err); }
        });
    }
    // Paint the slide and the backdrop off the main thread, and keep the finished pictures in the browser's
    // cache: the painting takes a few seconds, so later visits (and the Home transition) show them at once.
    const VER = 'v1', CACHE = 'gv-art';
    const keyURL = k => new URL('__gv-art/' + k + '-' + VER + '.webp', document.baseURI).href;
    const toBlob = c => new Promise(r => c.toBlob ? c.toBlob(r, 'image/webp', .92) : c.convertToBlob({ type: 'image/webp', quality: .92 }).then(r));
    // without a cache (a sandboxed page, as on the IITB server) the pictures are kept with the tab's other saved state
    const tabKey = k => 'gvArtData-' + k + '-' + VER;
    const toDataURL = b => new Promise((ok, fail) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = fail; r.readAsDataURL(b); });
    const fromDataURL = d => { const [head, b64] = d.split(','), bin = atob(b64), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: (head.match(/data:([^;]+)/) || [])[1] || 'image/webp' }); };
    async function cachedBlob(key, make) {
        let store = null;
        try { store = await caches.open(CACHE); const hit = await store.match(keyURL(key)); if (hit) return await hit.blob(); } catch { /* no cache storage */ }
        if (!store && window.__gvStorageShim) try { const d = localStorage.getItem(tabKey(key)); if (d) return fromDataURL(d); } catch { /* not kept */ }
        const blob = await make();
        try {
            if (store && blob) { await store.put(keyURL(key), new Response(blob, { headers: { 'content-type': 'image/webp' } })); markReady(key); }
            else if (blob && window.__gvStorageShim) { localStorage.setItem(tabKey(key), await toDataURL(blob)); markReady(key); }
        } catch { /* full or blocked */ }
        return blob;
    }
    function markReady(key) { try { localStorage.setItem('gvArt-' + key, VER); } catch { /* ignore */ } }
    const memo = {};
    function fieldImage(scale) {
        return memo['f' + scale] || (memo['f' + scale] = cachedBlob('field-' + scale, () => inWorker('field', scale).then(d => d.blob)
            .catch(() => new Promise(r => setTimeout(() => r(toBlob(paintField(document.createElement('canvas'), scale))), 50))))
            .then(b => createImageBitmap(b))
            .catch(() => paintField(document.createElement('canvas'), scale)));
    }
    function panelImage(name, scale) {
        const key = 'p' + name + scale;
        return memo[key] || (memo[key] = cachedBlob('panel-' + name + '-' + scale, () => inWorker('panel:' + name, scale).then(d => d.blob)
            .catch(() => new Promise(r => setTimeout(() => r(toBlob(paintPanel(name, scale))), 30))))
            .then(b => createImageBitmap(b))
            .catch(() => paintPanel(name, scale)));
    }
    function ambientURL() {
        return memo.amb || (memo.amb = cachedBlob('ambient', () => inWorker('ambient').then(d => d.blob)
            .catch(() => new Promise(r => setTimeout(() => paintAmbient(r), 50))))
            .then(b => URL.createObjectURL(b)));
    }
    // true when the home slide for this screen size is already saved
    function ready() { const s = window.innerWidth < 860 ? 1.1 : 1.5; try { return localStorage.getItem('gvArt-field-' + s) === VER && localStorage.getItem('gvArt-ambient') === VER; } catch { return false; } }
    // paint and save the home pictures ahead of time (called on other pages while they are idle)
    // (only where the pictures can be kept: the browser's cache, or the tab's saved state on a sandboxed page)
    const canKeep = () => { try { if (typeof caches !== 'undefined' && caches) return true; } catch { /* sandboxed */ } return !!window.__gvStorageShim; };
    function warm() { if (ready() || !canKeep()) return; fieldImage(window.innerWidth < 860 ? 1.1 : 1.5).catch(() => {}); ambientURL().catch(() => {}); }

    window.GVArt = { paintField, drawHelix, paintAmbient, fieldImage, panelImage, ambientURL, ready, warm, W, H };
})();
