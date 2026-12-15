/**
 * HopSequence: Stop 3's "Watch a memory come back". A Hopfield network in five slow steps:
 *
 *   1. A team          64 neurons in a grid; lit = firing
 *   2. Store           a heart lights up; matching pairs (both lit / both dark) get linked (green),
 *                      mixed pairs get "stay apart" links (red)
 *   3. Smudge          later, a smudged heart comes in (some squares wrong)
 *   4. Vote            one by one, each neuron checks its links and goes with the vote
 *   5. Remembered      nobody wants to change any more: the heart is back
 *
 * Same step bar / caption / controls styles as Stops 1 and 2 (np-neuron__*).
 *
 * Usage:
 *   const seq = NP.HopSequence({ net: new HopfieldNetwork(8) });
 *   container.appendChild(seq.el);
 *   seq.start();
 */
(function (NP) {
    'use strict';

    const SMUDGED = [2, 9, 13, 19, 22, 27, 33, 36, 40, 45, 51, 58]; // squares flipped in step 3
    const FOCUS_ON = 18;          // a lit neuron whose links are shown in step 2
    const CHECK_MS = 110;         // step 4: time spent on a neuron that keeps its state…
    const FLIP_MS = 900;          // …and on one that flips

    const PHASES = [
        {
            name: 'A team',
            caption: 'Here are 64 neurons in a grid. A <strong>lit</strong> square is a neuron that is firing.',
            duration: 4000,
        },
        {
            name: 'Store',
            caption: 'To store a memory, pairs that match (both lit, or both dark) get a <strong>stick together</strong> link <span class="np-hop__yes">(green)</span>. Mixed pairs get a <strong>stay apart</strong> link <span class="np-hop__no">(red)</span>.',
            duration: 7000,
        },
        {
            name: 'Smudge',
            caption: 'Later, only a <strong>smudged</strong> version comes in. Some squares are wrong ✗.',
            duration: 5000,
        },
        {
            name: 'Vote',
            caption: 'One by one, each neuron checks its links and <strong>goes with the vote</strong>. The wrong ones flip.',
            duration: null, // set from the number of checks
        },
        {
            name: 'Remembered',
            caption: 'Nobody wants to change any more. The whole heart is back from a smudged clue: <strong>that\'s remembering</strong>.',
            duration: 5000,
        },
    ];

    function HopSequence({ net }) {
        const heart = NP.HOP_PICTURES.heart.cells;
        net.train([heart]);
        const smudged = heart.map((x, i) => (SMUDGED.includes(i) ? -x : x));
        // Step 4's order: every neuron once, in a fixed shuffled order
        const order = Array.from({ length: 64 }, (_, i) => i).sort((a, b) => ((a * 37 + 11) % 64) - ((b * 37 + 11) % 64));
        const checks = order.map(i => ({ i, flips: SMUDGED.includes(i) }));
        let tt = 300;
        checks.forEach(c => { c.at = tt; tt += c.flips ? FLIP_MS : CHECK_MS; });
        PHASES[3].duration = tt + 600;

        // ---------------- DOM ----------------
        const wrap = document.createElement('figure');
        wrap.className = 'np-neuron np-hop-seq';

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

        const grid = NP.HopGrid();
        const stage = document.createElement('div');
        stage.className = 'np-hop__stage';
        stage.appendChild(grid.el);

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
        let phase = 0, phaseTime = 0, playing = true, finished = false, running = false, prev = 0;
        let lastDrawn = -1; // what has been drawn in this phase (step index / flag)

        function goTo(i) {
            phase = i;
            phaseTime = 0;
            finished = false;
            lastDrawn = -1;
            caption.innerHTML = `<span class="np-neuron__phase">Step ${i + 1} of ${PHASES.length}: ${PHASES[i].name}</span>${PHASES[i].caption}`;
            stepButtons.forEach((b, j) => {
                b.classList.toggle('is-current', j === i);
                b.classList.toggle('is-done', j < i);
                b.setAttribute('aria-current', j === i ? 'step' : 'false');
            });
            backBtn.disabled = i === 0;
            nextBtn.disabled = i === PHASES.length - 1;
            enterPhase(i);
            if (!playing) setPlaying(true);
            updateButtons();
        }

        function enterPhase(i) {
            grid.clearFocus();
            grid.el.classList.remove('is-done');
            if (i === 0) grid.set(new Array(64).fill(-1));
            if (i === 1) grid.set(new Array(64).fill(-1));
            if (i === 2) grid.set(heart);
            if (i === 3) { net.setState(smudged); grid.set(smudged, { wrong: new Set(SMUDGED) }); }
            if (i === 4) { grid.set(heart); grid.el.classList.add('is-done'); }
        }

        /** Advance what's on screen to match phaseTime. */
        function tick() {
            const t = phaseTime;
            if (phase === 1) {
                // light the heart up row by row, then show one neuron's links
                const rows = Math.min(8, Math.floor(t / 300));
                if (rows !== lastDrawn && t < 3000) {
                    lastDrawn = rows;
                    grid.set(heart.map((x, i) => (Math.floor(i / 8) < rows ? x : -1)));
                }
                if (t >= 3000 && lastDrawn !== 'links') {
                    lastDrawn = 'links';
                    grid.set(heart);
                    grid.focus(FOCUS_ON, net.weights);
                }
            } else if (phase === 2) {
                // flip the smudged squares one at a time
                const n = Math.min(SMUDGED.length, Math.floor(t / 250));
                if (n !== lastDrawn) {
                    lastDrawn = n;
                    const shown = new Set(SMUDGED.slice(0, n));
                    grid.set(heart.map((x, i) => (shown.has(i) ? -x : x)), { wrong: shown });
                }
            } else if (phase === 3) {
                let k = -1;
                for (let j = 0; j < checks.length; j++) if (checks[j].at <= t) k = j;
                if (k !== lastDrawn) {
                    for (let j = (typeof lastDrawn === 'number' ? lastDrawn : -1) + 1; j <= k; j++) {
                        const c = checks[j];
                        const vote = net.updateNeuron(c.i);
                        grid.set(net.getState(), { wrong: new Set(SMUDGED.filter(s => net.state[s] !== heart[s])) });
                        if (vote.changed) grid.flash(c.i);
                        if (j === k) grid.focus(c.i, net.weights, vote);
                    }
                    lastDrawn = k;
                }
                if (k === checks.length - 1 && t > checks[k].at + 500) grid.clearFocus();
            }
        }

        function setPlaying(on) {
            playing = on;
            if (on && finished) { goTo(0); return; }
            updateButtons();
        }
        function updateButtons() { playBtn.textContent = finished ? 'Replay' : playing ? 'Pause' : 'Play'; }

        function frame(ts) {
            if (!running) return;
            const dt = Math.min(ts - prev, 100);
            prev = ts;
            if (playing && !finished) {
                phaseTime += dt;
                tick();
                if (phaseTime >= PHASES[phase].duration + 800) {
                    if (phase < PHASES.length - 1) goTo(phase + 1);
                    else { finished = true; updateButtons(); }
                }
            }
            progressBar.style.width = `${Math.min(100, phaseTime / PHASES[phase].duration * 100)}%`;
            requestAnimationFrame(frame);
        }

        function start() {
            if (!running) { running = true; prev = performance.now(); requestAnimationFrame(frame); }
            if (!playing && !finished) setPlaying(true);
        }
        function pause() { if (playing) setPlaying(false); }

        goTo(0);
        return { el: wrap, start, pause };
    }

    NP.HopSequence = HopSequence;
})(window.NP);
