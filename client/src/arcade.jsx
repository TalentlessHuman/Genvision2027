/*
 * Bio-Arcade: the Game Corner as a glowing arcade cabinet, with biology inside each game.
 *   Cell Catcher  - you are a white blood cell: engulf bacteria, never swallow your own red blood cells.
 *   Memory Match  - match each piece of nature with the invention it inspired (biomimicry pairs).
 *   Nature Quiz   - five specimen cards drawn from a pool of biomimicry questions.
 *   Reflex        - wait for the neuron to fire an action potential, then tap.
 * Scores go to the same leaderboards as before (/api/scores). The previous Game Corner is kept as
 * <Games> in App.jsx and shown at /game?classic.
 */
import React, { useEffect, useRef, useState } from 'react';
import './arcade.css';

const RULES = {
    cat: 'You are a white blood cell. Drag to engulf bacteria (+1 each) but never swallow your own red blood cells: you have 3 lives, and the bloodstream speeds up as you score.',
    mem: 'Flip two cards at a time and match each piece of nature with the invention it inspired. Find all 6 pairs in the fewest moves.',
    quiz: 'Five specimen cards on nature-inspired science. One try per question; most correct answers wins.',
    rx: 'Tap to start, then watch the neuron. The moment it fires an action potential, tap as fast as you can. Tapping early doesn\'t count. Lowest time wins.'
};
const CAPS = { cat: '#ff4d6d', mem: '#ffd23f', quiz: '#3ddc97', rx: '#4cc9f0' };

// Canvas at the screen's pixel density, drawn in a fixed 360 x 420 space.
function setupCanvas(c, W, H) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = W * dpr; c.height = H * dpr;
    const x = c.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    return x;
}
const toCanvas = (c, e, W, H) => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };

