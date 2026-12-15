/**
 * HopTryView: Stop 3's "Now you try". The visitor smudges pictures and lets the network remember.
 *
 *   Missions:
 *     1. Fix the smudge       flip a few squares, press Remember: the heart comes back
 *     2. How messy?           get it back from a really messy clue (at least 16 wrong squares)
 *     3. Teach it another     store a second picture, smudge it, and recall it
 *     4. Overload it          store every picture: memories blur into a mix
 *   Then a recap of the visitor's last recall (clue → result) and the science names.
 *
 * Reuses Stop 1's "Now you try" styles (np-try__*) and Stop 3's grid (hop-grid.js).
 * Checked with a script: one picture survives a third of its squares being wrong; heart, smiley
 * and note can be stored together; with all six pictures stored, most recalls end in a mix.
 */
(function (NP) {
    'use strict';

    const STEP_MS = 45;         // Remember: time per neuron check (a flip holds a little longer)
    const FLIP_HOLD_MS = 160;
    const MESSY = 16;           // mission 2: wrong squares needed (a quarter of the grid)
    const SECOND = ['smile', 'note'];
    const OVERLOAD = ['heart', 'smile', 'note', 'house', 'tree', 'arrow'];

    const MISSIONS = [
        {
            id: 'fix', chip: 'Fix the smudge',
            task: 'It knows the heart. <strong>Smudge it</strong> (click or drag on squares), then press <strong>Remember</strong>.',
            insight: '<strong>It came back!</strong> Each neuron checked its links and went with the vote.',
        },
        {
            id: 'messy', chip: 'How messy?',
            task: 'Make it <strong>really messy</strong> (16 or more wrong squares). Can it still remember?',
            insight: '<strong>Still there!</strong> It\'s one idea for how a smell or a few notes can bring back a whole memory.',
        },
        {
            id: 'another', chip: 'Teach it another',
            task: 'Store a <strong>second picture</strong>, smudge it, then press Remember.',
            insight: '<strong>Two memories, same neurons.</strong> A smudge usually slides back to the memory it\'s closest to.',
        },
        {
            id: 'overload', chip: 'Overload it',
            task: 'Press <strong>Store all 6</strong>, smudge any picture a little, then Remember.',
            insight: '<strong>A blurry mix!</strong> Too many memories and they blend. Every network has a limit.',
        },
    ];

    function el(tag, className, html) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (html !== undefined) node.innerHTML = html;
        return node;
    }

    function thumb(cells, extra = '') {
        const t = el('div', 'np-hop__thumb ' + extra);
        cells.forEach(x => t.appendChild(el('span', x > 0 ? 'is-on' : '')));
        return t;
    }

    function HopTryView({ net, onFinish }) {
        const P = NP.HOP_PICTURES;
        const wrap = el('div', 'np-try np-hop-try');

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

        // ---------- Grid + side panel ----------
        const body = el('div', 'np-hop-try__body');
        const grid = NP.HopGrid({
            paint: true,
            onPaint: () => {
                painted = true;
                grid.el.classList.remove('is-done', 'is-mixed');
                hintEl.hidden = true;
                updateWrong();
            },
        });
        const side = el('div', 'np-hop-try__side');
        const memTitle = el('p', 'np-hop-try__label', 'Stored memories');
        const memList = el('div', 'np-hop-try__mems');
        const status = el('p', 'np-hop-try__status');
        status.setAttribute('aria-live', 'polite');
        const storeRow = el('div', 'np-hop-try__store');
        const storeBtns = SECOND.map(k => {
            const b = el('button', 'btn-secondary', `Store ${P[k].icon} ${P[k].label}`);
            b.type = 'button';
            b.addEventListener('click', () => store([...stored, k], k));
            storeRow.appendChild(b);
            return b;
        });
        const allBtn = el('button', 'btn-secondary', 'Store all 6');
        allBtn.type = 'button';
        allBtn.addEventListener('click', () => store(OVERLOAD, 'heart'));
        storeRow.appendChild(allBtn);
        side.append(memTitle, memList, status, storeRow);
        body.append(grid.el, side);

        // ---------- Buttons ----------
        const bar = el('div', 'np-try__bar');
        const recallBtn = el('button', 'np-try__send', '🧠 Remember');
        recallBtn.type = 'button';
        const resetBtn = el('button', 'btn-secondary', 'Start over');
        resetBtn.type = 'button';
        const nextBtn = el('button', 'btn-secondary np-try__next', 'Next mission →');
        nextBtn.type = 'button';
        bar.append(recallBtn, resetBtn, nextBtn);

        const finish = el('div', 'np-try__finish');
        finish.hidden = true;
        wrap.append(chips, card, body, bar, finish);

        // ---------- State ----------
        let stored = [];
        let shown = 'heart';        // the picture the visitor started smudging from
        let painted = false;
        let busy = false;
        let mission = 0, missionDone = false;
        let lastRecall = null;      // last successful recall: { clue, result, match }
        const id = () => MISSIONS[mission].id;

        function store(keys, show) {
            if (busy) return;
            stored = keys.slice();
            net.train(stored.map(k => P[k].cells));
            memList.innerHTML = '';
            stored.forEach(k => {
                const item = el('div', 'np-hop-try__mem');
                item.append(thumb(P[k].cells), el('span', '', P[k].icon));
                item.title = `Show the ${P[k].label.toLowerCase()} again`;
                item.addEventListener('click', () => showPicture(k));
                memList.appendChild(item);
            });
            showPicture(show);
        }

        function showPicture(k) {
            if (busy) return;
            shown = k;
            painted = false;
            grid.clearFocus();
            grid.set(P[k].cells);
            grid.el.classList.remove('is-done', 'is-mixed');
            updateWrong();
        }

        function wrongCount() {
            const s = grid.get();
            return P[shown].cells.reduce((n, x, i) => n + (x !== s[i] ? 1 : 0), 0);
        }

        function updateWrong() {
            const n = wrongCount();
            status.innerHTML = n ? `Smudged: <strong>${n}</strong> wrong square${n === 1 ? '' : 's'}` : 'Clean picture. Click squares to smudge it.';
        }

        // ---------- Missions ----------
        function hint(html) { hintEl.innerHTML = html; hintEl.hidden = false; }

        function showMission(i) {
            mission = i;
            missionDone = false;
            taskEl.innerHTML = MISSIONS[i].task;
            hintEl.hidden = true;
            insightEl.hidden = true;
            nextBtn.hidden = true;
            storeBtns.forEach(b => { b.hidden = id() !== 'another'; });
            allBtn.hidden = id() !== 'overload';
            chipEls.forEach((c, j) => c.classList.toggle('is-current', j === i));
            if (i === 0) store(['heart'], 'heart');
            else if (id() !== 'overload') showPicture(shown);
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
            else setTimeout(showFinish, 600);
        }

        nextBtn.addEventListener('click', () => showMission(mission + 1));
        resetBtn.addEventListener('click', () => { if (!busy) showPicture(shown); });

        function judge(clueWrong, match) {
            if (missionDone) return;
            const m = id();
            if (m === 'fix') {
                if (clueWrong >= 3 && match === 'heart') complete();
                else if (clueWrong < 3) hint('Smudge it first: click a few squares to flip them.');
            } else if (m === 'messy') {
                if (clueWrong >= MESSY && match === shown) complete();
                else if (clueWrong < MESSY) hint(`That was ${clueWrong} wrong. Make it messier: ${MESSY} or more.`);
                else hint('Too messy: it found the wrong picture. Try a bit less.');
            } else if (m === 'another') {
                if (stored.length < 2) hint('First store a second picture with one of the buttons.');
                else if (shown !== 'heart' && clueWrong >= 3 && match === shown) complete();
                else if (shown === 'heart') hint('Now try it with the new picture: click it under Stored memories.');
                else if (clueWrong < 3) hint('Smudge it a little first.');
            } else if (m === 'overload') {
                if (stored.length < OVERLOAD.length) hint('Press <strong>Store all 6</strong> first.');
                else if (match === null) complete();
                else if (match !== shown) hint('It jumped to the wrong memory! Things are getting muddled. Try again.');
                else hint('Lucky, that one survived. Try another picture.');
            }
        }

        // ---------- Remember: one neuron at a time ----------
        recallBtn.addEventListener('click', async () => {
            if (busy) return;
            busy = true;
            recallBtn.disabled = true;
            grid.el.classList.add('is-busy');
            grid.el.classList.remove('is-done', 'is-mixed');
            const clue = grid.get();
            const clueWrong = wrongCount();
            net.setState(clue);
            const wait = ms => new Promise(r => setTimeout(r, ms));
            let changed = true, sweeps = 0;
            while (changed && sweeps < 6) {
                changed = false;
                sweeps++;
                const order = Array.from({ length: 64 }, (_, i) => i).sort(() => Math.random() - 0.5);
                for (const i of order) {
                    const vote = net.updateNeuron(i);
                    if (vote.changed) {
                        changed = true;
                        grid.set(net.getState());
                        grid.flash(i);
                        grid.focus(i, net.weights, vote);
                        await wait(FLIP_HOLD_MS);
                    } else if (sweeps === 1) {
                        grid.focus(i, net.weights, vote);
                        await wait(STEP_MS);
                    }
                }
            }
            grid.clearFocus();
            const result = net.getState();
            const match = NP.hopMatch(result, stored);
            grid.el.classList.add(match ? 'is-done' : 'is-mixed');
            status.innerHTML = match
                ? `Remembered: <strong>${P[match].icon} ${P[match].label}</strong>`
                : 'Remembered: <strong>a blurry mix</strong> of memories';
            if (match && clueWrong >= 3) lastRecall = { clue, result, match }; // keep the last success for the recap
            busy = false;
            recallBtn.disabled = false;
            grid.el.classList.remove('is-busy');
            judge(clueWrong, match);
        });

        // ---------- Finish ----------
        function showFinish() {
            if (onFinish) onFinish();
            finish.innerHTML = '';
            const box = NP.ExplanationBox({
                title: 'Your memory network',
                body: 'Scientists call this a <em>Hopfield network</em>. John Hopfield described it in 1982, and in 2024 it earned him a share of the Nobel Prize in Physics.',
                key: [
                    { color: '#00f5a0', label: 'Links', text: 'storing a memory = setting the links ("fire together, wire together")' },
                    { color: '#00f2fe', label: 'Voting', text: 'remembering = each neuron going with its links' },
                    { color: '#fbbf24', label: 'Too many', text: 'memories blur into a mix' },
                ],
            });
            if (lastRecall) {
                const recap = el('div', 'np-hop-try__recap');
                recap.append(
                    el('div', 'np-hop-try__step', ''), el('span', 'np-hop-try__arrow', '→'), el('div', 'np-hop-try__step', ''),
                );
                recap.children[0].append(thumb(lastRecall.clue, 'is-big'), el('span', '', 'your clue'));
                recap.children[2].append(thumb(lastRecall.result, 'is-big'), el('span', '', lastRecall.match ? `remembered ${P[lastRecall.match].icon}` : 'a blurry mix'));
                box.insertBefore(recap, box.querySelector('.np-explain__key'));
            }
            finish.appendChild(box);
            finish.hidden = false;
        }

        showMission(0);
        return { el: wrap };
    }

    NP.HopTryView = HopTryView;
})(window.NP);
