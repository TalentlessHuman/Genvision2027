/* Sponsor shelf in real 3D (WebGL, three.js).
   Each bottle is lathe-turned glass with refraction and reflections, liquid inside, a label wrapped round the
   glass (a canvas texture: the sponsor's logo, or the reagent's name), a ridged screw cap and a soft shadow.
   The HTML bottles stay in the page for layout, links and screen readers; this canvas draws over them.
   A plain script (no modules): home.js loads js/vendor/three.min.js first, which sets window.THREE.
   Angles come from wireBottles in home.js (li._a, in degrees), so hover and the slow turning still work. */
(function () {
'use strict';
const THREE = window.THREE;
const { RoomEnvironment } = THREE;


const TILT = THREE.MathUtils.degToRad(13);

function sectionColour(f) { // the section's own CSS gradient: #02060f → #071226 (60%) → #02060f
    const a = [2, 6, 15], b = [7, 18, 38];
    const t = f < .6 ? Math.max(0, f) / .6 : 1 - Math.min(1, (f - .6) / .4);
    return a.map((v, i) => Math.round(v + (b[i] - v) * t));
}

function wallTexture(width, height, sectionTop, sectionHeight, glowY) {
    const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(width / 2)); c.height = Math.max(2, Math.round(height / 2));
    const g = c.getContext('2d');
    for (let y = 0; y < c.height; y++) { const [r, gg, b] = sectionColour((sectionTop + y * 2) / sectionHeight); g.fillStyle = `rgb(${r},${gg},${b})`; g.fillRect(0, y, c.width, 1); }
    // a soft lab light behind the shelf, so the glass has something to bend
    g.save(); g.translate(c.width / 2, glowY / 2); g.scale(1, .42);
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, c.width * .42);
    glow.addColorStop(0, 'rgba(92,225,230,.20)'); glow.addColorStop(.5, 'rgba(60,140,200,.08)'); glow.addColorStop(1, 'rgba(60,140,200,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(0, 0, c.width * .42, 0, Math.PI * 2); g.fill(); g.restore();
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

function shadowTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(0,0,0,.75)'); grad.addColorStop(.45, 'rgba(0,0,0,.4)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
}

// label art, drawn at 3 px per CSS px
function labelCanvas(widthPx, heightPx) {
    const c = document.createElement('canvas'); c.width = Math.round(widthPx * 3); c.height = Math.round(heightPx * 3);
    return [c, c.getContext('2d')];
}
function paperGrain(g, w, h, alpha) {
    for (let i = 0; i < w * h / 90; i++) { g.fillStyle = `rgba(80,60,30,${Math.random() * alpha})`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
}
function reagentLabel(widthPx, heightPx, name, sub, band) {
    const [c, g] = labelCanvas(widthPx, heightPx), W = c.width, H = c.height;
    g.fillStyle = '#f3efe2'; g.fillRect(0, 0, W, H); paperGrain(g, W, H, .08);
    g.fillStyle = band; g.fillRect(0, H * .08, W, H * .1); g.fillRect(0, H * .82, W, H * .05);
    g.fillStyle = '#18233a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${Math.round(H * .32)}px 'Courier Prime', 'Courier New', monospace`; g.fillText(name, W / 2, H * .44, W * .86);
    g.fillStyle = '#39435a'; g.font = `700 ${Math.round(H * .18)}px 'Courier Prime', 'Courier New', monospace`; g.fillText(sub, W / 2, H * .66);
    return c;
}
function loadImage(src) {
    return new Promise((ok, fail) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = fail; im.src = src; });
}
async function sponsorLabel(widthPx, heightPx, { logo, name, tier }) {
    const [c, g] = labelCanvas(widthPx, heightPx), W = c.width, H = c.height;
    let im = null, bg = '#ffffff', dark = false;
    if (logo) try {
        im = await loadImage(logo);
        const p = document.createElement('canvas'); p.width = p.height = 16; const pg = p.getContext('2d'); pg.drawImage(im, 0, 0, 16, 16);
        const px = [[0, 0], [15, 0], [0, 15], [15, 15]].map(([x, y]) => pg.getImageData(x, y, 1, 1).data);
        if (px.every(q => q[3] > 230) && Math.max(...[0, 1, 2].map(i => Math.max(...px.map(q => q[i])) - Math.min(...px.map(q => q[i])))) < 40) {
            const avg = i => Math.round(px.reduce((s, q) => s + q[i], 0) / 4);
            bg = `rgb(${avg(0)},${avg(1)},${avg(2)})`; dark = (avg(0) * 299 + avg(1) * 587 + avg(2) * 114) / 1000 < 128;
        }
    } catch (e) { im = null; }
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    if (!dark) paperGrain(g, W, H, .04);
    const textH = tier ? H * .2 : 0, boxW = W * .8, boxH = H * .74 - textH;
    if (im) {
        const s = Math.min(boxW / im.width, boxH / im.height);
        g.drawImage(im, (W - im.width * s) / 2, H * .1 + (boxH - im.height * s) / 2, im.width * s, im.height * s);
    } else {
        g.fillStyle = dark ? '#fff' : '#0e1a33'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${Math.round(H * .2)}px Poppins, sans-serif`; g.fillText(name, W / 2, H * .1 + boxH / 2, boxW);
    }
    if (tier) {
        g.fillStyle = dark ? '#cfeff5' : '#0d6b7a'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${Math.round(H * .1)}px 'Courier Prime', 'Courier New', monospace`;
        g.fillText(tier.toUpperCase().split('').join(String.fromCharCode(8202)), W / 2, H * .86);
    }
    return c;
}

function capGeometry(radius, height) { // a ridged screw cap
    const shape = new THREE.Shape(), teeth = 64;
    for (let i = 0; i <= teeth * 2; i++) {
        const a = i / (teeth * 2) * Math.PI * 2, r = i % 2 ? radius * .965 : radius;
        i ? shape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: height - radius * .12, bevelEnabled: true, bevelThickness: radius * .06, bevelSize: radius * .04, bevelSegments: 3, curveSegments: 1 });
    geo.rotateX(-Math.PI / 2); geo.translate(0, radius * .06, 0);
    return geo;
}