export default function BioArcade({ content = {}, api, games, title }) {
    const [game, setGame] = useState('cat');
    const [name, setName] = useState(() => { try { return localStorage.getItem('gv_player') || ''; } catch { return ''; } });
    const [scores, setScores] = useState([]);
    const [pendingScore, setPendingScore] = useState(null);
    const [hud, setHud] = useState('');
    const [round, setRound] = useState(0);
    const meta = games.find(g => g.id === game);
    const label = id => content[`${id}Name`] || games.find(g => g.id === id).name;

    useEffect(() => {
        setPendingScore(null); setHud('');
        api.get(`/scores/${game}`).then(r => setScores(r.data)).catch(() => setScores([]));
    }, [game]);

    const saveScore = async event => {
        event.preventDefault();
        const score = pendingScore;
        setPendingScore(null);
        if (score === null) return;
        const player = (name.trim() || 'Player').slice(0, 16);
        try { localStorage.setItem('gv_player', player); } catch { }
        try {
            await api.post('/scores', { game, name: player, score });
            const r = await api.get(`/scores/${game}`);
            setScores(r.data);
        } catch { }
    };
    const pick = id => { if (id === game) setRound(n => n + 1); setGame(id); };

    return (
        <section className="gv-arcade">
            <div className="gv-arc-room" aria-hidden="true" />
            <div className="gv-arc-wrap">
                <div className="gv-cab">
                    <div className="gv-cab-marquee"><span>{title || content.title || 'Bio-Arcade'}</span></div>
                    <div className="gv-cab-bezel">
                        <div className="gv-crt">
                            <div className="gv-crt-inner">
                                <div className="gv-crt-hud"><b>{label(game)}</b><span>{hud}</span></div>
                                <div className="gv-crt-game">
                                    {game === 'cat' ? <CellCatcher key={`cat${round}`} onScore={setPendingScore} onHud={setHud} />
                                        : game === 'mem' ? <MemoryMatch key={`mem${round}`} onScore={setPendingScore} onHud={setHud} />
                                            : game === 'quiz' ? <SpecimenQuiz key={`quiz${round}`} onScore={setPendingScore} onHud={setHud} />
                                                : <NeuronReflex key={`rx${round}`} onScore={setPendingScore} onHud={setHud} />}
                                </div>
                                {pendingScore !== null && (
                                    <form className="gv-crt-name" onSubmit={saveScore}>
                                        <b>GAME OVER</b>
                                        <strong>{pendingScore}{meta.unit}</strong>
                                        <label>ENTER YOUR NAME
                                            <input maxLength="16" autoFocus required placeholder={content.playerPlaceholder || 'Your name'} value={name}
                                                onFocus={e => e.target.select()} onChange={e => setName(e.target.value)} />
                                        </label>
                                        <div><button type="submit">SAVE SCORE</button><button type="button" className="ghost" onClick={() => setPendingScore(null)}>SKIP</button></div>
                                    </form>
                                )}
                            </div>
                            <i className="gv-crt-scan" aria-hidden="true" /><i className="gv-crt-glass" aria-hidden="true" />
                        </div>
                    </div>
                    <div className="gv-cab-panel">
                        <span className="gv-stick" aria-hidden="true"><i /></span>
                        <div className="gv-cab-buttons" role="group" aria-label="Choose a game">
                            {games.map(g => (
                                <button key={g.id} type="button" className={game === g.id ? 'is-on' : ''} style={{ '--cap': CAPS[g.id] }}
                                    aria-pressed={game === g.id} onClick={() => pick(g.id)}>
                                    <i aria-hidden="true" /><span>{label(g.id)}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                    <p className="gv-cab-card"><b>How to play</b>{RULES[game] || meta.rules}</p>
                    <div className="gv-cab-base" aria-hidden="true"><span className="gv-coin"><i /></span><small>Insert curiosity</small></div>
                </div>

                <aside className="gv-hiscore" aria-label={`${label(game)} leaderboard`}>
                    <h2>HIGH SCORES</h2>
                    <p>{label(game)} {content.leaderboardLabel || 'leaderboard'}</p>
                    {scores.length ? (
                        <ol>
                            {scores.map((s, i) => (
                                <li key={s._id || i} className={`r${i + 1}`}>
                                    <em>{String(i + 1).padStart(2, '0')}</em><b>{s.name}</b><span>{s.score}{meta.unit}</span>
                                </li>
                            ))}
                        </ol>
                    ) : <p className="gv-hiscore-empty">No scores yet.<br />Be the first!</p>}
                    <small>{content.scoresLabel || 'Shared scores'}</small>
                </aside>
            </div>
        </section>
    );
}

/* ---------------- Cell Catcher: white blood cell vs bacteria ---------------- */
function CellCatcher({ onScore, onHud }) {
    const ref = useRef(null);
    useEffect(() => {
        const c = ref.current, W = 360, H = 420;
        const x = setupCanvas(c, W, H);
        const P = { x: 180, y: 330, tx: 180, ty: 330, vx: 0, vy: 0 };
        let items = [], eaten = [], score = 0, lives = 3, running = false, over = false, frame = 0, raf, flash = 0, shake = 0;
        const plate = Array.from({ length: 26 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 1.6, v: .2 + Math.random() * .5 }));
        const hud = () => onHud(running ? `SCORE ${score}  ${'♥'.repeat(lives)}${'♡'.repeat(3 - lives)}` : over ? `FINAL ${score}` : 'READY');
        const move = e => { const p = toCanvas(c, e, W, H); P.tx = p.x; P.ty = p.y; };
        const down = e => {
            move(e);
            if (!running) { running = true; over = false; score = 0; lives = 3; items = []; eaten = []; hud(); }
        };
        c.addEventListener('pointermove', move);
        c.addEventListener('pointerdown', down);
        hud();

        const spawn = () => {
            const rbc = Math.random() < .32;
            const kind = rbc ? 'rbc' : Math.random() < .3 ? 'cocci' : 'bac';
            items.push({ kind, x: 20 + Math.random() * (W - 40), y: -24, v: 1.3 + score / 28 + Math.random() * .6, drift: (Math.random() - .5) * .6, rot: Math.random() * 6.28, spin: (Math.random() - .5) * .05, r: rbc ? 13 : kind === 'cocci' ? 11 : 12, t: Math.random() * 100 });
        };
        const drawRBC = (q, a = 1) => {
            const tilt = .38 + .62 * Math.abs(Math.cos(q.rot));
            x.save(); x.translate(q.x, q.y); x.rotate(q.rot * .3); x.scale(1, tilt); x.globalAlpha = a;
            const g = x.createRadialGradient(0, 0, 2, 0, 0, 13);
            g.addColorStop(0, '#8e1a1f'); g.addColorStop(.45, '#c9332f'); g.addColorStop(.78, '#f0675a'); g.addColorStop(1, '#a3221f');
            x.fillStyle = g; x.beginPath(); x.arc(0, 0, 13, 0, 7); x.fill();
            x.strokeStyle = 'rgba(255,170,150,.5)'; x.lineWidth = 1; x.beginPath(); x.arc(0, 0, 9.5, 3.6, 5.6); x.stroke();
            x.restore();
        };
        const drawBac = (q, a = 1) => {
            x.save(); x.translate(q.x, q.y); x.rotate(q.rot); x.globalAlpha = a;
            // flagella
            x.strokeStyle = 'rgba(150,240,170,.55)'; x.lineWidth = 1;
            for (let k = -1; k <= 1; k += 2) {
                x.beginPath(); x.moveTo(-13, k * 2);
                for (let s = 0; s < 18; s++) x.lineTo(-13 - s * 1.3, k * 2 + Math.sin(s * .9 + q.t * .3) * 3 + k * s * .4);
                x.stroke();
            }
            const g = x.createLinearGradient(0, -6, 0, 6);
            g.addColorStop(0, '#b6ffb0'); g.addColorStop(.5, '#4fcf6d'); g.addColorStop(1, '#1f7a3c');
            x.fillStyle = g; x.beginPath(); x.roundRect(-13, -5.5, 26, 11, 5.5); x.fill();
            x.fillStyle = 'rgba(20,70,35,.55)'; [[-6, 1], [-1, -2], [4, 1.5], [8, -1]].forEach(([u, v]) => { x.beginPath(); x.arc(u, v, 1.3, 0, 7); x.fill(); });
            x.restore();
        };
        const drawCocci = (q, a = 1) => {
            x.save(); x.translate(q.x, q.y); x.rotate(q.rot); x.globalAlpha = a;
            for (let k = 0; k < 4; k++) {
                const px = -10 + k * 6.6, py = Math.sin(k * 1.3) * 2.4;
                const g = x.createRadialGradient(px - 1.5, py - 1.5, .5, px, py, 4.2);
                g.addColorStop(0, '#f0d8ff'); g.addColorStop(.5, '#b07cff'); g.addColorStop(1, '#5b2aa8');
                x.fillStyle = g; x.beginPath(); x.arc(px, py, 4, 0, 7); x.fill();
            }
            x.restore();
        };
        const drawItem = (q, a) => q.kind === 'rbc' ? drawRBC(q, a) : q.kind === 'cocci' ? drawCocci(q, a) : drawBac(q, a);
        const drawWBC = () => {
            const sp = Math.hypot(P.vx, P.vy), dir = Math.atan2(P.vy, P.vx);
            x.save(); x.translate(P.x, P.y);
            x.shadowColor = 'rgba(170,220,255,.6)'; x.shadowBlur = 16;
            const g = x.createRadialGradient(-6, -6, 3, 0, 0, 30);
            g.addColorStop(0, 'rgba(250,252,255,.95)'); g.addColorStop(.7, 'rgba(205,225,245,.85)'); g.addColorStop(1, 'rgba(160,195,235,.75)');
            x.fillStyle = g; x.beginPath();
            for (let a = 0; a <= 6.3; a += .12) {
                const pseudo = Math.max(0, Math.cos(a - dir)) ** 6 * Math.min(10, sp * 2.2);
                const r = 23 + 2.2 * Math.sin(a * 5 + frame / 7) + 1.4 * Math.sin(a * 3 - frame / 5) + pseudo;
                x.lineTo(r * Math.cos(a), r * Math.sin(a));
            }
            x.closePath(); x.fill(); x.shadowBlur = 0;
            // granules
            x.fillStyle = 'rgba(190,150,220,.5)';
            for (let k = 0; k < 14; k++) { const a = k * 2.4 + frame / 90, r = 8 + (k * 7) % 12; x.beginPath(); x.arc(r * Math.cos(a), r * Math.sin(a), 1.1, 0, 7); x.fill(); }
            // multi-lobed nucleus (neutrophil)
            const ng = x.createLinearGradient(-10, -8, 10, 8); ng.addColorStop(0, '#9b6cd6'); ng.addColorStop(1, '#5a2e9a');
            x.fillStyle = ng;
            [[-7, 2, 6], [0, -4, 6.4], [7, 2, 5.6]].forEach(([u, v, r]) => { x.beginPath(); x.ellipse(u, v, r, r * .78, u * .1, 0, 7); x.fill(); });
            x.strokeStyle = '#6d3fb0'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(-4, 0); x.lineTo(-1, -2); x.moveTo(3, -2); x.lineTo(5, 0); x.stroke();
            x.restore();
        };

        const loop = () => {
            frame++;
            // smooth follow
            const nx = P.x + (P.tx - P.x) * .22, ny = P.y + (P.ty - P.y) * .22;
            P.vx = nx - P.x; P.vy = ny - P.y; P.x = Math.max(20, Math.min(W - 20, nx)); P.y = Math.max(20, Math.min(H - 20, ny));
            x.save();
            if (shake > 0) { x.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake *= .85; if (shake < .4) shake = 0; }
            const bg = x.createRadialGradient(W / 2, H * .4, 40, W / 2, H / 2, 320);
            bg.addColorStop(0, '#3a0d18'); bg.addColorStop(1, '#12040a');
            x.fillStyle = bg; x.fillRect(-10, -10, W + 20, H + 20);
            // plasma: drifting platelets
            plate.forEach(p => { p.y += p.v; if (p.y > H + 4) { p.y = -4; p.x = Math.random() * W; } x.fillStyle = 'rgba(255,190,170,.18)'; x.beginPath(); x.ellipse(p.x, p.y, p.r * 1.6, p.r, .6, 0, 7); x.fill(); });

            if (running) {
                if (frame % Math.max(12, 26 - Math.floor(score / 4)) === 0) spawn();
                items.forEach(q => {
                    q.y += q.v; q.x += q.drift + Math.sin((frame + q.t) / 30) * .3; q.rot += q.spin; q.t++;
                    if (Math.hypot(q.x - P.x, q.y - P.y) < 22 + q.r * .7) {
                        q.hit = true;
                        if (q.kind === 'rbc') { lives--; flash = 1; shake = 9; } else { score++; eaten.push({ ...q, life: 14 }); }
                        hud();
                    } else if (q.y > H + 30) q.hit = true;
                });
                items = items.filter(q => !q.hit);
                if (lives <= 0) { running = false; over = true; hud(); if (score > 0) onScore(score); }
            }
            items.forEach(q => drawItem(q, 1));
            // being engulfed: pulled into the cell, shrinking
            eaten.forEach(q => { q.life--; q.x += (P.x - q.x) * .3; q.y += (P.y - q.y) * .3; x.save(); x.translate(q.x, q.y); x.scale(q.life / 14, q.life / 14); x.translate(-q.x, -q.y); drawItem(q, q.life / 14); x.restore(); });
            eaten = eaten.filter(q => q.life > 0);
            drawWBC();
            if (!running) {
                x.fillStyle = 'rgba(8,2,6,.62)'; x.fillRect(0, 0, W, H);
                x.textAlign = 'center'; x.fillStyle = over ? '#ff6b81' : '#ffffff';
                x.font = '700 15px "Press Start 2P", monospace';
                x.fillText(over ? 'INFECTION WINS' : 'DEFEND THE BODY', W / 2, 120);
                if (over) { x.fillStyle = '#ffd23f'; x.font = '700 12px "Press Start 2P", monospace'; x.fillText(`BACTERIA ENGULFED: ${score}`, W / 2, 150); }
                drawBac({ x: 120, y: 205, rot: 0, t: frame }); drawRBC({ x: 240, y: 205, rot: frame / 40 });
                x.font = '700 10px "Press Start 2P", monospace'; x.fillStyle = '#7dffa0'; x.fillText('ENGULF', 120, 240); x.fillStyle = '#ff8a8a'; x.fillText('PROTECT', 240, 240);
                if (Math.floor(frame / 30) % 2 === 0) { x.fillStyle = '#ffffff'; x.font = '700 12px "Press Start 2P", monospace'; x.fillText(over ? 'TAP TO PLAY AGAIN' : 'TAP TO START', W / 2, 310); }
            }
            if (flash > 0) { x.fillStyle = `rgba(255,40,60,${flash * .35})`; x.fillRect(0, 0, W, H); flash -= .06; }
            x.restore();
            raf = requestAnimationFrame(loop);
        };
        loop();
        return () => { cancelAnimationFrame(raf); c.removeEventListener('pointermove', move); c.removeEventListener('pointerdown', down); };
    }, []);
    return <canvas ref={ref} className="gv-arc-canvas" aria-label="Cell Catcher game: drag to move the white blood cell" />;
}

/* ---------------- Memory Match: nature and the invention it inspired ---------------- */
const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' };
const ICONS = {
    gecko: <svg viewBox="0 0 48 48"><path {...S} d="M24 6c3 0 4 3 4 6s-1 5-1 8 2 6 2 10-2 7-5 9c-1 1-1 4 1 6M24 6c-3 0-4 3-4 6s1 5 1 8-2 6-2 10 2 7 5 9" /><path {...S} d="M21 17l-8-4-3 2M27 17l8-4 3 2M20 31l-8 4-2 4M28 31l8 4 2 4" /><circle cx="9" cy="15" r="1.6" fill="currentColor" /><circle cx="39" cy="15" r="1.6" fill="currentColor" /><circle cx="10" cy="39" r="1.6" fill="currentColor" /><circle cx="38" cy="39" r="1.6" fill="currentColor" /></svg>,
    tape: <svg viewBox="0 0 48 48"><circle {...S} cx="20" cy="22" r="13" /><circle {...S} cx="20" cy="22" r="5.5" /><path {...S} d="M30 31l12 8M33 22h10v8" /></svg>,
    burr: <svg viewBox="0 0 48 48"><circle {...S} cx="24" cy="24" r="9" />{Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, x1 = 24 + 9 * Math.cos(a), y1 = 24 + 9 * Math.sin(a), x2 = 24 + 18 * Math.cos(a), y2 = 24 + 18 * Math.sin(a); return <path key={i} {...S} strokeWidth="1.8" d={`M${x1} ${y1}L${x2} ${y2}q${2 * Math.cos(a + 1.6)} ${2 * Math.sin(a + 1.6)} ${-1 * Math.cos(a)} ${-1 * Math.sin(a) + 0}`} />; })}</svg>,
    velcro: <svg viewBox="0 0 48 48"><path {...S} d="M6 14h36M6 34h36" />{[10, 18, 26, 34].map(v => <path key={v} {...S} strokeWidth="1.8" d={`M${v} 14v8c0 2 3 2 3 0`} />)}{[12, 20, 28, 36].map(v => <path key={v} {...S} strokeWidth="1.8" d={`M${v} 34v-5a2.5 2.5 0 1 1 3 0v5`} />)}</svg>,
    kingfisher: <svg viewBox="0 0 48 48"><path {...S} d="M30 18c-3-7-12-8-16-2-3 4-2 11 3 14l-3 8M30 18L45 22 30 24" /><circle cx="22" cy="19" r="1.8" fill="currentColor" /><path {...S} d="M17 30c4 1 9 0 12-4" /></svg>,
    train: <svg viewBox="0 0 48 48"><path {...S} d="M4 32h30c6 0 10-3 10-6s-6-6-14-8c-6-2-14-3-26-3" /><path {...S} d="M12 21h14M4 38h36" /><circle cx="12" cy="38" r="0.1" /></svg>,
    lotus: <svg viewBox="0 0 48 48"><path {...S} d="M24 40C10 40 5 30 5 24c0-8 9-15 19-15s19 7 19 15c0 6-5 16-19 16z" /><path {...S} d="M24 40V24M24 24l-9-8M24 24l9-8" /><circle {...S} cx="15" cy="29" r="2.5" /><circle {...S} cx="32" cy="30" r="3" /></svg>,
    paint: <svg viewBox="0 0 48 48"><path {...S} d="M4 36h40" /><circle {...S} cx="12" cy="31" r="4" /><circle {...S} cx="25" cy="32" r="3" /><circle {...S} cx="36" cy="30.5" r="5" /><path {...S} d="M30 10l-3 6a4 4 0 1 0 7 0z" /></svg>,
    shark: <svg viewBox="0 0 48 48"><path {...S} d="M4 30c8-2 16-3 22-3l6-14 3 15c5 1 9 3 11 5-10 4-28 5-42-3z" /><path {...S} d="M40 26l4-6v12z" /></svg>,
    tiles: <svg viewBox="0 0 48 48"><rect {...S} x="6" y="6" width="36" height="36" rx="3" />{[[13, 14], [24, 14], [35, 14], [18, 24], [30, 24], [13, 34], [24, 34], [35, 34]].map(([u, v]) => <path key={`${u}${v}`} {...S} strokeWidth="1.7" d={`M${u - 4} ${v}l4-3 4 3-4 3z`} />)}</svg>,
    termite: <svg viewBox="0 0 48 48"><path {...S} d="M8 42c2-10 6-14 8-24 1-6 3-12 8-12s7 6 8 12c2 10 6 14 8 24z" /><path {...S} d="M24 10v26M18 22c3-2 9-2 12 0M16 32c4-2 12-2 16 0" /></svg>,
    building: <svg viewBox="0 0 48 48"><path {...S} d="M8 42V18h32v24M4 42h40" /><path {...S} d="M14 18V8M24 18V6M34 18V8" /><path {...S} d="M13 26h6M29 26h6M13 34h6M29 34h6" /></svg>
};
const PAIRS = [
    ['gecko', 'Gecko feet', 'tape', 'Dry adhesive tape'],
    ['burr', 'Burdock burr', 'velcro', 'Velcro'],
    ['kingfisher', 'Kingfisher beak', 'train', 'Bullet train nose'],
    ['lotus', 'Lotus leaf', 'paint', 'Self-cleaning paint'],
    ['shark', 'Shark skin', 'tiles', 'Germ-resistant surface'],
    ['termite', 'Termite mound', 'building', 'Self-cooling building']
];
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const dealCards = () => shuffle(PAIRS.flatMap(([n, nl, i, il], p) => [{ pair: p, kind: 'nature', icon: n, text: nl }, { pair: p, kind: 'invention', icon: i, text: il }]));

