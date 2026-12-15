/**
 * HHSequence: Stop 2's "Watch a fire, slowly". One fire from the Hodgkin–Huxley model,
 * slowed down thousands of times and split into five steps, each with its own caption.
 *
 *   1. Rest            all doors shut
 *   2. Nudge           two signals push the level to the tipping point; in-doors start to open
 *   3. Rush in         open in-doors open more in-doors; the level shoots up
 *   4. Jam + rush out  in-doors jam shut; slow out-doors open; the level falls
 *   5. Dip + recover   the level dips below rest; until the jams clear it can't fire again
 *
 * The whole fire is simulated once up front (HHSimulator.step), then played back at a
 * different slow-motion speed for each step, so every step gets a few seconds of screen time.
 * Uses the same step bar / caption / controls styles as Stop 1 (np-neuron__*).
 *
 * Usage:
 *   const seq = NP.HHSequence({ sim: new HHSimulator() });
 *   container.appendChild(seq.el);
 *   seq.start();
 */
(function (NP) {
    'use strict';

    const DT = 0.01;                          // simulation step (ms)
    const T_TOTAL = 30;                       // ms of simulated time
    const SIGNALS = [[5, 1, 5], [6.2, 1, 5]]; // [start ms, length ms, strength]: two small signals

    const PHASES = [
        {
            name: 'Rest',
            caption: 'A close-up of the cell\'s wall. It has two kinds of tiny <strong>doors</strong>, and right now they are all shut.',
            duration: 4000,
        },
        {
            name: 'Nudge',
            caption: 'Two signals arrive and push the level up to the <strong>tipping point</strong>. A few <span class="np-in">in-doors</span> start to open.',
            duration: 5000,
        },
        {
            name: 'Rush in',
            caption: 'Charge <strong>rushes in</strong> through the open in-doors, and that opens even more in-doors. The level shoots up. This runaway is the fire.',
            duration: 5000,
        },
        {
            name: 'Jam + rush out',
            caption: 'The in-doors <strong>jam shut</strong> 🔒 on their own. The slow <span class="np-out">out-doors</span> finally open, charge rushes out, and the level falls.',
            duration: 6000,
        },
        {
            name: 'Dip + recover',
            caption: 'The out-doors are slow to close, so the level <strong>dips below rest</strong>. Until the jams clear, it\'s very hard to fire again.',
            duration: 6500,
        },
    ];

    /** Simulate one fire and find where each step starts (in simulated ms). */
    function simulate(sim) {
        sim.reset();
        const samples = [];
        for (let t = 0; t <= T_TOTAL + 1e-9; t += DT) {
            const I = SIGNALS.reduce((sum, [a, d, x]) => sum + (t >= a && t < a + d ? x : 0), 0);
            samples.push({ t, v: sim.v, m: sim.m, h: sim.h, n: sim.n, iNa: sim.iNa || 0, iK: sim.iK || 0 });
            sim.step(DT, I);
        }
        const find = (from, test) => samples.find(s => s.t >= from && test(s)) || samples[samples.length - 1];
        const tTip = find(SIGNALS[0][0], s => s.v >= -55).t;
        const tPeak = samples.reduce((best, s) => (s.v > best.v ? s : best), samples[0]).t;
        const tBack = find(tPeak, s => s.v <= -65).t;
        const starts = [0, 3.5, tTip, tPeak, tBack, T_TOTAL];
        return { samples, starts };
    }

    function HHSequence({ sim }) {
        const { samples, starts } = simulate(sim);
        const at = t => samples[Math.max(0, Math.min(samples.length - 1, Math.round(t / DT)))];

        // ---------------- DOM ----------------
        const wrap = document.createElement('figure');
        wrap.className = 'np-neuron np-hh';

        const steps = document.createElement('ol');
        steps.className = 'np-neuron__steps';
        const stepButtons = PHASES.map((ph, i) => {
            const li = document.createElement('li');
            const b = document.createElement('button');
            b.type = 'button';
            b.innerHTML = `<span>${i + 1}</span> ${ph.name}`;
            b.addEventListener('click', () => goTo(i));
            li.appendChild(b);
            steps.appendChild(li);
            return b;
        });

        const stage = document.createElement('div');
        stage.className = 'np-hh__stage';
        const canvas = document.createElement('canvas');
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', 'A close-up of the cell wall with two kinds of doors, next to a graph of the level inside the cell during one fire.');
        stage.appendChild(canvas);
        const ctx = canvas.getContext('2d');

        const progress = document.createElement('div');
        progress.className = 'np-neuron__progress';
        const progressBar = document.createElement('div');
        progress.appendChild(progressBar);

        const caption = document.createElement('figcaption');
        caption.className = 'np-neuron__caption';
        caption.setAttribute('aria-live', 'polite');

        const controls = document.createElement('div');
        controls.className = 'np-neuron__controls';
        const btn = (text, cls, onClick) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = cls;
            b.textContent = text;
            b.addEventListener('click', onClick);
            controls.appendChild(b);
            return b;
        };
        const backBtn = btn('◀ Back', 'btn-secondary', () => goTo(Math.max(0, phase - 1)));
        const playBtn = btn('Pause', 'btn-primary', () => setPlaying(!playing));
        const nextBtn = btn('Next ▶', 'btn-secondary', () => goTo(Math.min(PHASES.length - 1, phase + 1)));

        wrap.append(steps, stage, progress, caption, controls);

        // ---------------- State ----------------
        const wall = NP.HHWall();
        let phase = 0;
        let phaseTime = 0;   // real ms spent in this phase
        let playing = true;
        let finished = false;
        let running = false;
        let prev = 0;

        const simTime = () => {
            const a = starts[phase], b = starts[phase + 1];
            return a + (b - a) * Math.min(1, phaseTime / PHASES[phase].duration);
        };

        function goTo(i) {
            phase = i;
            phaseTime = 0;
            finished = false;
            caption.innerHTML = `<span class="np-neuron__phase">Step ${i + 1} of ${PHASES.length}: ${PHASES[i].name}</span>${PHASES[i].caption}`;
            stepButtons.forEach((b, j) => {
                b.classList.toggle('is-current', j === i);
                b.classList.toggle('is-done', j < i);
                b.setAttribute('aria-current', j === i ? 'step' : 'false');
            });
            backBtn.disabled = i === 0;
            nextBtn.disabled = i === PHASES.length - 1;
            if (!playing) setPlaying(true);
            updateButtons();
        }

        function setPlaying(on) {
            playing = on;
            if (on && finished) { goTo(0); return; }
            updateButtons();
        }

        function updateButtons() {
            playBtn.textContent = finished ? 'Replay' : playing ? 'Pause' : 'Play';
        }

        // ---------------- Drawing ----------------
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
            const t = simTime();
            wall.draw(ctx, L.wall);

            // Signals arriving (step 2): a little label while each signal is on
            const sig = SIGNALS.findIndex(([a, d]) => t >= a && t < a + d + 0.4);
            if (sig >= 0) {
                ctx.font = '600 13px Outfit, sans-serif';
                ctx.fillStyle = '#00f2fe';
                ctx.textAlign = 'center';
                ctx.fillText(`⚡ signal ${sig + 1} arrives`, L.wall.x + L.wall.w / 2, L.wall.y + L.wall.h - 26);
                ctx.textAlign = 'left';
            }

            const shown = samples.filter(s => s.t <= t);
            const { x, y } = NP.hhTrace(ctx, { box: L.trace, samples: shown, ghost: samples, tStart: 0, tEnd: T_TOTAL });
            const now = at(t);
            ctx.fillStyle = '#00f2fe';
            ctx.beginPath(); ctx.arc(x(t), y(now.v), 5, 0, Math.PI * 2); ctx.fill();
        }

        function frame(ts) {
            if (!running) return;
            const dt = Math.min(ts - prev, 100);
            prev = ts;
            if (playing && !finished) {
                phaseTime += dt;
                if (phaseTime >= PHASES[phase].duration + 900) {
                    if (phase < PHASES.length - 1) goTo(phase + 1);
                    else { finished = true; phaseTime = PHASES[phase].duration; updateButtons(); }
                }
            }
            const t = simTime();
            const s = at(t);
            wall.update(playing && !finished ? dt : 0, s);
            progressBar.style.width = `${Math.min(100, phaseTime / PHASES[phase].duration * 100)}%`;
            draw();
            requestAnimationFrame(frame);
        }

        function start() {
            if (!running) {
                running = true;
                resize();
                prev = performance.now();
                requestAnimationFrame(frame);
            }
            if (!playing && !finished) setPlaying(true);
        }

        function pause() { if (playing) setPlaying(false); }

        goTo(0);
        resize();
        draw();
        return { el: wrap, start, pause };
    }

    NP.HHSequence = HHSequence;
})(window.NP);
