/**
 * HHTryView: Stop 2's "Now you try". The visitor sends signals into a Hodgkin–Huxley neuron
 * and watches the doors in its wall.
 *
 *   Missions:
 *     1. Make it fire       one small signal isn't enough; two quick ones tip it over
 *     2. Bigger fire?       many fast signals still give the same height: all or nothing
 *     3. Fire again!        right after a fire the in-doors are jammed, so it can't fire yet
 *     4. Block the in-doors with the in-doors blocked, nothing fires (how dentists numb pain)
 *   Then the visitor's own fire is frozen and labelled, and the science names are revealed.
 *
 * Reuses Stop 1's "Now you try" styles (np-try__*) and Stop 2's drawing helpers (hh-wall.js).
 * Tuning checked with a script: one tap never fires, two taps up to ~0.5 s apart do,
 * and two taps can't fire it again for about 3.5 s after a fire.
 */
(function (NP) {
    'use strict';

    const SIM_MS_PER_SECOND = 4;     // slow motion: one fire (~2 ms) takes about half a second
    const DT = 0.01;                 // simulation step (ms)
    const TAP_MS = 1;                // each signal is a small input lasting 1 simulated ms…
    const TAP_I = 5;                 // …of this strength (one alone is below the tipping point)
    const WINDOW_MS = 10000;         // the trace shows the last 10 s
    const BLOCKED_G_NA = 10;         // in-doors blocked: 10 instead of 120
    const C = () => NP.HH_COLORS;

    const MISSIONS = [
        {
            id: 'fire', chip: 'Make it fire',
            task: 'Tap <strong>Send a signal</strong> and watch the doors. Can you make it fire?',
            insight: '<strong>It fired!</strong> Once enough in-doors open, they open the rest. It\'s a runaway.',
        },
        {
            id: 'bigger', chip: 'Bigger fire?',
            task: 'Tap <strong>5 times, super fast</strong>. Does the fire get bigger?',
            insight: '<strong>Same height!</strong> Every fire is all or nothing.',
        },
        {
            id: 'again', chip: 'Fire again!',
            task: 'Make it fire, then try to fire again <strong>straight away</strong>.',
            insight: '<strong>Jammed doors need a moment.</strong> That wait sets a neuron\'s speed limit.',
        },
        {
            id: 'block', chip: 'Block the in-doors',
            task: 'Switch on <strong>Block in-doors</strong>, then try to make it fire.',
            insight: '<strong>Nothing!</strong> The numbing injection at the dentist works like this: it blocks these doors, so pain signals can\'t get through.',
        },
    ];

    function el(tag, className, html) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (html !== undefined) node.innerHTML = html;
        return node;
    }

    function HHTryView({ sim, onFinish }) {
        sim.reset();
        const G_NA = sim.params.g_na;
        const wrap = el('div', 'np-try np-hh');

        // ---------- Mission chips + card ----------
        const chips = el('ol', 'np-try__chips');
        const chipEls = MISSIONS.map((m, i) => {
            const li = el('li', 'np-try__chip', `<span>${i + 1}</span> ${m.chip}`);
            chips.appendChild(li);
            return li;
        });
        const card = el('div', 'np-try__card');
        const taskEl = el('p', 'np-try__task');
        taskEl.setAttribute('aria-live', 'polite');
        const hintEl = el('p', 'np-try__hint');
        const insightEl = el('p', 'np-try__insight');
        card.append(taskEl, hintEl, insightEl);

        // ---------- Stage ----------
        const stage = el('div', 'np-hh__stage np-hh__stage--live');
        const canvas = el('canvas');
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', 'Live view: the cell wall with its in-doors and out-doors, and a graph of the level inside the cell over the last few seconds.');
        stage.appendChild(canvas);
        const ctx = canvas.getContext('2d');

        // ---------- Buttons ----------
        const bar = el('div', 'np-try__bar');
        const sendBtn = el('button', 'np-try__send', '⚡ Send a signal <kbd>space</kbd>');
        sendBtn.type = 'button';
        const blockBtn = el('button', 'btn-secondary np-hh__block', '🚫 Block in-doors');
        blockBtn.type = 'button';
        blockBtn.setAttribute('aria-pressed', 'false');
        blockBtn.hidden = true;
        const nextBtn = el('button', 'btn-secondary np-try__next', 'Next mission →');
        nextBtn.type = 'button';
        const stats = el('p', 'np-try__stats');
        bar.append(sendBtn, blockBtn, nextBtn, stats);

        const finish = el('div', 'np-try__finish');
        finish.hidden = true;
        wrap.append(chips, card, stage, bar, finish);

        // ---------- State ----------
        const wall = NP.HHWall();
        const history = [];      // { t, v } (t in real ms)
        const record = [];       // longer copy for the replay
        const taps = [];         // real times of taps
        const fires = [];        // { t, peak }
        let pulses = [];         // simulated input pulses: { from, to } in sim ms
        let simT = 0;            // simulated ms
        let now = 0;             // real ms (our own clock; stops when off screen)
        let mission = 0, missionDone = false;
        let blocked = false, blockedTaps = 0, blockedSince = 0;
        let jammedSeen = false;
        let attemptAt = null;
        let missionFires = 0;    // fires when this mission started
        let pendingBigger = null;    // "fire again": when the visitor tried during the jam
        let lastFire = -1e9, peakWatch = null;
        let lastTap = -1e9;
        let running = false, visible = false, prev = 0;

        const id = () => MISSIONS[mission].id;

        function hint(html) { hintEl.innerHTML = html; hintEl.hidden = false; }

        function showMission(i) {
            mission = i;
            missionDone = false;
            jammedSeen = false;
            attemptAt = null;
            pendingBigger = null;
            missionFires = fires.length;
            taskEl.innerHTML = MISSIONS[i].task;
            hintEl.hidden = true;
            insightEl.hidden = true;
            nextBtn.hidden = true;
            blockBtn.hidden = id() !== 'block';
            chipEls.forEach((c, j) => c.classList.toggle('is-current', j === i));
        }

        function complete() {
            if (missionDone) return;
            missionDone = true;
            chipEls[mission].classList.add('is-done');
            chipEls[mission].querySelector('span').textContent = '✓';
            hintEl.hidden = true;
            insightEl.innerHTML = MISSIONS[mission].insight;
            insightEl.hidden = false;
            if (mission < MISSIONS.length - 1) nextBtn.hidden = false;
            else setTimeout(showFinish, 900);
        }

        nextBtn.addEventListener('click', () => showMission(mission + 1));

        function setBlocked(on) {
            blocked = on;
            sim.params.g_na = on ? BLOCKED_G_NA : G_NA;
            blockBtn.setAttribute('aria-pressed', String(on));
            blockBtn.classList.toggle('is-on', on);
            blockBtn.textContent = on ? '✓ In-doors blocked (tap to undo)' : '🚫 Block in-doors';
            blockedTaps = 0;
            blockedSince = now;
        }
        blockBtn.addEventListener('click', () => setBlocked(!blocked));

        // ---------- Input ----------
        function tap() {
            pulses.push({ from: simT, to: simT + TAP_MS });
            taps.push(now);
            lastTap = now;
            sendBtn.classList.remove('is-pressed');
            void sendBtn.offsetWidth;
            sendBtn.classList.add('is-pressed');
            if (blocked) blockedTaps++;
            if (!running) start();

            // "Fire again": tapping while the doors are still jammed
            if (id() === 'again' && !missionDone && fires.length && now - lastFire > 400 && now - lastFire < 3200) {
                if (taps.filter(t => t > lastFire + 400).length >= 2) attemptAt = now;
            }
        }
        sendBtn.addEventListener('pointerdown', e => { e.preventDefault(); tap(); });
        sendBtn.addEventListener('keydown', e => {
            if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); tap(); }
        });
        document.addEventListener('keydown', e => {
            if (!visible || e.key !== ' ' || e.repeat) return;
            const t = e.target;
            if (t === sendBtn || t.closest('button, a, input, textarea, select, [contenteditable]')) return;
            e.preventDefault();
            tap();
        });

        function onFire() {
            lastFire = now;
            peakWatch = { t: now, peak: sim.v };
        }

        /** Called once a fire has reached its peak. */
        function onPeak(f) {
            fires.push(f);
            if (missionDone) return;
            if (id() === 'fire') complete();
            else if (id() === 'bigger') pendingBigger = f; else if (id() === 'again') {
                if (jammedSeen) complete();
            }
        }

        function checkHints() {
            if (missionDone) return;
            // "Fire again": the attempt didn't fire, so the doors were jammed
            if (attemptAt !== null && now - attemptAt > 700) {
                if (lastFire < attemptAt) {
                    jammedSeen = true;
                    wall.warnJammed();
                    hint('Jammed! 🔒 Wait a few seconds, then try again.');
                }
                attemptAt = null;
            }
            // "Bigger fire?": count the taps around the fire once they're all in
            if (pendingBigger && now - pendingBigger.t > 1200) {
                const n = taps.filter(t => Math.abs(t - pendingBigger.t) <= 1200).length;
                if (n >= 4) complete();
                else hint(`That was ${n} taps. Try <strong>5 super-fast</strong> ones!`);
                pendingBigger = null;
                if (missionDone) return;
            }
            if (id() === 'again' && !jammedSeen && fires.length > missionFires && now - lastFire > 3500 && hintEl.hidden) {
                hint('Be quicker: two taps <strong>right after</strong> the ⚡.');
            }
            if (id() === 'fire' && taps.length && !fires.length && now - lastTap > 1500 && hintEl.hidden) {
                hint('One small signal isn\'t enough. Try <strong>two quick taps</strong>.');
            }
            if (id() === 'block' && blocked && blockedTaps >= 4 && now - lastTap > 1500 && now - lastFire > 3000) complete();
            if (id() === 'block' && !blocked && taps.length && now - lastTap < 50 && hintEl.hidden && fires.length) {
                hint('Switch on <strong>Block in-doors</strong> first.');
            }
        }

        // ---------- Drawing ----------
        function resize() {
            const r = stage.getBoundingClientRect();
            const dpr = window.devicePixelRatio || 1;
            canvas.width = Math.max(1, Math.round(r.width * dpr));
            canvas.height = Math.max(1, Math.round(r.height * dpr));
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        window.addEventListener('resize', resize);

        function draw() {
            const dpr = window.devicePixelRatio || 1;
            const w = canvas.width / dpr, h = canvas.height / dpr;
            ctx.clearRect(0, 0, w, h);
            const L = NP.hhLayout(w, h);
            wall.draw(ctx, L.wall);
            const refLine = id() === 'bigger' && fires.length ? fires[0].peak : undefined;
            const { x } = NP.hhTrace(ctx, { box: L.trace, samples: history, tStart: now - WINDOW_MS, tEnd: now, taps, refLine });
            ctx.font = '16px sans-serif';
            ctx.textAlign = 'center';
            fires.forEach(f => { const fx = x(f.t); if (fx >= L.trace.x) ctx.fillText('⚡', fx, L.trace.y + 16); });
            ctx.textAlign = 'left';
        }

        // ---------- Loop ----------
        function frame(ts) {
            if (!running) return;
            const dt = Math.min(ts - prev, 100);
            prev = ts;
            if (visible) {
                now += dt;
                let simMs = dt / 1000 * SIM_MS_PER_SECOND;
                while (simMs > 0) {
                    const I = pulses.reduce((sum, p) => sum + (simT >= p.from && simT < p.to ? TAP_I : 0), 0);
                    if (sim.step(DT, I)) onFire();
                    simT += DT;
                    simMs -= DT;
                    if (peakWatch && sim.v > peakWatch.peak) peakWatch.peak = sim.v;
                }
                pulses = pulses.filter(p => p.to > simT);
                if (peakWatch && sim.v < peakWatch.peak - 5) { onPeak(peakWatch); peakWatch = null; }

                const s = { t: now, v: sim.v };
                history.push(s); record.push(s);
                while (history.length && now - history[0].t > WINDOW_MS + 500) history.shift();
                while (record.length > 20000) record.shift();
                while (taps.length > 300) taps.shift();

                wall.update(dt, { m: sim.m, h: sim.h, n: sim.n, iNa: sim.iNa, iK: sim.iK, blocked });
                checkHints();
                stats.innerHTML = `<strong>${fires.length}</strong> fires`;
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
            }, { threshold: 0.3 }).observe(stage);
        } else {
            visible = true;
        }

        // ---------- Finish: your own fire, labelled ----------
        function showFinish() {
            if (onFinish) onFinish();
            finish.innerHTML = '';
            const box = NP.ExplanationBox({
                title: 'Your fire, up close',
                body: 'The doors have real names. Hodgkin and Huxley worked out how they behave in 1952 by measuring a squid\'s giant nerve fibre, long before anyone could see the doors themselves. They shared a Nobel Prize for it in 1963.',
                key: [
                    { color: C().in, label: 'In-doors', text: 'are sodium channels' },
                    { color: C().out, label: 'Out-doors', text: 'are potassium channels' },
                    { color: C().jam, label: 'Jammed', text: 'scientists call it "inactivation"' },
                ],
            });
            const frameEl = el('div', 'np-try__replay');
            const c = el('canvas');
            c.setAttribute('role', 'img');
            c.setAttribute('aria-label', 'Your own fire, labelled: rush in as it shoots up, rush out as it falls, and the dip below rest.');
            frameEl.appendChild(c);
            box.insertBefore(frameEl, box.querySelector('.np-explain__key'));
            finish.appendChild(box);
            finish.hidden = false;

            // The last fire made with the in-doors working
            const f = [...fires].reverse().find(x => x.peak > 20) || fires[fires.length - 1];
            const render = () => {
                const r = frameEl.getBoundingClientRect();
                const dpr = window.devicePixelRatio || 1;
                c.width = Math.max(1, Math.round(r.width * dpr));
                c.height = Math.max(1, Math.round(r.height * dpr));
                const g = c.getContext('2d');
                g.setTransform(dpr, 0, 0, dpr, 0, 0);
                if (!f) return;
                const box2 = { x: 0, y: 0, w: r.width, h: r.height };
                const tStart = f.t - 1500, tEnd = f.t + 3500;
                const { x, y } = NP.hhTrace(g, { box: box2, samples: record, tStart, tEnd, labels: false });
                const pts = record.filter(s => s.t >= tStart && s.t <= tEnd);
                const peak = pts.reduce((a, s) => (s.v > a.v ? s : a), pts[0]);
                const after = pts.filter(s => s.t > peak.t);
                const dip = after.reduce((a, s) => (s.v < a.v ? s : a), after[0] || peak);
                const pick = (list, v) => list.reduce((a, s) => (Math.abs(s.v - v) < Math.abs(a.v - v) ? s : a), list[0] || peak);
                const rise = pick(pts.filter(s => s.t < peak.t && s.t > peak.t - 600), -10);
                const fall = pick(after.filter(s => s.t < dip.t), -10);
                g.font = '600 13px Outfit, sans-serif';
                const pin = (text, color, s, dx, dy) => {
                    const px = x(s.t), py = y(s.v);
                    g.strokeStyle = color; g.lineWidth = 1;
                    g.beginPath(); g.moveTo(px, py); g.lineTo(px + dx, py + dy); g.stroke();
                    g.fillStyle = color;
                    g.beginPath(); g.arc(px, py, 4, 0, Math.PI * 2); g.fill();
                    NP.hhTag(g, text, Math.max(40, Math.min(r.width - 50, px + dx)), py + dy + 5, color, 'center');
                };
                pin('rush in', C().in, rise, -60, -10);
                pin('jam + rush out', C().out, fall, 75, -10);
                pin('dip', C().jam, dip, 50, 4);
            };
            requestAnimationFrame(render);
            window.addEventListener('resize', render);
        }

        showMission(0);
        stats.innerHTML = '<strong>0</strong> fires';
        return { el: wrap, start };
    }

    NP.HHTryView = HHTryView;
})(window.NP);