function MemoryMatch({ onScore, onHud }) {
    const [cards, setCards] = useState(dealCards);
    const [open, setOpen] = useState([]);
    const [matched, setMatched] = useState([]);
    const [moves, setMoves] = useState(0);
    const [note, setNote] = useState('');
    const done = matched.length === cards.length;

    useEffect(() => { onHud(done ? `ALL PAIRS · ${moves} MOVES` : `MOVES ${moves}  ·  PAIRS ${matched.length / 2}/6`); }, [moves, matched, done]);
    useEffect(() => {
        if (open.length !== 2) return;
        const [a, b] = open;
        if (cards[a].pair === cards[b].pair) {
            const p = PAIRS[cards[a].pair];
            setNote(`${p[1]} → ${p[3]}`);
            const n = [...matched, a, b];
            setMatched(n); setOpen([]);
            if (n.length === cards.length) onScore(moves);
        } else {
            const t = setTimeout(() => setOpen([]), 800);
            return () => clearTimeout(t);
        }
    }, [open]);
    const flip = i => {
        if (open.length >= 2 || open.includes(i) || matched.includes(i)) return;
        if (open.length === 1) setMoves(m => m + 1);
        setOpen(v => [...v, i]);
    };
    const restart = () => { setCards(dealCards()); setOpen([]); setMatched([]); setMoves(0); setNote(''); };

    return (
        <div className="gv-mem">
            <div className="gv-mem-grid">
                {cards.map((c, i) => {
                    const up = open.includes(i) || matched.includes(i);
                    return (
                        <button key={i} type="button" className={`gv-mem-card ${up ? 'is-up' : ''} ${matched.includes(i) ? 'is-match' : ''}`} onClick={() => flip(i)}
                            aria-label={up ? c.text : 'Hidden card'}>
                            <span className="gv-mem-back" aria-hidden="true" />
                            <span className={`gv-mem-face ${c.kind}`}>
                                <small>{c.kind === 'nature' ? 'NATURE' : 'INVENTION'}</small>
                                {ICONS[c.icon]}
                                <em>{c.text}</em>
                            </span>
                        </button>
                    );
                })}
            </div>
            <p className="gv-mem-note">{done ? <>All matched in {moves} moves! <button type="button" onClick={restart}>PLAY AGAIN</button></> : note || 'Match nature with the invention it inspired'}</p>
        </div>
    );
}

