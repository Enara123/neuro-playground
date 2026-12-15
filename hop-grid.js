/**
 * Stop 3 building blocks, shared by the sequence (hop-sequence.js) and "Now you try" (hop-try-view.js).
 *
 *   NP.HOP_PICTURES  The 8x8 pictures the network can learn. Heart, smiley and note overlap very little,
 *                    so up to three are recalled reliably; house, tree and arrow are only used to
 *                    overload it (checked with a script: with all six stored, most recalls fail).
 *   NP.HopGrid       An 8x8 grid of neurons (lit = firing) with an overlay that can show one
 *                    neuron's links: green = "fire together", red = "stay apart".
 *   NP.hopMatch      Which stored picture a state matches (or null).
 */
(function (NP) {
    'use strict';

    const SIZE = 8;
    const SVG_NS = 'http://www.w3.org/2000/svg';

    const RAW = {
        heart: { label: 'Heart', icon: '❤️', art: `
........
.##..##.
########
########
.######.
..####..
...##...
........` },
        smile: { label: 'Smiley', icon: '😊', art: `
..####..
.#....#.
#.#..#.#
#......#
#.#..#.#
#..##..#
.#....#.
..####..` },
        note: { label: 'Note', icon: '🎵', art: `
....###.
....#.##
....#...
....#...
.####...
#####...
#####...
.###....` },
        house: { label: 'House', icon: '🏠', art: `
...#....
..###...
.#####..
#######.
.#...#..
.#.#.#..
.#.#.#..
.#####..` },
        tree: { label: 'Tree', icon: '🌲', art: `
...##...
..####..
.######.
..####..
.######.
########
...##...
...##...` },
        arrow: { label: 'Arrow', icon: '➡️', art: `
...#....
..##....
.#######
########
.#######
..##....
...#....
........` },
    };

    const PICTURES = {};
    for (const [key, p] of Object.entries(RAW)) {
        PICTURES[key] = { key, label: p.label, icon: p.icon, cells: p.art.trim().replace(/\n/g, '').split('').map(c => (c === '#' ? 1 : -1)) };
    }

    function hopMatch(state, keys) {
        return keys.find(k => PICTURES[k].cells.every((x, i) => x === state[i])) || null;
    }

    /**
     * @param {object} [opts]
     * @param {boolean} [opts.paint]  let the visitor click / drag to flip squares
     * @param {function} [opts.onPaint] called with the index after each flip
     */
    function HopGrid(opts = {}) {
        const wrap = document.createElement('div');
        wrap.className = 'np-hop' + (opts.paint ? ' np-hop--paint' : '');
        const grid = document.createElement('div');
        grid.className = 'np-hop__grid';
        grid.setAttribute('role', opts.paint ? 'group' : 'img');
        grid.setAttribute('aria-label', opts.paint
            ? '8 by 8 grid of neurons. Click a square to flip it on or off.'
            : '8 by 8 grid of neurons. Lit squares are firing.');
        const cells = [];
        for (let i = 0; i < SIZE * SIZE; i++) {
            const c = document.createElement(opts.paint ? 'button' : 'div');
            c.className = 'np-hop__cell';
            if (opts.paint) {
                c.type = 'button';
                c.setAttribute('aria-label', `Neuron ${Math.floor(i / SIZE) + 1}, ${i % SIZE + 1}`);
            }
            grid.appendChild(c);
            cells.push(c);
        }
        const svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('class', 'np-hop__links');
        svg.setAttribute('viewBox', `0 0 ${SIZE} ${SIZE}`);
        svg.setAttribute('preserveAspectRatio', 'none');
        svg.setAttribute('aria-hidden', 'true');
        const tally = document.createElement('div');
        tally.className = 'np-hop__tally';
        tally.hidden = true;
        wrap.append(grid, svg, tally);

        let state = new Array(SIZE * SIZE).fill(-1);

        function set(s, { wrong } = {}) {
            state = s.slice();
            cells.forEach((c, i) => {
                c.classList.toggle('is-on', state[i] > 0);
                c.classList.toggle('is-wrong', !!(wrong && wrong.has(i)));
                if (opts.paint) c.setAttribute('aria-pressed', String(state[i] > 0));
            });
        }

        function markWrong(set) { cells.forEach((c, i) => c.classList.toggle('is-wrong', set.has(i))); }

        /**
         * Show neuron i's links and its vote.
         * @param {number} i
         * @param {Float32Array[]} weights
         * @param {{yes:number,no:number}} [vote]
         */
        function focus(i, weights, vote) {
            clearFocus();
            cells[i].classList.add('is-focus');
            wrap.classList.add('has-focus');
            const cx = i % SIZE + 0.5, cy = Math.floor(i / SIZE) + 0.5;
            const max = Math.max(1e-9, ...Array.from(weights[i]).map(Math.abs));
            for (let j = 0; j < SIZE * SIZE; j++) {
                const w = weights[i][j];
                if (j === i || Math.abs(w) < 1e-9) continue;
                const line = document.createElementNS(SVG_NS, 'line');
                line.setAttribute('x1', cx); line.setAttribute('y1', cy);
                line.setAttribute('x2', j % SIZE + 0.5); line.setAttribute('y2', Math.floor(j / SIZE) + 0.5);
                line.setAttribute('class', w > 0 ? 'is-together' : 'is-apart');
                line.setAttribute('stroke-opacity', (0.25 + 0.5 * Math.abs(w) / max).toFixed(2));
                svg.appendChild(line);
            }
            if (vote) {
                tally.innerHTML = `<span class="np-hop__yes">${vote.yes} say “fire”</span> · <span class="np-hop__no">${vote.no} say “stay off”</span>`;
                tally.hidden = false;
            }
        }

        function clearFocus() {
            cells.forEach(c => c.classList.remove('is-focus'));
            wrap.classList.remove('has-focus');
            while (svg.firstChild) svg.firstChild.remove();
            tally.hidden = true;
        }

        function flash(i) {
            cells[i].classList.remove('is-flip');
            void cells[i].offsetWidth;
            cells[i].classList.add('is-flip');
        }

        if (opts.paint) {
            let painting = false, paintTo = 1;
            const paintAt = i => {
                if (state[i] === paintTo) return;
                state[i] = paintTo;
                cells[i].classList.toggle('is-on', state[i] > 0);
                cells[i].setAttribute('aria-pressed', String(state[i] > 0));
                if (opts.onPaint) opts.onPaint(i);
            };
            cells.forEach((c, i) => {
                c.addEventListener('pointerdown', e => {
                    if (wrap.classList.contains('is-busy')) return;
                    e.preventDefault();
                    painting = true;
                    paintTo = -state[i];
                    paintAt(i);
                });
                c.addEventListener('pointerenter', () => { if (painting && !wrap.classList.contains('is-busy')) paintAt(i); });
                c.addEventListener('keydown', e => {
                    if ((e.key === ' ' || e.key === 'Enter') && !wrap.classList.contains('is-busy')) {
                        e.preventDefault();
                        paintTo = -state[i];
                        paintAt(i);
                    }
                });
            });
            window.addEventListener('pointerup', () => { painting = false; });
            // Touch: pointerenter doesn't fire while dragging a finger, so follow the finger instead
            grid.addEventListener('pointermove', e => {
                if (!painting || e.pointerType !== 'touch') return;
                const hit = document.elementFromPoint(e.clientX, e.clientY);
                const i = cells.indexOf(hit);
                if (i >= 0) paintAt(i);
            });
        }

        set(state);
        return { el: wrap, set, get: () => state.slice(), focus, clearFocus, markWrong, flash, cells };
    }

    NP.HOP_PICTURES = PICTURES;
    NP.HOP_SIZE = SIZE;
    NP.HopGrid = HopGrid;
    NP.hopMatch = hopMatch;
})(window.NP);