async function mountShelf3D(shelf) {
    const row = shelf.querySelector('.gv-shelf-row'), section = shelf.closest('.gv-shelf-sec');
    const items = [...row.querySelectorAll('.gv-b3')];
    if (!items.length) return null;
    const canvas = document.createElement('canvas');
    canvas.className = 'gv-shelf-gl'; canvas.setAttribute('aria-hidden', 'true');
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' }); }
    catch (e) { return null; }
    shelf.appendChild(canvas);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
    scene.environmentIntensity = .8;
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-500, 700, 900); scene.add(key);
    const rim = new THREE.DirectionalLight(0x9fe9ff, 1.4); rim.position.set(600, 300, -700); scene.add(rim);
    scene.add(new THREE.AmbientLight(0x6a7fa0, .35));

    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 6000);
    scene.add(camera);
    const wallMat = new THREE.MeshBasicMaterial({ toneMapped: false });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), wallMat); camera.add(wall);

    const shelfMat = new THREE.MeshPhysicalMaterial({ color: 0x3a4049, metalness: .9, roughness: .3, clearcoat: .3, clearcoatRoughness: .3 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), shelfMat); scene.add(board);
    const shadowTex = shadowTexture();

    // one bottle per HTML bottle
    const bottles = await Promise.all(items.map(async li => {
        const d = li.dataset, sponsor = d.kind === 'sponsor', amber = d.glass === 'amber';
        const w = li.getBoundingClientRect().width || 120, r = w / 2;
        const H = w * (sponsor ? .92 : 1.0), neckR = r * (sponsor ? .42 : .36), shoulderY = H * .72, neckY = H * .9;
        const pts = [[0, 0], [r * .82, 0], [r * .95, r * .02], [r, r * .1], [r, shoulderY]];
        for (let i = 1; i <= 12; i++) { const t = i / 12 * Math.PI / 2; pts.push([neckR + (r - neckR) * Math.cos(t), shoulderY + (neckY - shoulderY) * Math.sin(t)]); }
        pts.push([neckR, H], [neckR * 1.1, H + 2], [neckR * 1.1, H + w * .04], [neckR * .85, H + w * .045]);
        const glassGeo = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 96);
        const glass = new THREE.Mesh(glassGeo, new THREE.MeshPhysicalMaterial({ // thin glass: see-through, with reflections
            color: amber ? 0x7a3a06 : 0xdff3f8, metalness: 0, roughness: .03, transparent: true, opacity: amber ? .5 : .2, depthWrite: false,
            specularIntensity: 1, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 2.2, side: THREE.DoubleSide
        }));
        glass.renderOrder = 2;
        const level = H * (sponsor ? .6 : .62), lr = r * .965;
        const liqPts = [[0, r * .06], [lr * .9, r * .06], [lr, r * .14], [lr, level - 3], [lr * .97, level], [0, level]];
        const liquid = new THREE.Mesh(new THREE.LatheGeometry(liqPts.map(([x, y]) => new THREE.Vector2(x, y)), 96), new THREE.MeshPhysicalMaterial({
            color: 0xffffff, roughness: .04, transmission: 1, thickness: r * 1.6, ior: 1.34,
            attenuationColor: new THREE.Color(d.liquid || '#7fc8ff'), attenuationDistance: r * (amber ? .5 : .7), specularIntensity: .6, envMapIntensity: .5
        }));
        const capH = w * (sponsor ? .13 : .17), capR = neckR * 1.22;
        const cap = new THREE.Mesh(capGeometry(capR, capH), new THREE.MeshPhysicalMaterial({
            color: sponsor ? 0x11899b : 0x17191d, roughness: .35, clearcoat: .6, clearcoatRoughness: .25 }));
        cap.position.y = H - w * .01;
        // the label: a strip of a cylinder just outside the glass
        const theta = sponsor ? 2.1 : 1.9, lh = H * (sponsor ? .4 : .3), ly = H * (sponsor ? .34 : .3);
        const arc = r * theta;
        const art = sponsor ? await sponsorLabel(arc, lh, { logo: d.logo, name: d.name, tier: d.tier })
            : reagentLabel(arc, lh, d.name || '', d.sub || '', amber ? '#b0651c' : '#2f7fb8');
        const tex = new THREE.CanvasTexture(art); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        const label = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.008, r * 1.008, lh, 64, 1, true, -theta / 2, theta),
            new THREE.MeshPhysicalMaterial({ map: tex, roughness: .55, clearcoat: .15 }));
        label.position.y = ly;
        const shadow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.5, w * .7), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: .9 }));
        shadow.rotation.x = -Math.PI / 2; shadow.position.y = .6;
        const group = new THREE.Group(); group.add(liquid, glass, label, cap);
        scene.add(group, shadow);
        return { li, group, shadow, w };
    }));

    let W = 0, Hc = 0;
    const layout = () => {
        const sr = shelf.getBoundingClientRect(), cr = canvas.getBoundingClientRect();
        if (!cr.width || !cr.height) return;
        W = cr.width; Hc = cr.height;
        renderer.setSize(W, Hc, false);
        camera.left = -W / 2; camera.right = W / 2; camera.top = Hc / 2; camera.bottom = -Hc / 2;
        const rowBottom = row.getBoundingClientRect().bottom - cr.top; // the shelf's top edge, in canvas px
        const yc = (rowBottom - Hc / 2) / Math.cos(TILT), D = 2500;
        camera.position.set(0, yc + D * Math.sin(TILT), D * Math.cos(TILT)); camera.lookAt(0, yc, 0);
        camera.updateProjectionMatrix();
        wall.position.set(0, 0, -(D + 900)); wall.scale.set(W, Hc, 1);
        const sec = section.getBoundingClientRect();
        wallMat.map?.dispose(); wallMat.map = wallTexture(W, Hc, cr.top - sec.top, sec.height, rowBottom - Math.max(...items.map(li => li.getBoundingClientRect().width)) * .45); wallMat.needsUpdate = true;
        const maxW = Math.max(...items.map(li => li.getBoundingClientRect().width));
        board.scale.set(W, 12, maxW * .8); board.position.set(0, -6, 0);
        bottles.forEach(b => {
            const lr = b.li.getBoundingClientRect();
            const x = lr.left + lr.width / 2 - (cr.left + W / 2);
            const k = lr.width / b.w; // bottles were built at their first size; scale them with the layout
            b.group.visible = b.shadow.visible = lr.width > 0;
            b.group.scale.setScalar(k || 1); b.shadow.scale.setScalar(k || 1);
            b.group.position.set(x, 0, 0); b.shadow.position.x = x + b.w * k * .08;
        });
    };
    layout();
    shelf.classList.add('is-3d');

    let raf = 0, visible = true;
    const frame = () => {
        bottles.forEach(b => { b.group.rotation.y = THREE.MathUtils.degToRad(-(b.li._a || 0)); });
        renderer.render(scene, camera);
        raf = visible ? requestAnimationFrame(frame) : 0;
    };
    frame();
    if ('ResizeObserver' in window) new ResizeObserver(() => { layout(); if (!raf) renderer.render(scene, camera); }).observe(shelf);
    if ('IntersectionObserver' in window) new IntersectionObserver(([en]) => {
        visible = en.isIntersecting; if (visible && !raf) raf = requestAnimationFrame(frame);
    }).observe(shelf);
    return renderer;
}

window.GvShelf3d = { mountShelf3D };
})();
