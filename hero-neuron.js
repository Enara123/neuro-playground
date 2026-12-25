/**
 * HeroNeuron: the intro picture. One neuron, drawn big, wired into a small network.
 *
 * A short "signal" plays through it, in the same order as the four captions under it:
 *   1. It listens          dots travel in along the branches
 *   2. It decides          the cell body lights up
 *   3. It passes it on     a pulse runs down the fibre and out to the network
 *   4. Together, they think the pulse ripples from neuron to neuron
 * Clicking any network neuron starts a ripple from that one.
 *
 * The signal plays by itself whenever the picture is on screen and repeats every few
 * seconds (also after a visitor's own ripple). After the first full run the
 * "See the tour" button glows, so the next step is obvious.
 *
 * On wide screens each caption sits beside the part it describes, joined by a line.
 * On phones the captions drop under the picture, so the parts get numbers instead (CSS).
 *
 * Usage:
 *   NP.HeroNeuron({ figure, captions: [li, li, li, li], tourButton });
 */
(function (NP) {
    'use strict';

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const ON = '#00f0ff';
    const BODY = '#17708a';

    // ---- The picture (viewBox 0 0 680 660): an upright neuron above a small network ----
    const BRANCHES_THICK = [
        'M30 70 C90 90 130 140 195 195',
        'M130 20 C135 80 180 110 215 180',
        'M270 14 C285 70 255 110 245 180',
        'M420 60 C360 85 310 130 268 198',
    ];
    const BRANCHES_THIN = [
        'M95 107 C70 125 50 135 22 138',
        'M152 82 C128 72 100 56 88 34',
        'M270 76 C300 62 318 44 326 20',
        'M353 100 C382 112 400 118 424 120',
    ];
    const FIBRE = 'M240 290 C240 345 270 375 300 420';
    const SHEATH = 'M241 304 C244 347 268 372 290 405';
    const CELL_BODY = 'M180 176 C200 194 200 178 206 162 L220 160 C226 178 234 178 240 160 L253 161 C254 182 262 188 282 180 L290 190 C276 206 284 222 278 238 C270 260 250 262 245 296 L235 296 C230 262 206 264 192 246 C180 230 188 212 172 187 Z';
    const NUCLEUS = [234, 217];
    // Paths the signal dots follow: [x0, y0, c1x, c1y, c2x, c2y, x1, y1]
    const IN_PATHS = [
        [30, 70, 90, 90, 130, 140, 195, 195],
        [130, 20, 135, 80, 180, 110, 215, 180],
        [270, 14, 285, 70, 255, 110, 245, 180],
        [420, 60, 360, 85, 310, 130, 268, 198],
    ];
    const FIBRE_PATH = [240, 290, 240, 345, 270, 375, 300, 420];
    const TERMINALS = [
        [300, 420, 285, 455, 200, 440, 150, 486],
        [300, 420, 302, 445, 304, 460, 305, 496],
        [300, 420, 330, 455, 400, 440, 455, 478],
    ];
    // Where each label's line (desktop) or number (phone) points: listens, decides, passes it on
    const MARKS = [[385, 77], [296, 212], [282, 325]];
    const LABEL_X = 436;

    // ---- The network ----
    const NODES = [[60, 556], [150, 486], [305, 496], [455, 478], [590, 491], [230, 564], [385, 566], [520, 561], [140, 628], [310, 634], [455, 632], [625, 591]];
    const EDGES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [1, 5], [2, 5], [2, 6], [3, 6], [3, 7], [4, 7], [4, 11], [5, 6], [6, 7], [7, 11], [0, 8], [5, 8], [5, 9], [6, 9], [6, 10], [7, 10], [8, 9], [9, 10], [10, 11]];
    const ENTRY = [1, 2, 3]; // the network neurons the big neuron's fibre connects to
    const NODE_R = 15;
    const HIT_R = 44;        // big, invisible tap target (still at least 44 px across on a phone)
    const DOT_R = 6;

    // ---- Timing (ms) ----
    const T_IN = 1000;       // dots travel in
    const T_BODY_END = 1900; // body stays lit until here
    const T_FIBRE = [1500, 2400];
    const T_TERMINAL = [2400, 2750];
    const HOP = 520;         // time for the ripple to cross one connection
    const LIT = 900;         // how long a network neuron stays lit
    const FIRST_DELAY = 900;
    const REPEAT_GAP = 3500; // pause between automatic replays

    function svg(tag, attrs = {}, parent) {
        const el = document.createElementNS(SVG_NS, tag);
        for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
        if (parent) parent.appendChild(el);
        return el;
    }

    const clamp01 = v => Math.max(0, Math.min(1, v));
    const part = (t, from, to) => clamp01((t - from) / (to - from));
    function bez(p, t) {
        const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
        return [a * p[0] + b * p[2] + c * p[4] + d * p[6], a * p[1] + b * p[3] + c * p[5] + d * p[7]];
    }

    /** Steps from the starting neurons to every other neuron. */
    function distances(from) {
        const d = NODES.map(() => -1);
        const queue = [...from];
        from.forEach(f => { d[f] = 0; });
        while (queue.length) {
            const a = queue.shift();
            EDGES.forEach(([x, y]) => {
                const b = x === a ? y : y === a ? x : -1;
                if (b >= 0 && d[b] < 0) { d[b] = d[a] + 1; queue.push(b); }
            });
        }
        return d;
    }

    function HeroNeuron({ figure, captions = [], tourButton }) {
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        let els = null;           // the SVG pieces of the current layout
        let seqT0 = 0;            // when the current signal started (0 = none)
        let ripple = null;        // { t0, d } a ripple through the network
        let raf = 0;
        let autoplay = true;      // stops once the visitor heads to the tour
        let visible = false;
        let autoTimer = 0;
        let playedOnce = false;

        // ------------------------------------------------------------
        // Drawing
        // ------------------------------------------------------------
        function build() {
            const root = svg('svg', {
                viewBox: '0 0 680 660',
                class: 'np-hn__svg',
                role: 'group',
                'aria-label': 'A neuron. Branches at the top lead into a round cell body. A fibre runs down and connects to a network of twelve more neurons. Each network neuron is a button that sets off a signal.',
            });

            svg('path', { d: EDGES.map(([a, b]) => `M${NODES[a][0]} ${NODES[a][1]} L${NODES[b][0]} ${NODES[b][1]}`).join(' '), class: 'np-hn__edge' }, root);

            // Label lines (desktop) and numbers (phone)
            MARKS.forEach(([x, y], k) => {
                svg('path', { d: `M${x} ${y} H${LABEL_X}`, class: 'np-hn__lead' }, root);
                svg('circle', { cx: x, cy: y, r: 4, class: 'np-hn__lead-dot' }, root);
            });

            // Clicking anywhere on the big neuron sends it signals again
            const neuronHit = svg('rect', { x: 0, y: 0, width: 440, height: 430, class: 'np-hn__neuron-hit' }, root);
            neuronHit.addEventListener('click', () => play());

            BRANCHES_THICK.forEach(d => svg('path', { d, class: 'np-hn__branch', 'stroke-width': 9 }, root));
            BRANCHES_THIN.forEach(d => svg('path', { d, class: 'np-hn__branch', 'stroke-width': 5 }, root));
            svg('path', { d: FIBRE, class: 'np-hn__branch', 'stroke-width': 9 }, root);
            TERMINALS.forEach(p => svg('path', { d: `M${p[0]} ${p[1]} C${p[2]} ${p[3]} ${p[4]} ${p[5]} ${p[6]} ${p[7]}`, class: 'np-hn__branch', 'stroke-width': 5 }, root));
            svg('path', { d: SHEATH, class: 'np-hn__sheath' }, root);
            const body = svg('path', { d: CELL_BODY, fill: BODY, class: 'np-hn__body' }, root);
            svg('circle', { cx: NUCLEUS[0], cy: NUCLEUS[1], r: 20, fill: '#0c1122', class: 'np-hn__deco' }, root);
            const nucleus = svg('circle', { cx: NUCLEUS[0], cy: NUCLEUS[1], r: 7, fill: BODY, class: 'np-hn__deco' }, root);

            // Numbers for phones, where the labels sit under the picture
            MARKS.forEach(([x, y], k) => {
                const g = svg('g', { class: 'np-hn__mark', 'aria-hidden': 'true' }, root);
                svg('circle', { cx: x + 26, cy: y, r: 22 }, g);
                svg('text', { x: x + 26, y: y + 9, 'text-anchor': 'middle' }, g).textContent = k + 1;
            });

            const inDots = IN_PATHS.map(() => svg('circle', { r: 7, class: 'np-hn__dot', opacity: 0 }, root));
            const fibreDot = svg('circle', { r: 9, class: 'np-hn__dot', opacity: 0 }, root);
            const termDots = TERMINALS.map(() => svg('circle', { r: DOT_R, class: 'np-hn__dot', opacity: 0 }, root));
            const rippleDots = EDGES.map(() => svg('circle', { r: DOT_R * 0.8, class: 'np-hn__dot', opacity: 0 }, root));

            // Network neurons: each one is a button
            const nodeEls = NODES.map(([x, y], i) => {
                const ng = svg('g', { class: 'np-hn__node', tabindex: 0, role: 'button', 'aria-label': `Fire neuron ${i + 1} of 12` }, root);
                svg('circle', { cx: x, cy: y, r: HIT_R, class: 'np-hn__hit' }, ng);
                svg('circle', { cx: x, cy: y, r: NODE_R, class: 'np-hn__cell' }, ng);
                const go = e => { e.preventDefault(); fireFrom([i]); };
                ng.addEventListener('click', go);
                ng.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') go(e); });
                return ng;
            });

            figure.prepend(root);
            els = { nodes: NODES, entry: ENTRY, terminals: TERMINALS, body, nucleus, inDots, fibreDot, termDots, rippleDots, nodeEls };
            render(performance.now());
        }

        // ------------------------------------------------------------
        // Animation
        // ------------------------------------------------------------
        function render(now) {
            if (!els) return;
            const t = seqT0 ? now - seqT0 : -1;

            // 1. dots travel in
            const inT = part(t, 0, T_IN);
            els.inDots.forEach((dot, k) => {
                const [x, y] = bez(IN_PATHS[k], inT);
                dot.setAttribute('cx', x); dot.setAttribute('cy', y);
                dot.setAttribute('opacity', t >= 0 && t < T_IN ? 1 : 0);
            });
            // 2. the body lights up
            const bodyOn = t >= T_IN && t < T_BODY_END;
            els.body.setAttribute('fill', bodyOn ? ON : BODY);
            els.nucleus.setAttribute('fill', bodyOn ? ON : BODY);
            els.body.classList.toggle('is-on', bodyOn);
            // 3. a pulse runs down the fibre, then out along its endings
            const [fx, fy] = bez(FIBRE_PATH, part(t, ...T_FIBRE));
            els.fibreDot.setAttribute('cx', fx); els.fibreDot.setAttribute('cy', fy);
            els.fibreDot.setAttribute('opacity', t >= T_FIBRE[0] && t < T_FIBRE[1] ? 1 : 0);
            const termT = part(t, ...T_TERMINAL);
            els.termDots.forEach((dot, k) => {
                const [x, y] = bez(els.terminals[k], termT);
                dot.setAttribute('cx', x); dot.setAttribute('cy', y);
                dot.setAttribute('opacity', t >= T_TERMINAL[0] && t < T_TERMINAL[1] ? 1 : 0);
            });
            // 4. the ripple through the network
            const rt = ripple ? now - ripple.t0 : -1;
            const d = ripple ? ripple.d : null;
            EDGES.forEach(([x, y], k) => {
                const dot = els.rippleDots[k];
                let show = false;
                if (rt >= 0 && d[x] !== d[y]) {
                    const [a, b] = d[x] < d[y] ? [x, y] : [y, x];
                    const f = (rt - d[a] * HOP) / HOP;
                    if (f > 0 && f < 1) {
                        show = true;
                        dot.setAttribute('cx', els.nodes[a][0] + (els.nodes[b][0] - els.nodes[a][0]) * f);
                        dot.setAttribute('cy', els.nodes[a][1] + (els.nodes[b][1] - els.nodes[a][1]) * f);
                    }
                }
                dot.setAttribute('opacity', show ? 1 : 0);
            });
            els.nodeEls.forEach((ng, i) => {
                const lit = rt >= 0 && d[i] >= 0 && rt >= d[i] * HOP && rt < d[i] * HOP + LIT;
                ng.classList.toggle('is-lit', lit);
            });

            // Captions follow along
            const capOn = [
                t >= 0 && t < T_IN,
                t >= T_IN && t < T_FIBRE[0],
                t >= T_FIBRE[0] && t < T_TERMINAL[1],
                rt >= 0,
            ];
            captions.forEach((c, k) => c.classList.toggle('is-on', capOn[k]));
        }

        function rippleLength(d) { return Math.max(...d) * HOP + LIT; }

        function tick(now) {
            // The pulse reaches the network: start the ripple from the entry neurons
            if (seqT0 && !ripple && now - seqT0 >= T_TERMINAL[1]) {
                ripple = { t0: now, d: distances(els.entry), fromSignal: true };
            }
            if (seqT0 && now - seqT0 > T_TERMINAL[1]) seqT0 = 0;
            if (ripple && now - ripple.t0 > rippleLength(ripple.d)) {
                const wasSignal = ripple.fromSignal;
                ripple = null;
                if (wasSignal) finished();
                else scheduleAuto(REPEAT_GAP); // after a visitor's own ripple, the signal comes back
            }
            render(now);
            raf = (seqT0 || ripple) ? requestAnimationFrame(tick) : 0;
        }

        function run() {
            if (!raf) raf = requestAnimationFrame(tick);
        }

        /** Play the whole signal: in, decide, out, ripple. */
        function play() {
            clearTimeout(autoTimer);
            if (reducedMotion) { showStill(); return; }
            seqT0 = performance.now();
            ripple = null;
            run();
        }

        function fireFrom(start) {
            clearTimeout(autoTimer);
            if (reducedMotion) { showStill(start); return; }
            ripple = { t0: performance.now(), d: distances(start), fromSignal: false };
            run();
        }

        /** Without motion: light everything that would light up, briefly, without moving. */
        function showStill(start) {
            const d = distances(start || els.entry);
            els.nodeEls.forEach((ng, i) => ng.classList.toggle('is-lit', d[i] >= 0 && d[i] <= (start ? 1 : 99)));
            if (!start) {
                els.body.setAttribute('fill', ON); els.nucleus.setAttribute('fill', ON);
                captions.forEach(c => c.classList.add('is-on'));
            }
            clearTimeout(autoTimer);
            autoTimer = setTimeout(() => {
                els.nodeEls.forEach(ng => ng.classList.remove('is-lit'));
                els.body.setAttribute('fill', BODY); els.nucleus.setAttribute('fill', BODY);
                captions.forEach(c => c.classList.remove('is-on'));
                if (!start) finished();
            }, 1800);
        }

        /** One full signal is done: point at the tour, and play it again in a few seconds. */
        function finished() {
            if (!playedOnce && tourButton) tourButton.classList.add('is-nudged');
            playedOnce = true;
            scheduleAuto(REPEAT_GAP);
        }

        function scheduleAuto(delay) {
            clearTimeout(autoTimer);
            if (!autoplay || reducedMotion || !visible) return;
            autoTimer = setTimeout(() => { if (autoplay && visible && !seqT0 && !ripple) play(); }, delay);
        }

        /** The visitor is leaving for the tour: stop the automatic replays. */
        function takeControl() {
            autoplay = false;
            clearTimeout(autoTimer);
        }

        // ------------------------------------------------------------
        // Wiring
        // ------------------------------------------------------------
        build();

        if (tourButton) tourButton.addEventListener('click', takeControl);

        if (reducedMotion) {
            // No automatic motion: the tour button is highlighted from the start
            if (tourButton) tourButton.classList.add('is-nudged');
        } else if ('IntersectionObserver' in window) {
            new IntersectionObserver(([e]) => {
                visible = e.isIntersecting;
                if (visible && !seqT0 && !ripple) scheduleAuto(playedOnce ? 600 : FIRST_DELAY);
                if (!visible) clearTimeout(autoTimer);
            }, { threshold: 0.5 }).observe(figure);
        } else {
            visible = true;
            scheduleAuto(FIRST_DELAY);
        }

        return { play, fireFrom };
    }

    NP.HeroNeuron = HeroNeuron;
})(window.NP);