/* ---------------- Nature Quiz: specimen cards ---------------- */
const QUESTIONS = [
    ['Which plant\'s hooked burrs inspired Velcro?', ['Burdock', 'Lotus', 'Bamboo', 'Ivy'], 0],
    ['Which bird\'s beak inspired the nose of Japan\'s bullet train?', ['Owl', 'Kingfisher', 'Pelican', 'Eagle'], 1],
    ['Lotus leaves inspired which kind of surface?', ['Self-cleaning', 'Glowing', 'Magnetic', 'Soft'], 0],
    ['Gecko feet inspired which technology?', ['Solar panels', 'Dry adhesives', 'Batteries', 'Drones'], 1],
    ['Termite mounds inspired which design?', ['Phone screens', 'Car tyres', 'Building ventilation', 'Water bottles'], 2],
    ['The bumps on a humpback whale\'s flippers inspired better…', ['Turbine blades', 'Running shoes', 'Umbrellas', 'Keyboards'], 0],
    ['Shark skin\'s tiny scales inspired surfaces that resist…', ['Fire', 'Bacteria growing', 'Electricity', 'Sound'], 1],
    ['A mosquito\'s mouthparts inspired…', ['Faster drills', 'Less painful needles', 'Brighter LEDs', 'Quieter fans'], 1],
    ['The Namib desert beetle inspired ways to…', ['Store heat', 'Collect water from fog', 'Make glue', 'Filter air'], 1],
    ['A Morpho butterfly\'s blue colour comes from…', ['Blue pigment', 'Nanostructures in its scales', 'Its diet', 'Sunburn'], 1]
];
function SpecimenQuiz({ onScore, onHud }) {
    const [set, setSet] = useState(() => shuffle(QUESTIONS).slice(0, 5));
    const [index, setIndex] = useState(0);
    const [score, setScore] = useState(0);
    const [choice, setChoice] = useState(null);
    useEffect(() => { onHud(index >= 5 ? `RESULT ${score}/5` : `CARD ${index + 1}/5 · SCORE ${score}`); }, [index, score]);
    const answer = i => {
        if (choice !== null) return;
        setChoice(i);
        const right = i === set[index][2], next = score + (right ? 1 : 0);
        if (right) setScore(next);
        setTimeout(() => {
            if (index === 4) { setIndex(5); onScore(next); }
            else { setIndex(n => n + 1); setChoice(null); }
        }, 950);
    };
    const again = () => { setSet(shuffle(QUESTIONS).slice(0, 5)); setIndex(0); setScore(0); setChoice(null); };
    if (index >= 5) return (
        <div className="gv-quiz gv-quiz-end">
            <b>{score}/5</b>
            <p>{score === 5 ? 'Perfect specimen!' : score >= 3 ? 'Sharp observer!' : 'Nature has more to teach you!'}</p>
            <button type="button" onClick={again}>PLAY AGAIN</button>
        </div>
    );
    const [q, opts, right] = set[index];
    return (
        <div className="gv-quiz">
            <div className="gv-quiz-card" key={index}>
                <span className="gv-quiz-no">SPECIMEN Nº {String(index + 1).padStart(2, '0')}</span>
                <h3>{q}</h3>
            </div>
            <div className="gv-quiz-opts">
                {opts.map((v, i) => (
                    <button key={v} type="button" disabled={choice !== null}
                        className={choice === null ? '' : i === right ? 'is-right' : choice === i ? 'is-wrong' : 'is-dim'} onClick={() => answer(i)}>
                        <i>{'ABCD'[i]}</i>{v}
                    </button>
                ))}
            </div>
        </div>
    );
}

