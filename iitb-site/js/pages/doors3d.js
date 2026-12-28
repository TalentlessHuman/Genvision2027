/* Stay & Food menu transition in real 3D (WebGL, three.js): a pair of varnished wooden doors slides shut over the
   page, the view moves in to the brass lock, a key flies in, slides into the cylinder and turns with a click, the
   view pulls back and the doors swing open (the key still in the lock) onto the Stay & Food title.
   common.js loads this script (and js/vendor/three.min.js first) when the browser is idle and keeps the CSS version for when it isn't ready. */
(function () {
'use strict';
const THREE = window.THREE;
const { RoomEnvironment } = THREE;


const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const clamp01 = t => Math.max(0, Math.min(1, t));
const span = (t, a, b) => clamp01((t - a) / (b - a));

let woodCanvas = null;
function woodGrain() { // vertical grain, drawn once per page
    if (woodCanvas) return woodCanvas;
    const c = document.createElement('canvas'); c.width = 1024; c.height = 2048;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, c.width, 0);
    bg.addColorStop(0, '#5b3518'); bg.addColorStop(.35, '#6d4220'); bg.addColorStop(.6, '#62391b'); bg.addColorStop(1, '#552f15');
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 340; i++) {
        const x0 = rnd() * c.width, amp = 4 + rnd() * 16, f = .002 + rnd() * .004, ph = rnd() * 6.28, dark = rnd() < .62;
        g.strokeStyle = dark ? `rgba(35,18,6,${.05 + rnd() * .16})` : `rgba(160,104,56,${.04 + rnd() * .10})`;
        g.lineWidth = .6 + rnd() * (dark ? 2.6 : 1.6);
        g.beginPath();
        for (let y = 0; y <= c.height; y += 16) {
            const x = x0 + Math.sin(y * f + ph) * amp + Math.sin(y * f * 3.7 + ph * 2) * amp * .25;
            y ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke();
    }
    for (let i = 0; i < 14; i++) { // a few darker streaks and pores
        const x = rnd() * c.width, w = 10 + rnd() * 40;
        const lg = g.createLinearGradient(x - w, 0, x + w, 0);
        lg.addColorStop(0, 'rgba(40,20,6,0)'); lg.addColorStop(.5, `rgba(40,20,6,${.08 + rnd() * .1})`); lg.addColorStop(1, 'rgba(40,20,6,0)');
        g.fillStyle = lg; g.fillRect(x - w, 0, w * 2, c.height);
    }
    const img = g.getImageData(0, 0, c.width, c.height), d = img.data;
    for (let p = 0; p < d.length; p += 4) { const n = (rnd() - .5) * 14; d[p] += n; d[p + 1] += n * .8; d[p + 2] += n * .6; }
    g.putImageData(img, 0, 0);
    return (woodCanvas = c);
}

// UVs from local x/y (metres), so the grain keeps its scale on every part of the door
function planarUV(geo, ox = 0, oy = 0) {
    const pos = geo.attributes.position, uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) + ox; uv[i * 2 + 1] = pos.getY(i) + oy; }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return geo;
}
function roundRect(w, h, r) {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
}

function keyShape() { // a pin-tumbler key in its own plane: blade along +x from the shoulder (x = 0), bow at negative x
    const s = new THREE.Shape();
    const B = -.019, R = .0155, n = .0062;
    s.moveTo(0, -.0047); s.lineTo(.0395, -.0047); s.lineTo(.0438, -.0012); s.lineTo(.0428, .0012);
    const cuts = [[.040, .0028], [.0365, .0042], [.033, .0019], [.029, .0042], [.0255, .0024], [.0215, .0042], [.018, .0016], [.014, .0042], [.0105, .0026], [.0065, .0042], [.002, .0042]];
    cuts.forEach(([x, y]) => s.lineTo(x, y));
    s.lineTo(.002, .0064); s.lineTo(-.0035, .0064);
    const a = Math.asin(n / R);
    s.absarc(B, 0, R, a, Math.PI * 2 - a, false);
    s.lineTo(-.0035, -.0064); s.lineTo(.002, -.0064); s.lineTo(.002, -.0047); s.lineTo(0, -.0047);
    const hole = new THREE.Path(); hole.absarc(B - .0072, 0, .0036, 0, Math.PI * 2, true); s.holes.push(hole);
    return s;
}

