/**
 * NeuronView: one neuron's loop, shown as a slow, guided sequence.
 *
 * Six phases, each with its own caption, so a beginner can watch one idea at a time:
 *   1. Rest       – the cell is calm and its level is low
 *   2. Collect    – a few signals arrive; each one raises the level a little
 *   3. Leak       – the signals stop; the level slowly drains away
 *   4. Build up   – signals arrive quickly; they add up faster than they leak
 *   5. Fire       – the level crosses the tipping point; a pulse goes to the next neuron
 *   6. Reset      – the level drops back down, and the loop can start again
 *
 * The level is the real integrate-and-fire simulation (LIFSimulator.step),
 * played in slow motion. The visitor can play/pause, step back and forward,
 * or jump to a phase from the step bar.
 *
 * Usage:
 *   const view = NP.NeuronView({ sim: new LIFSimulator() });
 *   container.appendChild(view.el);
 *   view.start();
 */
(function (NP) {
    'use strict';

    const SVG_NS = 'http://www.w3.org/2000/svg';

    // Slow motion: simulated milliseconds per real second.
    // The neuron's leak takes ~10 ms, so at 8 ms/s a person sees it over ~1.25 s.
    const SIM_MS_PER_SECOND = 8;
    const SIM_DT = 0.05;      // simulation step (ms)
    const KICK_MV = 6;        // how much one arriving signal raises the level (mV)
    const TRAVEL_MS = 900;    // time for a signal dot to travel in along a branch
    const PULSE_MS = 1600;    // time for the fired pulse to reach the next neuron

    // Geometry (SVG viewBox units)
    const SOMA = { x: 250, y: 130, r: 72 };
    const LEVEL_TOP_MV = -50;    // mapped to the tipping-point line
    const LEVEL_BOTTOM_MV = -78; // mapped to the bottom of the cell
    const Y_TIP = 100;
    const Y_BOTTOM = SOMA.y + SOMA.r;

    const BRANCHES = [
        'M 14 40 C 90 40, 140 70, 186 98',
        'M 6 130 C 80 130, 130 130, 178 130',
        'M 14 220 C 90 220, 140 190, 186 162',
    ];
    const AXON = 'M 322 130 L 548 130';

    /**
     * The script. `start` is the level (mV) the phase begins at, so any phase can be
     * jumped to directly. `signals` are times (ms after the phase starts) when a signal
     * sets off along a branch. `untilFire` keeps sending signals until the cell fires.
     */
    const PHASES = [
        {
            name: 'Rest',
            caption: 'This is a <strong>neuron</strong> at rest. The blue level shows how much charge it holds. Right now it\'s low and calm.',
            duration: 4000, start: 'rest', signals: [],
        },
        {
            name: 'Collect',
            caption: 'Signals arrive from other neurons along these branches. <strong>Each signal adds a little</strong> to the level.',
            duration: 4900, start: 'rest', signals: [300, 1500, 2700, 3900],
        },
        {
            name: 'Leak',
            caption: 'When signals stop, the charge <strong>slowly leaks away</strong> and the level sinks back to rest.',
            duration: 5000, start: 'keep', signals: [], // carries on from Collect; if jumped to directly, starts part-full
        },
        {
            name: 'Build up',
            caption: 'Now signals arrive <strong>quickly</strong>. They add up faster than they can leak, so the level climbs towards the red line…',
            duration: 9000, start: 'rest', signals: [], untilFire: 320,
        },
        {
            name: 'Fire',
            caption: '<strong>Tipping point!</strong> The neuron fires: one quick pulse shoots down to the next neuron. This is how neurons talk.',
            duration: 3500, start: 'fire', signals: [],
        },
        {
            name: 'Reset',
            caption: 'After firing, the level drops (even a bit below rest), then settles. The neuron is ready to <strong>start the loop again</strong>.',
            duration: 5000, start: 'reset', signals: [],
        },
    ];

    function svg(tag, attrs = {}, parent) {
        const node = document.createElementNS(SVG_NS, tag);
        for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
        if (parent) parent.appendChild(node);
        return node;
    }

    function NeuronView({ sim }) {
        sim.reset();
        const p = sim.params;

        // ---------------- Build the picture ----------------
        const wrap = document.createElement('figure');
        wrap.className = 'np-neuron';

        const root = svg('svg', {
            viewBox: '0 0 640 260',
            class: 'np-neuron__svg',
            role: 'img',
            'aria-label': 'A neuron. Signals flow in along branches and fill the cell. When the level crosses the dashed tipping-point line, the cell fires a pulse to the next neuron and resets.',
        });

        const defs = svg('defs', {}, root);
        const clip = svg('clipPath', { id: 'np-soma-clip' }, defs);
        svg('circle', { cx: SOMA.x, cy: SOMA.y, r: SOMA.r - 3 }, clip);

        const branchEls = BRANCHES.map(d => svg('path', { d, class: 'np-neuron__branch' }, root));
        const axonEl = svg('path', { d: AXON, class: 'np-neuron__branch' }, root);
        const nextCell = svg('circle', { cx: 572, cy: 130, r: 22, class: 'np-neuron__next' }, root);

        const soma = svg('circle', { cx: SOMA.x, cy: SOMA.y, r: SOMA.r, class: 'np-neuron__soma' }, root);
        const levelGroup = svg('g', { 'clip-path': 'url(#np-soma-clip)' }, root);
        const level = svg('rect', { x: SOMA.x - SOMA.r, width: SOMA.r * 2, y: Y_BOTTOM, height: 0, class: 'np-neuron__level' }, levelGroup);
        const surface = svg('line', { x1: SOMA.x - SOMA.r, x2: SOMA.x + SOMA.r, y1: Y_BOTTOM, y2: Y_BOTTOM, class: 'np-neuron__surface' }, levelGroup);
        svg('line', { x1: SOMA.x - SOMA.r - 8, x2: SOMA.x + SOMA.r + 8, y1: Y_TIP, y2: Y_TIP, class: 'np-neuron__tip' }, root);

        const label = (text, x, y, cls = '') => {
            const t = svg('text', { x, y, class: `np-neuron__label ${cls}` }, root);
            t.textContent = text;
            return t;
        };
        const labels = {
            in: label('signals in', 70, 22),
            tip: label('tipping point', SOMA.x + SOMA.r + 14, Y_TIP + 4, 'np-neuron__label--tip'),
            leak: label('leaks away', SOMA.x, 252, 'np-neuron__label--center'),
            out: label('signal out', 440, 156, 'np-neuron__label--center'),
            next: label('next neuron', 572, 172, 'np-neuron__label--center'),
        };
        const fireText = label('Fire!', SOMA.x, 46, 'np-neuron__label--fire np-neuron__label--center');
        const dotsLayer = svg('g', {}, root);

        // ---------------- Step bar, caption and controls ----------------
        const steps = document.createElement('ol');
        steps.className = 'np-neuron__steps';
        const stepButtons = PHASES.map((ph, i) => {
            const li = document.createElement('li');
            const b = document.createElement('button');
            b.type = 'button';
            b.innerHTML = `<span>${i + 1}</span> ${ph.name}`;
            b.addEventListener('click', () => { goTo(i); });
            li.appendChild(b);
            steps.appendChild(li);
            return b;
        });

        const caption = document.createElement('figcaption');
        caption.className = 'np-neuron__caption';
        caption.setAttribute('aria-live', 'polite');

        const progress = document.createElement('div');
        progress.className = 'np-neuron__progress';
        const progressBar = document.createElement('div');
        progress.appendChild(progressBar);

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
        const backBtn = btn('◀ Back', 'btn-secondary', () => goTo(Math.max(0, phaseIndex - 1)));
        const playBtn = btn('Pause', 'btn-primary', () => setPlaying(!playing));
        const nextBtn = btn('Next ▶', 'btn-secondary', () => goTo(Math.min(PHASES.length - 1, phaseIndex + 1)));

        wrap.append(steps, root, progress, caption, controls);

        // ---------------- State ----------------
        const incoming = [];   // { el, path, len, t0 }
        const drops = [];      // { el, t0 }
        let pulse = null;      // { el, t0, len }
        let phaseIndex = 0;
        let phaseTime = 0;     // ms of real time spent in the current phase (paused time excluded)
        let sent = 0;          // scheduled signals already sent in this phase
        let lastAuto = 0;      // for untilFire
        let fired = false;
        let pendingKick = 0;
        let playing = true;
        let running = false;
        let prev = 0;

        function clearMoving() {
            incoming.forEach(s => s.el.remove()); incoming.length = 0;
            drops.forEach(d => d.el.remove()); drops.length = 0;
            if (pulse) { pulse.el.remove(); pulse = null; }
            pendingKick = 0;
        }

        /** @param {boolean} [natural] true when the sequence moves on by itself */
        function goTo(i, natural = false) {
            clearMoving();
            phaseIndex = i;
            phaseTime = 0;
            sent = 0;
            lastAuto = -Infinity;
            fired = false;
            const ph = PHASES[i];
            sim.refractoryLeft = 0;
            if (ph.start === 'rest') sim.v = p.v_rest;
            else if (ph.start === 'keep') { if (!natural) sim.v = p.v_rest + 12; }
            else if (ph.start === 'fire') { sim.v = p.v_th; startPulse(); }
            else if (ph.start === 'reset') sim.v = p.v_reset;

            caption.innerHTML = `<span class="np-neuron__phase">Step ${i + 1} of ${PHASES.length}: ${ph.name}</span>${ph.caption}`;
            stepButtons.forEach((b, j) => {
                b.classList.toggle('is-current', j === i);
                b.classList.toggle('is-done', j < i);
                b.setAttribute('aria-current', j === i ? 'step' : 'false');
            });
            backBtn.disabled = i === 0;
            nextBtn.disabled = i === PHASES.length - 1;
            // Highlight the labels that matter in this phase
            Object.values(labels).forEach(l => l.classList.remove('is-highlight'));
            ({ 0: [], 1: ['in'], 2: ['leak'], 3: ['in', 'tip'], 4: ['out', 'next'], 5: [] })[i].forEach(k => labels[k].classList.add('is-highlight'));
            if (i === PHASES.length - 1 && !playing) playBtn.textContent = 'Play';
        }

        function setPlaying(on) {
            playing = on;
            playBtn.textContent = on ? 'Pause' : (phaseIndex === PHASES.length - 1 && phaseTime >= PHASES[phaseIndex].duration ? 'Replay' : 'Play');
            if (on && phaseIndex === PHASES.length - 1 && phaseTime >= PHASES[phaseIndex].duration) goTo(0);
        }

        function spawnSignal(now) {
            const path = branchEls[incoming.length % branchEls.length];
            const el = svg('circle', { r: 6, class: 'np-neuron__signal' }, dotsLayer);
            incoming.push({ el, path, len: path.getTotalLength(), t0: now });
        }

        function startPulse() {
            const el = svg('circle', { r: 8, class: 'np-neuron__pulse' }, dotsLayer);
            pulse = { el, t0: performance.now(), len: axonEl.getTotalLength() };
        }

        function levelY(v) {
            const f = (v - LEVEL_BOTTOM_MV) / (LEVEL_TOP_MV - LEVEL_BOTTOM_MV);
            return Y_BOTTOM + f * (Y_TIP - Y_BOTTOM);
        }

        // ---------------- Animation loop ----------------
        function frame(now) {
            if (!running) return;
            const dtReal = Math.min(now - prev, 100);
            prev = now;
            const ph = PHASES[phaseIndex];

            if (playing) {
                phaseTime += dtReal;

                // Scheduled signals
                while (sent < ph.signals.length && phaseTime >= ph.signals[sent]) { spawnSignal(now); sent++; }
                // "Build up": keep signals coming quickly until the cell fires
                if (ph.untilFire && !fired && phaseTime - lastAuto >= ph.untilFire) { spawnSignal(now); lastAuto = phaseTime; }

                // Signals travelling in; on arrival they raise the level
                for (let i = incoming.length - 1; i >= 0; i--) {
                    const s = incoming[i];
                    s.age = (s.age || 0) + dtReal;
                    const k = s.age / TRAVEL_MS;
                    if (k >= 1) { pendingKick += KICK_MV; s.el.remove(); incoming.splice(i, 1); continue; }
                    const pt = s.path.getPointAtLength(k * s.len);
                    s.el.setAttribute('cx', pt.x);
                    s.el.setAttribute('cy', pt.y);
                }

                // Run the simulation in slow motion (frozen during "Fire" so it can be seen)
                if (ph.start !== 'fire') {
                    let simMs = dtReal / 1000 * SIM_MS_PER_SECOND;
                    while (simMs > 0) {
                        const v0 = sim.v;
                        if (sim.step(SIM_DT, 0, pendingKick)) {
                            // Crossed the tipping point: hold the level at the line and move on to "Fire"
                            sim.v = Math.max(v0, p.v_th);
                            fired = true;
                            pendingKick = 0;
                            break;
                        }
                        pendingKick = 0;
                        simMs -= SIM_DT;
                    }
                }

                // Leak drops: more when the level is higher
                const fullness = Math.max(0, (sim.v - p.v_rest) / (p.v_th - p.v_rest));
                if (ph.start !== 'fire' && Math.random() < fullness * 5 * dtReal / 1000) {
                    const x = SOMA.x + (Math.random() - 0.5) * 30;
                    drops.push({ el: svg('circle', { r: 3, cx: x, class: 'np-neuron__drop' }, dotsLayer), age: 0 });
                }
                for (let i = drops.length - 1; i >= 0; i--) {
                    const d = drops[i];
                    d.age += dtReal;
                    const k = d.age / 900;
                    if (k >= 1) { d.el.remove(); drops.splice(i, 1); continue; }
                    d.el.setAttribute('cy', Y_BOTTOM + 2 + k * 26);
                    d.el.setAttribute('opacity', 1 - k);
                }

                // The fired pulse
                if (pulse) {
                    pulse.age = (pulse.age || 0) + dtReal;
                    const k = Math.min(pulse.age / PULSE_MS, 1);
                    const pt = axonEl.getPointAtLength(k * pulse.len);
                    pulse.el.setAttribute('cx', pt.x);
                    pulse.el.setAttribute('cy', pt.y);
                    if (k >= 1) { pulse.el.remove(); pulse = null; }
                }

                // Advance to the next phase
                const done = ph.untilFire ? fired : phaseTime >= ph.duration;
                if (done) {
                    if (phaseIndex < PHASES.length - 1) goTo(phaseIndex + 1, true);
                    else { phaseTime = ph.duration; playing = false; playBtn.textContent = 'Replay'; }
                }
            }

            // Draw the level
            const y = Math.max(Y_TIP - 4, levelY(sim.v));
            level.setAttribute('y', y);
            level.setAttribute('height', Y_BOTTOM - y + 4);
            surface.setAttribute('y1', y);
            surface.setAttribute('y2', y);

            const firing = PHASES[phaseIndex].start === 'fire';
            const fireAge = firing ? phaseTime : Infinity;
            soma.classList.toggle('is-firing', fireAge < 900);
            fireText.style.opacity = fireAge < 2500 ? String(1 - fireAge / 2500) : '0';
            nextCell.classList.toggle('is-receiving', firing && phaseTime > PULSE_MS * 0.9);

            const cur = PHASES[phaseIndex];
            const frac = cur.untilFire ? Math.min(1, (sim.v - p.v_rest) / (p.v_th - p.v_rest)) : Math.min(1, phaseTime / cur.duration);
            progressBar.style.width = `${(frac * 100).toFixed(1)}%`;

            requestAnimationFrame(frame);
        }

        goTo(0);

        return {
            el: wrap,
            start() {
                if (running) return;
                running = true;
                prev = performance.now();
                requestAnimationFrame(frame);
            },
            stop() { running = false; },
            pause() { setPlaying(false); },
        };
    }

    NP.NeuronView = NeuronView;
})(window.NP);
