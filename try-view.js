/**
 * TryView: "Now you try". The visitor is the input.
 *
 *   - A big "Send a signal" button (or the spacebar). Each tap is one signal.
 *   - A live monitor: a small neuron on the right fills, leaks and flashes, and the
 *     line to its left is the history of that same level (newest point touches the cell).
 *   - Five short missions, each unlocking a one-line insight:
 *       1. Make it fire    → signals must add up faster than they leak
 *       2. Watch it leak   → stop sending and the level drains back to rest
 *       3. Slowest fire    → too slow and the leak always wins
 *       4. Predict         → stronger input = more fires, not bigger ones
 *       5. Fastest fire    → after each fire it resets and must refill
 *   - At the end, the visitor's own trace is frozen and labelled collect / leak / fire / reset.
 *
 * The level is the real integrate-and-fire simulation (LIFSimulator.step),
 * slowed down so that a human tapping speed lands near the tipping point.
 *
 * Usage:
 *   const tryView = NP.TryView({ sim: new LIFSimulator() });
 *   panel.appendChild(tryView.el);
 */
(function (NP) {
    'use strict';

    // Tuning (checked with a script: taps about 0.33 s apart or faster make it fire)
    const SIM_MS_PER_SECOND = 15; // leak takes ~0.7 s of real time
    const SIM_DT = 0.05;          // ms
    const KICK_MV = 9;            // one tap raises the level this much (mV)
    const TRAVEL_MS = 180;        // a signal dot travels into the cell, then the level rises
    const WINDOW_MS = 8000;       // the monitor shows the last 8 seconds
    const SLOW_EDGE_MS = 300;     // "slowest fire": a fire with taps at least this far apart counts
    const NEAR_MV = -57;          // "watch it leak": close to the tipping point means at least this
    const FAST_FIRES = 4;         // "fastest fire": this many fires…
    const FAST_WINDOW_MS = 3000;  // …within this time
    const FLASH_MS = 450;

    const COLORS = {
        accent: '#00f2fe',
        collect: '#00f2fe',
        leak: '#fbbf24',
        fire: '#f87171',
        reset: '#a78bfa',
    };

    const MISSIONS = [
        {
            id: 'fire', chip: 'Make it fire',
            task: 'Tap <strong>Send a signal</strong> until the neuron fires.',
            insight: '<strong>It fired!</strong> Your signals added up faster than they leaked.',
        },
        {
            id: 'leak', chip: 'Watch it leak',
            task: 'Fill it <strong>close to the red line</strong>, then stop and watch.',
            insight: '<strong>See it drain?</strong> That\'s the leak. With no new signals, it always sinks back to rest.',
        },
        {
            id: 'slow', chip: 'Slowest fire',
            task: 'Make it fire while tapping <strong>as slowly as you can</strong>.',
            insight: '<strong>Found the edge.</strong> Any slower and the leak wins.',
        },
        {
            id: 'predict', chip: 'Predict',
            task: 'If signals arrive <strong>twice as fast</strong>, what happens?',
            insight: 'It fires <strong>more often</strong>, but every ⚡ is the same size.',
        },
        {
            id: 'fast', chip: 'Fastest fire',
            task: 'Tap <strong>as fast as you can</strong>. Can it fire non-stop?',
            insight: '<strong>Never quite.</strong> After each fire it resets and has to fill up again.',
        },
    ];

    const QUIZ = [
        { text: 'The fires get bigger', correct: false },
        { text: 'It fires more often', correct: true },
        { text: 'Nothing changes', correct: false },
    ];

    function el(tag, className, html) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (html !== undefined) node.innerHTML = html;
        return node;
    }

    /**
     * Vertical layout shared by the cell and the line, so the cell's level and the
     * line's newest point sit at exactly the same height.
     */
    function layout(w, h, p, withCell) {
        const cellW = withCell ? Math.min(160, Math.max(110, w * 0.2)) : 0;
        const r = withCell ? Math.min(cellW / 2 - 16, h * 0.32) : Math.min(60, h * 0.32);
        const cy = h * 0.56;
        const yTip = cy - r * 0.6;                   // tipping point
        const yLow = cy + r * 0.92;                  // -78 mV, near the bottom of the cell
        const scale = (yLow - yTip) / (p.v_th - -78);
        const y = v => yTip + (p.v_th - v) * scale;
        return { cellW, chartW: w - cellW, r, cx: w - cellW / 2 + 4, cy, y, yTip };
    }

    /** Draws the level's history: tipping band, resting line, tap ticks, line and ⚡ marks. */
    function drawTrace(ctx, { w, L, p, hist, taps, fires, tEnd, windowMs = WINDOW_MS, labels = true }) {
        const x = t => L.chartW - (tEnd - t) / windowMs * L.chartW;
        const h = ctx.canvas.height / (window.devicePixelRatio || 1);

        // Tipping-point band and resting line run under the cell too
        ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
        ctx.fillRect(0, L.yTip - 4, w, 8);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.setLineDash([4, 5]);
        ctx.beginPath(); ctx.moveTo(0, L.y(p.v_rest)); ctx.lineTo(w, L.y(p.v_rest)); ctx.stroke();
        ctx.setLineDash([]);

        ctx.save();
        ctx.beginPath(); ctx.rect(0, 0, L.chartW, h); ctx.clip();

        // Tap ticks along the bottom
        ctx.fillStyle = 'rgba(0, 242, 254, 0.5)';
        taps.forEach(t => { const tx = x(t); if (tx >= 0 && tx <= L.chartW) ctx.fillRect(tx - 1, h - 8, 2, 6); });

        // The level
        ctx.strokeStyle = COLORS.accent;
        ctx.lineWidth = 2.5;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        let started = false, last = null;
        for (const s of hist) {
            if (s.t > tEnd) break;
            const sx = x(s.t);
            if (sx < -2) continue;
            const sy = s.fire ? 8 : L.y(s.v);
            if (!started) { ctx.moveTo(sx, sy); started = true; } else ctx.lineTo(sx, sy);
            last = { sx, sy };
        }
        ctx.stroke();

        // ⚡ for every fire
        ctx.font = '16px sans-serif';
        ctx.textAlign = 'center';
        fires.forEach(f => { const fx = x(f); if (fx >= 0 && fx <= L.chartW) ctx.fillText('⚡', fx, 20); });
        ctx.textAlign = 'start';
        ctx.restore();

        if (labels) {
            ctx.font = '13px Outfit, sans-serif';
            tag(ctx, 'tipping point', 6, L.yTip - 9, '#fca5a5');
            tag(ctx, 'resting', 6, L.y(p.v_rest) + 18, '#94a3b8');
        }
        return { x, last };
    }

    /** Text on a dark backing so the line never hides it. */
    function tag(ctx, text, tx, ty, color, align = 'left') {
        const tw = ctx.measureText(text).width;
        const left = align === 'center' ? tx - tw / 2 - 5 : tx;
        ctx.fillStyle = 'rgba(7, 10, 19, 0.88)';
        ctx.fillRect(left, ty - 13, tw + 10, 18);
        ctx.fillStyle = color;
        ctx.fillText(text, left + 5, ty);
    }

    function TryView({ sim, onFinish }) {
        sim.reset();
        const p = sim.params;

        const wrap = el('div', 'np-try');

        // ---------- Mission chips ----------
        const chips = el('ol', 'np-try__chips');
        const chipEls = MISSIONS.map((m, i) => {
            const li = el('li', 'np-try__chip', `<span>${i + 1}</span> ${m.chip}`);
            chips.appendChild(li);
            return li;
        });

        // ---------- Mission card ----------
        const card = el('div', 'np-try__card');
        const taskEl = el('p', 'np-try__task');
        taskEl.setAttribute('aria-live', 'polite');
        const quizEl = el('div', 'np-try__quiz');
        const hintEl = el('p', 'np-try__hint');
        const insightEl = el('p', 'np-try__insight');
        card.append(taskEl, quizEl, hintEl, insightEl);

        // ---------- Monitor (cell + line on one canvas) ----------
        const monitor = el('div', 'np-try__monitor');
        const canvas = el('canvas');
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', 'Live monitor. On the right, a neuron fills with each signal, leaks back down, and flashes when it fires. On the left, a line shows the same level over the last few seconds.');
        monitor.appendChild(canvas);
        const ctx = canvas.getContext('2d');

        // ---------- Buttons + stats ----------
        const bar = el('div', 'np-try__bar');
        const sendBtn = el('button', 'np-try__send', '⚡ Send a signal <kbd>space</kbd>');
        sendBtn.type = 'button';
        const nextBtn = el('button', 'btn-secondary np-try__next', 'Next mission →');
        nextBtn.type = 'button';
        const stats = el('p', 'np-try__stats');
        bar.append(sendBtn, nextBtn, stats);

        // ---------- Finish ----------
        const finish = el('div', 'np-try__finish');
        finish.hidden = true;

        wrap.append(chips, card, monitor, bar, finish);

        // ---------- State ----------
        const history = [];   // { t, v } or { t, fire: true }: samples for the monitor
        const record = [];    // the same, kept longer, for the labelled replay at the end
        const taps = [];      // times signals arrived (ms)
        const fires = [];     // fire times (ms)
        const dots = [];      // signal dots on their way in: { t0, lane }
        let pendingKick = 0;
        let mission = 0;
        let missionDone = false;
        let tapsSinceFire = 0;
        let lastTap = -1e9;
        let leakPeak = -1e9;  // "watch it leak": highest level since the visitor started
        let lastFire = -1e9;
        let now = 0;          // our own clock (ms), so the monitor freezes when off-screen
        let running = false;
        let visible = false;
        let prev = 0;
        let lane = 0;

        // ---------- Missions ----------
        const id = () => MISSIONS[mission].id;

        function showMission(i) {
            mission = i;
            missionDone = false;
            tapsSinceFire = 0;
            leakPeak = -1e9;
            taskEl.innerHTML = MISSIONS[i].task;
            insightEl.hidden = true;
            hintEl.hidden = true;
            nextBtn.hidden = true;
            quizEl.innerHTML = '';
            quizEl.hidden = id() !== 'predict';
            if (id() === 'predict') buildQuiz();
            chipEls.forEach((c, j) => c.classList.toggle('is-current', j === i));
        }

        function hint(html) {
            hintEl.innerHTML = html;
            hintEl.hidden = false;
        }

        function complete(prefix = '') {
            if (missionDone) return;
            missionDone = true;
            chipEls[mission].classList.add('is-done');
            chipEls[mission].querySelector('span').textContent = '✓';
            hintEl.hidden = true;
            insightEl.innerHTML = prefix + MISSIONS[mission].insight;
            insightEl.hidden = false;
            if (mission < MISSIONS.length - 1) nextBtn.hidden = false;
            else setTimeout(showFinish, 1200); // let the last fire scroll into view
        }

        nextBtn.addEventListener('click', () => showMission(mission + 1));

        function buildQuiz() {
            let answered = false;
            QUIZ.forEach(opt => {
                const b = el('button', 'np-try__option', opt.text);
                b.type = 'button';
                b.addEventListener('click', () => {
                    if (answered) return;
                    answered = true;
                    [...quizEl.children].forEach((c, k) => {
                        c.disabled = true;
                        if (QUIZ[k].correct) c.classList.add('is-correct');
                    });
                    if (!opt.correct) b.classList.add('is-wrong');
                    complete(opt.correct ? '<strong>Yes!</strong> ' : '<strong>Not quite.</strong> ');
                });
                quizEl.appendChild(b);
            });
        }

        // ---------- Input ----------
        function tap() {
            dots.push({ t0: now, lane: lane++ % 3 });
            tapsSinceFire++;
            lastTap = now;
            sendBtn.classList.remove('is-pressed');
            void sendBtn.offsetWidth; // restart the press animation
            sendBtn.classList.add('is-pressed');
            if (!running) start();
            if (id() === 'fire' && !missionDone && tapsSinceFire >= 4 && fires.length === 0) {
                hint('It leaks away between taps. Tap <strong>faster</strong>!');
            }
        }

        sendBtn.addEventListener('pointerdown', e => { e.preventDefault(); tap(); });
        sendBtn.addEventListener('keydown', e => {
            if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); tap(); }
        });

        // Spacebar anywhere on the page while the monitor is on screen
        document.addEventListener('keydown', e => {
            if (!visible || e.key !== ' ' || e.repeat) return;
            const t = e.target;
            if (t === sendBtn || t.closest('button, a, input, textarea, select, [contenteditable]')) return;
            e.preventDefault();
            tap();
        });

        function onFire() {
            fires.push(now);
            lastFire = now;
            // The signals that led up to this fire: how far apart were they?
            const recent = taps.slice(-3);
            const gap = recent.length >= 2 ? (recent[recent.length - 1] - recent[0]) / (recent.length - 1) : 0;
            tapsSinceFire = 0;

            if (missionDone) return;
            if (id() === 'fire') complete();
            else if (id() === 'leak') {
                leakPeak = -1e9;
                hint('Oops, it fired. Stop <strong>just before</strong> the red line.');
            } else if (id() === 'slow') {
                if (gap >= SLOW_EDGE_MS) complete();
                else hint(`Those taps were <strong>${(gap / 1000).toFixed(2)} s</strong> apart. Go slower!`);
            } else if (id() === 'fast') {
                const quick = fires.filter(f => now - f <= FAST_WINDOW_MS).length;
                if (quick >= FAST_FIRES) complete();
            }
        }

        /** "Watch it leak": got close, stopped, and watched it sink back. */
        function checkLeak() {
            if (id() !== 'leak' || missionDone || lastTap < 0) return;
            leakPeak = Math.max(leakPeak, sim.v);
            if (dots.length) return; // a signal is still on its way in
            const quiet = now - lastTap > 1200 && sim.v <= p.v_rest + 1.5;
            if (!quiet || tapsSinceFire === 0) return;
            if (leakPeak >= NEAR_MV) complete();
            else if (leakPeak > p.v_rest + 1) {
                hint('Closer! Try <strong>two quick taps</strong>, then stop.');
                leakPeak = -1e9;
                tapsSinceFire = 0;
            }
        }

        // ---------- Drawing ----------
        function resize() {
            const r = monitor.getBoundingClientRect();
            const dpr = window.devicePixelRatio || 1;
            canvas.width = Math.max(1, Math.round(r.width * dpr));
            canvas.height = Math.max(1, Math.round(r.height * dpr));
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        window.addEventListener('resize', resize);

        function laneStart(L, w, h, i) {
            const ys = [L.cy - L.r * 0.9, L.cy, L.cy + L.r * 0.9];
            return { x: w + 2, y: ys[i] };
        }

        function drawCell(L, w, h) {
            const { cx, cy, r } = L;
            const flash = Math.max(0, 1 - (now - lastFire) / FLASH_MS);

            // Branches in from the right
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            for (let i = 0; i < 3; i++) {
                const s = laneStart(L, w, h, i);
                ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(cx + r * 0.7, cy + (s.y - cy) * 0.55); ctx.stroke();
            }

            // Body
            ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(7, 10, 19, 0.95)';
            ctx.fill();

            // Level inside the body (same height as the line's newest point)
            const ly = Math.max(L.yTip - 2, L.y(sim.v));
            ctx.save();
            ctx.beginPath(); ctx.arc(cx, cy, r - 3, 0, Math.PI * 2); ctx.clip();
            ctx.fillStyle = flash > 0 ? `rgba(255, 255, 255, ${0.25 + 0.35 * flash})` : 'rgba(0, 242, 254, 0.35)';
            ctx.fillRect(cx - r, ly, r * 2, cy + r - ly);
            ctx.strokeStyle = COLORS.accent;
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(cx - r, ly); ctx.lineTo(cx + r, ly); ctx.stroke();
            ctx.restore();

            ctx.lineWidth = 3;
            ctx.strokeStyle = flash > 0 ? '#ffffff' : 'rgba(0, 242, 254, 0.5)';
            if (flash > 0) { ctx.shadowColor = COLORS.accent; ctx.shadowBlur = 24 * flash; }
            ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
            ctx.shadowBlur = 0;

            // Tipping-point line across the body
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.beginPath(); ctx.moveTo(cx - r - 6, L.yTip); ctx.lineTo(cx + r + 6, L.yTip); ctx.stroke();
            ctx.setLineDash([]);

            // Fire: an expanding ring and a big ⚡
            if (flash > 0) {
                ctx.strokeStyle = `rgba(255, 255, 255, ${flash * 0.8})`;
                ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(cx, cy, r + (1 - flash) * 30, 0, Math.PI * 2); ctx.stroke();
            }
            if (now - lastFire < 900) {
                ctx.font = `${Math.round(r * 0.6)}px sans-serif`;
                ctx.textAlign = 'center';
                ctx.globalAlpha = Math.min(1, (900 - (now - lastFire)) / 300);
                ctx.fillText('⚡', cx, cy - r - 6);
                ctx.globalAlpha = 1;
                ctx.textAlign = 'start';
            }

            // Leaking: show it in words while the level sinks with no new signals
            const leaking = now - lastTap > TRAVEL_MS + 120 && sim.v > p.v_rest + 1 && now - lastFire > 400;
            if (leaking) {
                ctx.font = '13px Outfit, sans-serif';
                ctx.textAlign = 'center';
                ctx.globalAlpha = Math.min(1, (sim.v - p.v_rest) / 4);
                ctx.fillStyle = COLORS.leak;
                ctx.fillText('leaking ↓', cx, Math.min(h - 4, cy + r + 16));
                ctx.globalAlpha = 1;
                ctx.textAlign = 'start';
            }

            // Signal dots travelling in along the branches
            ctx.fillStyle = COLORS.accent;
            ctx.shadowColor = COLORS.accent; ctx.shadowBlur = 6;
            dots.forEach(d => {
                const k = Math.min(1, (now - d.t0) / TRAVEL_MS);
                const s = laneStart(L, w, h, d.lane);
                const ex = cx + r * 0.7, ey = cy + (s.y - cy) * 0.55;
                ctx.beginPath(); ctx.arc(s.x + (ex - s.x) * k, s.y + (ey - s.y) * k, 5, 0, Math.PI * 2); ctx.fill();
            });
            ctx.shadowBlur = 0;
        }

        function draw() {
            const w = canvas.width / (window.devicePixelRatio || 1);
            const h = canvas.height / (window.devicePixelRatio || 1);
            const L = layout(w, h, p, true);
            ctx.clearRect(0, 0, w, h);
            const { last } = drawTrace(ctx, { w, L, p, hist: history, taps, fires, tEnd: now });
            // Join the newest point of the line to the cell's level
            if (last) {
                ctx.strokeStyle = 'rgba(0, 242, 254, 0.5)';
                ctx.setLineDash([2, 3]);
                ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.moveTo(last.sx, last.sy); ctx.lineTo(L.cx - L.r, Math.max(L.yTip - 2, L.y(sim.v))); ctx.stroke();
                ctx.setLineDash([]);
                ctx.fillStyle = COLORS.accent;
                ctx.beginPath(); ctx.arc(last.sx, last.sy, 3.5, 0, Math.PI * 2); ctx.fill();
            }
            drawCell(L, w, h);
        }

        // ---------- Loop ----------
        function frame(t) {
            if (!running) return;
            const dt = Math.min(t - prev, 100);
            prev = t;
            if (visible) {
                now += dt;
                // Signals that reached the cell this frame
                for (let i = dots.length - 1; i >= 0; i--) {
                    if (now - dots[i].t0 >= TRAVEL_MS) {
                        pendingKick += KICK_MV;
                        taps.push(now);
                        dots.splice(i, 1);
                    }
                }
                let simMs = dt / 1000 * SIM_MS_PER_SECOND;
                let fired = false;
                while (simMs > 0) {
                    const vBefore = sim.v;
                    if (sim.step(SIM_DT, 0, pendingKick)) {
                        // draw the crossing, a spike to the top, then the reset
                        const a = { t: now, v: Math.max(vBefore, p.v_th) }, b = { t: now, fire: true };
                        history.push(a, b); record.push(a, b);
                        fired = true;
                    }
                    pendingKick = 0;
                    simMs -= SIM_DT;
                }
                const s = { t: now, v: sim.v };
                history.push(s); record.push(s);
                while (history.length && now - history[0].t > WINDOW_MS + 500) history.shift();
                while (record.length > 40000) record.shift();
                while (taps.length > 400) taps.shift();
                if (fired) onFire();
                checkLeak();

                const perSec = fires.filter(f => now - f <= 3000).length / 3;
                stats.innerHTML = `<strong>${fires.length}</strong> fires · <strong>${perSec.toFixed(1)}</strong> per second`;
                draw();
            }
            requestAnimationFrame(frame);
        }

        function start() {
            if (running) return;
            running = true;
            resize();
            prev = performance.now();
            requestAnimationFrame(frame);
        }

        if ('IntersectionObserver' in window) {
            new IntersectionObserver(([e]) => {
                visible = e.isIntersecting;
                if (visible) start();
            }, { threshold: 0.3 }).observe(monitor);
        } else {
            visible = true;
        }

        // ---------- Finish: your own trace, labelled ----------
        /** Finds the stretch of the visitor's trace that shows the whole loop best. */
        const REPLAY_MS = 5000;

        function pickMoment() {
            let best = null;
            fires.forEach(tf => {
                // the longest uninterrupted drop before this fire (not counting resets) = the clearest leak
                let runStart = null, prevS = null, bestRun = null;
                const endRun = () => {
                    if (runStart && prevS) {
                        const drop = runStart.v - prevS.v;
                        if (!bestRun || drop > bestRun.drop) bestRun = { from: runStart, to: prevS, drop };
                    }
                    runStart = null;
                };
                for (const s of record) {
                    if (s.t < tf - REPLAY_MS + 1200) continue;
                    if (s.t >= tf) break;
                    if (s.fire) { endRun(); prevS = null; continue; }
                    if (prevS && s.v < prevS.v - 0.001) { if (!runStart) runStart = prevS; }
                    else endRun();
                    prevS = s;
                }
                endRun();
                const score = bestRun ? bestRun.drop : 0;
                if (!best || score >= best.score) best = { tf, score, leak: bestRun };
            });
            if (!best) return null;
            const tf = best.tf;
            const samples = record.filter(s => !s.fire);
            // collect: from the lowest point in the second before the fire, up to the fire
            const before = samples.filter(s => s.t > tf - 1000 && s.t < tf);
            const low = before.reduce((m, s) => (s.v < m.v ? s : m), before[0] || { t: tf, v: p.v_rest });
            // reset: the lowest point just after the fire
            const after = samples.filter(s => s.t > tf && s.t < tf + 800);
            const reset = after.reduce((m, s) => (s.v < m.v ? s : m), after[0] || { t: tf, v: p.v_reset });
            return { tf, tEnd: tf + 1200, leak: best.leak, low, reset };
        }

        function showFinish() {
            if (onFinish) onFinish();
            finish.innerHTML = '';
            const box = NP.ExplanationBox({
                title: 'Your neuron loop',
                body: 'This is <strong>your</strong> trace, frozen. Most neurons in your brain run a loop like this. Scientists call it the <em>leaky integrate-and-fire</em> model.',
                key: [
                    { color: COLORS.collect, label: 'Collect', text: 'signals add up' },
                    { color: COLORS.leak, label: 'Leak', text: 'it drains between signals' },
                    { color: COLORS.fire, label: 'Fire', text: 'past the tipping point' },
                    { color: COLORS.reset, label: 'Reset', text: 'drops, then starts again' },
                ],
            });
            const frame = el('div', 'np-try__replay');
            const c = el('canvas');
            c.setAttribute('role', 'img');
            c.setAttribute('aria-label', 'Your own trace with four labels: collect where it rises, leak where it drains, fire at the spike, reset where it drops after the spike.');
            frame.appendChild(c);
            box.insertBefore(frame, box.querySelector('.np-explain__key'));
            finish.appendChild(box);
            finish.hidden = false;

            const m = pickMoment();
            const render = () => {
                const r = frame.getBoundingClientRect();
                const dpr = window.devicePixelRatio || 1;
                c.width = Math.max(1, Math.round(r.width * dpr));
                c.height = Math.max(1, Math.round(r.height * dpr));
                const g = c.getContext('2d');
                g.setTransform(dpr, 0, 0, dpr, 0, 0);
                const w = r.width, h = r.height;
                const L = layout(w, h, p, false);
                if (!m) return;
                const { x } = drawTrace(g, { w, L, p, hist: record, taps, fires, tEnd: m.tEnd, windowMs: REPLAY_MS, labels: false });

                g.font = '600 13px Outfit, sans-serif';
                const pin = (text, color, px, py, ty, shift = 0) => {
                    g.strokeStyle = color; g.lineWidth = 1;
                    g.beginPath(); g.moveTo(px, py); g.lineTo(px + shift, ty); g.stroke();
                    g.fillStyle = color;
                    g.beginPath(); g.arc(px, py, 4, 0, Math.PI * 2); g.fill();
                    tag(g, text, Math.max(34, Math.min(w - 34, px + shift)), ty + 5, color, 'center');
                };
                // leak: highlight the drop in amber
                if (m.leak && x(m.leak.from.t) > 0) {
                    g.strokeStyle = COLORS.leak; g.lineWidth = 4;
                    g.beginPath();
                    record.forEach(s => {
                        if (!s.fire && s.t >= m.leak.from.t && s.t <= m.leak.to.t) g.lineTo(x(s.t), L.y(s.v));
                    });
                    g.stroke();
                    const mid = record.find(s => !s.fire && s.t >= (m.leak.from.t + m.leak.to.t) / 2) || m.leak.to;
                    pin('leak', COLORS.leak, x(mid.t), L.y(mid.v), Math.min(h - 14, L.y(mid.v) + 40));
                }
                const mid = record.find(s => !s.fire && s.t >= (m.low.t + m.tf) / 2) || m.low;
                pin('collect', COLORS.collect, x(mid.t), L.y(mid.v), Math.max(36, L.yTip - 26), -34);
                tag(g, 'fire', Math.min(w - 40, x(m.tf) + 8), 34, COLORS.fire);
                pin('reset', COLORS.reset, x(m.reset.t), L.y(m.reset.v), Math.min(h - 14, L.y(m.reset.v) + 26));
            };
            requestAnimationFrame(render);
            window.addEventListener('resize', render);
            finish.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }

        showMission(0);
        stats.innerHTML = '<strong>0</strong> fires · <strong>0.0</strong> per second';

        return { el: wrap, start };
    }

    NP.TryView = TryView;
})(window.NP);