function playDoors(stage, { lite = false, T = 1 } = {}) {
    const vw = window.innerWidth, vh = window.innerHeight;
    const canvas = document.createElement('canvas'); canvas.className = 'gv-fx-doors3d';
    stage.appendChild(canvas);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }); // kept so the last frame can be handed to the next page
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 2));
    renderer.setSize(vw, vh, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), .04).texture;
    scene.environment = envTex; scene.environmentIntensity = .5;

    // camera framing: the closed doors fill the screen exactly
    const D = 3.4, Hvis = 2.25, fov = 2 * Math.atan(Hvis / 2 / D) * 180 / Math.PI;
    const camera = new THREE.PerspectiveCamera(fov, vw / vh, .01, 30);
    const Wvis = Hvis * vw / vh, Hd = Hvis * 1.06, Wd = Wvis * 1.06, leafW = Wd / 2 - .0015, thick = .05;

    // materials
    const wood = new THREE.CanvasTexture(woodGrain());
    wood.colorSpace = THREE.SRGBColorSpace; wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(1 / 1.15, 1 / 2.4);
    wood.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const woodMat = new THREE.MeshPhysicalMaterial({ map: wood, roughness: .52, clearcoat: .45, clearcoatRoughness: .32 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xc89b45, metalness: 1, roughness: .26 });
    const brassDark = new THREE.MeshStandardMaterial({ color: 0x9a7330, metalness: 1, roughness: .38 });
    const keyMat = new THREE.MeshStandardMaterial({ color: 0xdcc077, metalness: 1, roughness: .2 });
    const black = new THREE.MeshStandardMaterial({ color: 0x050403, roughness: .8 });

    function leaf(side) { // side: -1 left (hinge at the left edge), +1 right
        const pivot = new THREE.Group(); pivot.position.x = side * Wd / 2; scene.add(pivot);
        const g = new THREE.Group(); g.position.x = -side * leafW / 2; pivot.add(g);
        const slab = new THREE.Mesh(planarUV(new THREE.BoxGeometry(leafW, Hd, thick), side * 3.1, .4), woodMat);
        slab.position.z = -thick / 2; slab.receiveShadow = true; slab.castShadow = true; g.add(slab);
        // raised panels with a moulding round each, laid out for the leaf's shape
        const m = Math.min(.15, leafW * .14), cols = leafW > 1.15 ? 2 : 1, gap = m * .8;
        const pw = (leafW - 2 * m - (cols - 1) * gap) / cols;
        const rows = [[Hd / 2 - m, Hd * .06], [-Hd * .02, -Hd / 2 + m]];
        rows.forEach(([top, bottom]) => {
            const ph = top - bottom, cy = (top + bottom) / 2;
            for (let c = 0; c < cols; c++) {
                const cx = -leafW / 2 + m + pw / 2 + c * (pw + gap);
                const field = new THREE.ExtrudeGeometry(roundRect(pw - .05, ph - .05, .008), { depth: .004, bevelEnabled: true, bevelThickness: .01, bevelSize: .022, bevelSegments: 3, curveSegments: 4 });
                const fm = new THREE.Mesh(planarUV(field, cx + side * 1.7, cy + .7), woodMat); fm.position.set(cx, cy, 0); fm.receiveShadow = true; g.add(fm);
                const ring = roundRect(pw + .03, ph + .03, .012); ring.holes.push(roundRect(pw + .004, ph + .004, .006));
                const rg = new THREE.ExtrudeGeometry(ring, { depth: .002, bevelEnabled: true, bevelThickness: .006, bevelSize: .005, bevelSegments: 2, curveSegments: 4 });
                const rm = new THREE.Mesh(planarUV(rg, cx + side * 2.3, cy), woodMat); rm.position.set(cx, cy, 0); rm.receiveShadow = true; g.add(rm);
            }
        });
        // brass backplate with a lever handle, near the meeting edge
        const px = side * (-leafW / 2 + .075), lockY = 0;
        const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(roundRect(.052, .235, .013), { depth: .003, bevelEnabled: true, bevelThickness: .0025, bevelSize: .0025, bevelSegments: 3, curveSegments: 8 }), brass);
        plate.position.set(px, lockY + .055, 0); plate.castShadow = true; plate.receiveShadow = true; g.add(plate);
        const rose = new THREE.Mesh(new THREE.CylinderGeometry(.021, .023, .012, 40), brass); rose.rotation.x = Math.PI / 2; rose.position.set(px, lockY + .125, .011); rose.castShadow = true; g.add(rose);
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, .05, 24), brass); neck.rotation.x = Math.PI / 2; neck.position.set(px, lockY + .125, .04); neck.castShadow = true; g.add(neck);
        const lever = new THREE.Mesh(new THREE.CapsuleGeometry(.0095, .12, 8, 20), brass); lever.rotation.z = Math.PI / 2;
        lever.position.set(px + side * .062, lockY + .125, .063); lever.castShadow = true; g.add(lever);
        let keyway = null;
        if (side > 0) { // the cylinder and keyway on the right leaf
            const cylR = new THREE.Mesh(new THREE.CylinderGeometry(.0165, .0175, .01, 48), brassDark); cylR.rotation.x = Math.PI / 2; cylR.position.set(px, lockY, .009); cylR.castShadow = true; g.add(cylR);
            const face = new THREE.Mesh(new THREE.CylinderGeometry(.0125, .0125, .0108, 48), brass); face.rotation.x = Math.PI / 2; face.position.set(px, lockY, .0095); g.add(face);
            const slot = new THREE.Mesh(new THREE.BoxGeometry(.0032, .0125, .004), black); slot.position.set(px, lockY + .0008, .0136); g.add(slot);
            keyway = new THREE.Vector3(px, lockY, .0152);
        } else {
            const cap = new THREE.Mesh(new THREE.CylinderGeometry(.0165, .0175, .01, 48), brassDark); cap.rotation.x = Math.PI / 2; cap.position.set(px, lockY, .009); g.add(cap);
        }
        return { pivot, g, keyway };
    }
    const L = leaf(-1), Rt = leaf(1);

    // the key: extruded outline, turned so the blade points into the door and the flat faces left and right
    const kg = new THREE.ExtrudeGeometry(keyShape(), { depth: .0022, bevelEnabled: true, bevelThickness: .0005, bevelSize: .0004, bevelSegments: 2, curveSegments: 24 });
    kg.translate(0, 0, -.0011);
    const keyMesh = new THREE.Mesh(kg, keyMat); keyMesh.rotation.y = Math.PI / 2; keyMesh.castShadow = true;
    const keyTurn = new THREE.Group(); keyTurn.add(keyMesh);
    const keyPos = new THREE.Group(); keyPos.add(keyTurn); Rt.g.add(keyPos);
    const K = Rt.keyway; // in the right leaf's frame, which is centred on the leaf
    const lockWorld = new THREE.Vector3(Wd / 2 - leafW / 2 + K.x, K.y, K.z); // leaf frame → world while the doors are shut

    // light: warm key from the upper left (casting the key's and lever's shadows), a cool fill, the room reflections
    scene.add(new THREE.AmbientLight(0xfff1e0, .18));
    const sun = new THREE.DirectionalLight(0xffe2b8, 2.6); sun.position.set(lockWorld.x - 1.4, lockWorld.y + 1.8, 2.6); sun.target.position.copy(lockWorld);
    sun.castShadow = true; sun.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -.35, right: .35, top: .35, bottom: -.35, near: .5, far: 6 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .002;
    scene.add(sun, sun.target);
    const fill = new THREE.DirectionalLight(0xb9ccff, .45); fill.position.set(2, -.5, 3); scene.add(fill);
    const glow = new THREE.PointLight(0xffc27a, 1.4, 4, 2); glow.position.set(-1.2, 1.4, 1.6); scene.add(glow);

    // camera poses: straight on, and close to the lock from the left (so the key's bow faces us)
    const P0 = new THREE.Vector3(0, 0, D), T0 = new THREE.Vector3(0, 0, 0);
    const near = vh > vw ? .62 : .44;
    const P1 = lockWorld.clone().add(new THREE.Vector3(-.2 * near / .44, .09, near)), T1 = lockWorld.clone().add(new THREE.Vector3(-.02, .035, 0));
    const cp = new THREE.Vector3(), ct = new THREE.Vector3();

    const t0 = performance.now(), END = 2250 * T;
    let raf = 0;
    function frame() {
        const t = (typeof window.__gvFxTime === 'number' ? window.__gvFxTime : performance.now() - t0) / T;
        // doors slide in from the sides, thud
        const slide = easeOut(span(t, 0, 380));
        L.pivot.position.x = -Wd / 2 - (1 - slide) * Wd * .55;
        Rt.pivot.position.x = Wd / 2 + (1 - slide) * Wd * .55;
        // camera: in to the lock, back out
        const cin = ease(span(t, 430, 900)), cout = ease(span(t, 1560, 1900));
        const k = cin * (1 - cout);
        cp.lerpVectors(P0, P1, k); ct.lerpVectors(T0, T1, k);
        const thud = t > 380 && t < 560 ? Math.sin((t - 380) / 18) * .006 * (1 - (t - 380) / 180) : 0;
        const click = t > 1530 && t < 1640 ? Math.sin((t - 1530) / 9) * .0012 * (1 - (t - 1530) / 110) : 0;
        camera.position.set(cp.x, cp.y + thud + click, cp.z); camera.lookAt(ct);
        // key: flies in tilted, straightens 5 cm out, slides in, turns
        const fly = easeOut(span(t, 640, 1120)), push = ease(span(t, 1120, 1330)), turn = ease(span(t, 1330, 1530));
        keyPos.visible = t > 640;
        keyPos.position.set(K.x + (1 - fly) * -.09, K.y + (1 - fly) * -.07, K.z + .052 * (1 - push) + (1 - fly) * .26);
        keyPos.rotation.set((1 - fly) * .35, (1 - fly) * -.75, (1 - fly) * -.5);
        keyTurn.rotation.z = -turn * Math.PI / 2;
        // doors swing open towards us on their hinges (the key rides along in the lock)
        const open = ease(span(t, 1700, 2230));
        L.pivot.rotation.y = -open * THREE.MathUtils.degToRad(102);
        Rt.pivot.rotation.y = open * THREE.MathUtils.degToRad(102);
        canvas.style.opacity = String(1 - span(t, 1980, 2250));
        renderer.render(scene, camera);
        if (t < END / T && stage.isConnected) raf = requestAnimationFrame(frame);
        else if (!stage.isConnected) dispose();
    }
    function dispose() {
        cancelAnimationFrame(raf);
        scene.traverse(o => { o.geometry?.dispose?.(); });
        [woodMat, brass, brassDark, keyMat, black].forEach(m => m.dispose()); wood.dispose(); envTex.dispose(); pmrem.dispose();
        renderer.dispose();
    }
    renderer.compile(scene, camera);
    frame();
    return 2300 * T;
}

window.GvDoors3d = { playDoors };
})();
