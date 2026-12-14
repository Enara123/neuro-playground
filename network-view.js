/**
 * NetworkView: a small, clickable network of neurons for the intro.
 *
 * Each neuron holds a "charge" that slowly leaks away. Clicking a neuron
 * makes it fire: pulses travel along its connections and add charge to its
 * neighbours. A neighbour that gets *enough* charge fires too, so a wave
 * spreads, but only partly. That's a teaser for stop 1's tipping point.
 * A few neurons also fire on their own now and then, so the picture is alive.
 *
 * Usage:
 *   const net = NP.NetworkView();
 *   container.prepend(net.el);
 *   net.start();
 */
(function (NP) {
    'use strict';

    const SVG_NS = 'http://www.w3.org/2000/svg';

    // Hand-placed so it looks organic (viewBox 0 0 400 260)
    const NODES = [
        [50, 60], [140, 40], [240, 55], [340, 40],
        [95, 140], [190, 125], [290, 135], [370, 150],
        [45, 215], [150, 210], [250, 220], [340, 230],
    ];
    const EDGES = [
        [0, 1], [1, 2], [2, 3], [0, 4], [1, 5], [2, 5], [2, 6], [3, 7],
        [4, 5], [5, 6], [6, 7], [4, 8], [4, 9], [5, 9], [5, 10], [6, 10],
        [6, 11], [7, 11], [8, 9], [9, 10], [10, 11],
    ];

    const PULSE_MS = 550;        // time for a pulse to cross a connection
    const LEAK_PER_SEC = 0.6;    // fraction of charge lost per second
    const REST_MS = 1400;        // after firing, a neuron needs a rest before it can fire again
    const SPONTANEOUS_MS = 2600; // on average, one neuron fires by itself this often

    function svg(tag, attrs = {}, parent) {
        const node = document.createElementNS(SVG_NS, tag);
        for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
        if (parent) parent.appendChild(node);
        return node;
    }

    function NetworkView() {
        const root = svg('svg', {
            viewBox: '0 0 400 260',
            class: 'np-network',
            role: 'img',
            'aria-label': 'A network of twelve connected neurons. Clicking one makes it fire and send signals to its neighbours.',
        });

        // Each connection gets a strength, so some neighbours tip over and others don't
        const edges = EDGES.map(([a, b]) => ({
            a, b,
            weight: 0.45 + Math.random() * 0.4,
            el: svg('line', { x1: NODES[a][0], y1: NODES[a][1], x2: NODES[b][0], y2: NODES[b][1], class: 'np-network__edge' }, root),
        }));

        const pulseLayer = svg('g', {}, root);

        const nodes = NODES.map(([x, y], i) => {
            const g = svg('g', { class: 'np-network__node', tabindex: 0, role: 'button', 'aria-label': `Neuron ${i + 1}: click to fire` }, root);
            svg('circle', { cx: x, cy: y, r: 22, class: 'np-network__hit' }, g); // bigger, invisible click target
            const body = svg('circle', { cx: x, cy: y, r: 13, class: 'np-network__body' }, g);
            const charge = svg('circle', { cx: x, cy: y, r: 0, class: 'np-network__charge' }, g);
            const node = { x, y, g, body, charge, level: 0, lastFire: -Infinity };
            const trigger = e => { e.preventDefault(); fire(node, performance.now()); };
            g.addEventListener('click', trigger);
            g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') trigger(e); });
            return node;
        });

        const pulses = []; // { el, from, to, weight, t0 }

        function fire(node, now) {
            if (now - node.lastFire < REST_MS) return; // still resting
            node.lastFire = now;
            node.level = 0;
            node.g.classList.add('is-firing');
            setTimeout(() => node.g.classList.remove('is-firing'), 350);
            const i = nodes.indexOf(node);
            edges.forEach(e => {
                const j = e.a === i ? e.b : e.b === i ? e.a : -1;
                if (j < 0) return;
                pulses.push({ el: svg('circle', { r: 4, class: 'np-network__pulse' }, pulseLayer), from: node, to: nodes[j], weight: e.weight, t0: now });
            });
        }

        let running = false;
        let prev = 0;

        function frame(now) {
            if (!running) return;
            const dt = Math.min(now - prev, 100);
            prev = now;

            if (Math.random() < dt / SPONTANEOUS_MS) {
                fire(nodes[Math.floor(Math.random() * nodes.length)], now);
            }

            for (let k = pulses.length - 1; k >= 0; k--) {
                const p = pulses[k];
                const t = (now - p.t0) / PULSE_MS;
                if (t >= 1) {
                    p.el.remove();
                    pulses.splice(k, 1);
                    const target = p.to;
                    if (now - target.lastFire > REST_MS) {
                        target.level += p.weight;
                        if (target.level >= 1) fire(target, now);
                    }
                    continue;
                }
                p.el.setAttribute('cx', p.from.x + (p.to.x - p.from.x) * t);
                p.el.setAttribute('cy', p.from.y + (p.to.y - p.from.y) * t);
            }

            const keep = Math.pow(1 - LEAK_PER_SEC, dt / 1000);
            nodes.forEach(n => {
                n.level *= keep;
                n.charge.setAttribute('r', (Math.min(n.level, 1) * 11).toFixed(1));
            });

            requestAnimationFrame(frame);
        }

        return {
            el: root,
            start() {
                if (running) return;
                running = true;
                prev = performance.now();
                requestAnimationFrame(frame);
            },
            stop() { running = false; },
        };
    }

    NP.NetworkView = NetworkView;
})(window.NP);