/* ---------------- Reflex: wait for the action potential ---------------- */
function NeuronReflex({ onScore, onHud }) {
    const ref = useRef(null);
    useEffect(() => {
        const c = ref.current, W = 360, H = 420;
        const x = setupCanvas(c, W, H);
        let state = 'idle', timer = 0, start = 0, ms = 0, raf, frame = 0, fireAt = 0;
        const trace = new Array(180).fill(0);
        const hud = () => onHud(state === 'done' ? `${ms} MS` : state === 'wait' ? 'RESTING · −70 mV' : state === 'go' ? 'ACTION POTENTIAL!' : state === 'early' ? 'TOO EARLY' : 'READY');
        const tap = () => {
            if (state === 'idle' || state === 'done' || state === 'early') {
                state = 'wait'; hud();
                clearTimeout(timer);
                timer = setTimeout(() => { state = 'go'; start = performance.now(); fireAt = frame; hud(); }, 1200 + Math.random() * 2600);
            } else if (state === 'wait') { clearTimeout(timer); state = 'early'; hud(); }
            else if (state === 'go') { ms = Math.round(performance.now() - start); state = 'done'; hud(); onScore(ms); }
        };
        c.addEventListener('pointerdown', tap);
        hud();
        // neuron geometry
        const soma = { x: 70, y: 250 };
        const dend = Array.from({ length: 7 }, (_, i) => { const a = 1.9 + i * .42 + (i % 2) * .1; return { a, len: 40 + (i * 13) % 24 }; });
        const axon = [[96, 252], [150, 246], [205, 258], [258, 248], [300, 254]];
        const at = t => { const seg = Math.min(axon.length - 2, Math.floor(t * (axon.length - 1))); const f = t * (axon.length - 1) - seg; return [axon[seg][0] + (axon[seg + 1][0] - axon[seg][0]) * f, axon[seg][1] + (axon[seg + 1][1] - axon[seg][1]) * f]; };
        const loop = () => {
            frame++;
            const firing = state === 'go' || (state === 'done' && frame - fireAt < 60);
            const age = frame - fireAt;
            const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#04131f'); bg.addColorStop(1, '#020a12');
            x.fillStyle = bg; x.fillRect(0, 0, W, H);
            // oscilloscope: membrane potential
            x.fillStyle = 'rgba(76,201,240,.06)'; x.fillRect(16, 26, W - 32, 110);
            x.strokeStyle = 'rgba(76,201,240,.12)'; x.lineWidth = 1;
            for (let gx = 16; gx <= W - 16; gx += 33) { x.beginPath(); x.moveTo(gx, 26); x.lineTo(gx, 136); x.stroke(); }
            for (let gy = 26; gy <= 136; gy += 22) { x.beginPath(); x.moveTo(16, gy); x.lineTo(W - 16, gy); x.stroke(); }
            let v = (Math.random() - .5) * 1.6;
            if (firing) { const t = age; v = t < 4 ? -t * 19 : t < 14 ? -76 + (t - 4) * 9 : t < 40 ? 14 - (t - 14) * 14 / 26 : 0; } // rise, fall past resting (undershoot), recover
            trace.push(v); trace.shift();
            x.strokeStyle = '#4cc9f0'; x.lineWidth = 2; x.shadowColor = '#4cc9f0'; x.shadowBlur = 8; x.beginPath();
            trace.forEach((t, i) => { const px = 16 + i * (W - 32) / 179, py = 112 + t; i ? x.lineTo(px, py) : x.moveTo(px, py); });
            x.stroke(); x.shadowBlur = 0;
            x.fillStyle = 'rgba(76,201,240,.7)'; x.font = '9px "Press Start 2P", monospace'; x.textAlign = 'left';
            x.fillText('+40 mV', 22, 42); x.fillText('−70 mV', 22, 106);
            // neuron
            const glow = firing ? Math.max(0, 1 - age / 50) : 0;
            const col = firing ? `rgba(${180 + 75 * glow},${235 + 20 * glow},255,1)` : 'rgba(110,170,210,.85)';
            x.strokeStyle = col; x.lineCap = 'round';
            x.shadowColor = '#7ee8ff'; x.shadowBlur = firing ? 18 * glow + 4 : 4;
            dend.forEach((d, i) => {
                const ex = soma.x + Math.cos(d.a) * d.len, ey = soma.y + Math.sin(d.a) * d.len;
                x.lineWidth = 3.2; x.beginPath(); x.moveTo(soma.x, soma.y); x.quadraticCurveTo(soma.x + Math.cos(d.a + .3) * d.len * .5, soma.y + Math.sin(d.a + .3) * d.len * .5, ex, ey); x.stroke();
                x.lineWidth = 1.6;
                [-.5, .45].forEach(o => { x.beginPath(); x.moveTo(ex, ey); x.lineTo(ex + Math.cos(d.a + o) * 16, ey + Math.sin(d.a + o) * 16); x.stroke(); });
            });
            // axon with myelin sheath and nodes of Ranvier
            x.lineWidth = 2.4; x.beginPath(); axon.forEach(([u, w], i) => i ? x.lineTo(u, w) : x.moveTo(u, w)); x.stroke();
            for (let k = 0; k < 4; k++) {
                const [ax, ay] = at(.06 + k * .23), [bx, by] = at(.06 + k * .23 + .17);
                x.save(); x.translate((ax + bx) / 2, (ay + by) / 2); x.rotate(Math.atan2(by - ay, bx - ax));
                const L = Math.hypot(bx - ax, by - ay);
                const mg = x.createLinearGradient(0, -7, 0, 7); mg.addColorStop(0, firing ? '#e8fbff' : '#d9e6ef'); mg.addColorStop(1, firing ? '#7fd8f5' : '#7f97a8');
                x.fillStyle = mg; x.beginPath(); x.roundRect(-L / 2, -6.5, L, 13, 6.5); x.fill();
                x.restore();
            }
            // terminals
            const [tx, ty] = axon[axon.length - 1];
            [[-.6, 30], [0, 34], [.55, 28]].forEach(([a, l]) => {
                const ex = tx + Math.cos(a) * l, ey = ty + Math.sin(a) * l;
                x.lineWidth = 1.8; x.beginPath(); x.moveTo(tx, ty); x.lineTo(ex, ey); x.stroke();
                x.fillStyle = col; x.beginPath(); x.arc(ex, ey, 4.4, 0, 7); x.fill();
            });
            // soma with nucleus
            x.fillStyle = firing ? `rgba(200,245,255,${.75 + .25 * glow})` : 'rgba(120,180,220,.9)';
            x.beginPath(); x.arc(soma.x, soma.y, 22, 0, 7); x.fill(); x.shadowBlur = 0;
            x.fillStyle = 'rgba(30,70,110,.8)'; x.beginPath(); x.arc(soma.x + 3, soma.y - 2, 8, 0, 7); x.fill();
            // impulse jumping node to node (saltatory conduction)
            if (firing && age < 40) {
                const t = Math.min(1, age / 26), node = Math.min(4, Math.floor(t * 5));
                const [px, py] = at(Math.min(1, node * .23 + .02));
                const rg = x.createRadialGradient(px, py, 0, px, py, 20); rg.addColorStop(0, 'rgba(255,255,255,.95)'); rg.addColorStop(1, 'rgba(126,232,255,0)');
                x.fillStyle = rg; x.beginPath(); x.arc(px, py, 20, 0, 7); x.fill();
            }
            // messages
            x.textAlign = 'center';
            const big = (txt, colr, y = 368) => { x.fillStyle = colr; x.font = '700 15px "Press Start 2P", monospace'; x.fillText(txt, W / 2, y); };
            if (state === 'idle') { if (Math.floor(frame / 30) % 2 === 0) big('TAP TO START', '#ffffff'); }
            else if (state === 'wait') big('WAIT FOR IT…', '#8fb3c9');
            else if (state === 'go') { x.fillStyle = 'rgba(126,232,255,.12)'; x.fillRect(0, 0, W, H); big('TAP!', '#7ee8ff'); }
            else if (state === 'early') { big('TOO EARLY!', '#ff6b81', 360); x.font = '10px "Press Start 2P", monospace'; x.fillStyle = '#cfd8dc'; x.fillText('TAP TO TRY AGAIN', W / 2, 390); }
            else if (state === 'done') { big(`${ms} ms`, '#ffd23f', 360); x.font = '10px "Press Start 2P", monospace'; x.fillStyle = '#cfd8dc'; x.fillText('TAP TO GO AGAIN', W / 2, 390); }
            raf = requestAnimationFrame(loop);
        };
        loop();
        return () => { cancelAnimationFrame(raf); clearTimeout(timer); c.removeEventListener('pointerdown', tap); };
    }, []);
    return <canvas ref={ref} className="gv-arc-canvas" aria-label="Reflex game: tap when the neuron fires" />;
}
