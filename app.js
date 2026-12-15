/**
 * NeuroPlayground: a three-stop tour of computational neuroscience.
 *
 * Builds each stop from the shared components (components.js) and the simulations
 * (simulations.js). Only one stop is shown at a time; the tour bar in the header
 * (#tour) switches between them, and links like #stop-2 open a stop directly.
 * Finished stops get a ✓ (remembered in this browser).
 */
document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const app = document.getElementById('app');
    const sim = new LIFSimulator();

    /** One page per stop. Everything built after this call goes into it. */
    let page = null;
    const pages = [];
    function StopPage(n) {
        page = document.createElement('section');
        page.className = 'np-stop-page';
        page.id = `stop-${n}`;
        page.dataset.stop = n;
        page.hidden = true;
        app.appendChild(page);
        pages.push(page);
        return page;
    }

    // ------------------------------------------------------------------
    // 1. Stop 1: the question
    // ------------------------------------------------------------------
    const question = NP.QuestionBox({
        eyebrow: 'Stop 1 · The neuron loop',
        question: 'When does a neuron fire?',
        answer: 'It collects tiny signals until they add up past a <strong>tipping point</strong>. Then it fires, resets, and starts again.',
    });
    StopPage(1).appendChild(question);

    /** A panel with a short heading and one-line lead. */
    function Panel(title, lead) {
        const section = document.createElement('section');
        section.className = 'np-panel';
        if (title) {
            const h = document.createElement('h2');
            h.className = 'np-section-title';
            h.textContent = title;
            section.appendChild(h);
        }
        if (lead) {
            const p = document.createElement('p');
            p.className = 'np-section-lead';
            p.textContent = lead;
            section.appendChild(p);
        }
        page.appendChild(section);
        return section;
    }

    // ------------------------------------------------------------------
    // 2. Watch one neuron run its loop (animation)
    // ------------------------------------------------------------------
    const watch = Panel('Watch a neuron at work', 'Six short steps. Press Pause any time, or click a step to jump to it.');
    const neuronView = NP.NeuronView({ sim: new LIFSimulator() });
    watch.appendChild(neuronView.el);
    // Only play while the visitor can see it, so nobody misses the start
    if ('IntersectionObserver' in window) {
        let seen = false;
        new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting && !seen) { seen = true; neuronView.start(); }
            else if (!entry.isIntersecting && seen) neuronView.pause();
        }, { threshold: 0.5 }).observe(neuronView.el);
    } else {
        neuronView.start();
    }

    // ------------------------------------------------------------------
    // 3. Now you try: the visitor sends the signals (missions + live monitor)
    // ------------------------------------------------------------------
    const tryHeading = NP.QuestionBox({
        eyebrow: 'Your turn',
        question: 'Now you try',
        answer: 'You are the signals now. Five quick missions.',
    });
    tryHeading.id = 'now-you-try';
    tryHeading.classList.add('np-question--section');
    page.appendChild(tryHeading);
    const tryPanel = Panel();
    tryPanel.appendChild(NP.TryView({ sim, onFinish: () => markDone(1) }).el);
    NextStop(2, 'Next stop: what is a fire made of? →');

    // ------------------------------------------------------------------
    // 4. Stop 2: what is a fire made of? (Hodgkin–Huxley, in plain words)
    // ------------------------------------------------------------------
    const stop2 = NP.QuestionBox({
        eyebrow: 'Stop 2 · Zoom into one fire',
        question: 'What is a "fire" made of?',
        answer: 'Two kinds of tiny <strong>doors</strong> in the cell\'s wall, opening and closing in the right order. In Stop 1 a fire was one instant ⚡. Here we slow it down thousands of times.',
    });
    StopPage(2).appendChild(stop2);

    const watch2 = Panel('Watch a fire, slowly', 'Five short steps. Press Pause any time, or click a step to jump to it.');
    const hhSequence = NP.HHSequence({ sim: new HHSimulator() });
    watch2.appendChild(hhSequence.el);
    if ('IntersectionObserver' in window) {
        let seen = false;
        new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting && !seen) { seen = true; hhSequence.start(); }
            else if (!entry.isIntersecting && seen) hhSequence.pause();
        }, { threshold: 0.5 }).observe(hhSequence.el);
    } else {
        hhSequence.start();
    }

    const try2Heading = NP.QuestionBox({
        eyebrow: 'Your turn · Stop 2',
        question: 'Now you try',
        answer: 'Send signals and watch the doors. Four quick missions.',
    });
    try2Heading.id = 'now-you-try-2';
    try2Heading.classList.add('np-question--section');
    page.appendChild(try2Heading);
    const hhSim = new HHSimulator();
    Panel().appendChild(NP.HHTryView({ sim: hhSim, onFinish: () => markDone(2) }).el);
    NextStop(3, 'Next stop: how do neurons remember? →');

    // ------------------------------------------------------------------
    // 5. Stop 3: how do neurons remember? (Hopfield network, in plain words)
    // ------------------------------------------------------------------
    const stop3 = NP.QuestionBox({
        eyebrow: 'Stop 3 · A team of neurons',
        question: 'How do neurons remember?',
        answer: 'One neuron can\'t hold a memory, but a <strong>team</strong> can. A memory is a pattern of which neurons fire together, and the links between them can rebuild it from a smudged clue.',
    });
    StopPage(3).appendChild(stop3);

    const watch3 = Panel('Watch a memory come back', 'Five short steps. Press Pause any time, or click a step to jump to it.');
    const hopSequence = NP.HopSequence({ net: new HopfieldNetwork(NP.HOP_SIZE) });
    watch3.appendChild(hopSequence.el);
    if ('IntersectionObserver' in window) {
        let seen = false;
        new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting && !seen) { seen = true; hopSequence.start(); }
            else if (!entry.isIntersecting && seen) hopSequence.pause();
        }, { threshold: 0.5 }).observe(hopSequence.el);
    } else {
        hopSequence.start();
    }

    const try3Heading = NP.QuestionBox({
        eyebrow: 'Your turn · Stop 3',
        question: 'Now you try',
        answer: 'Smudge the pictures and let the network remember. Four quick missions.',
    });
    try3Heading.id = 'now-you-try-3';
    try3Heading.classList.add('np-question--section');
    page.appendChild(try3Heading);
    const hopNet = new HopfieldNetwork(NP.HOP_SIZE);
    Panel().appendChild(NP.HopTryView({ net: hopNet, onFinish: () => markDone(3) }).el);
    NextStop(null, 'You finished the tour 🎉 Back to the start ↑');

    // ------------------------------------------------------------------
    // 6. The tour: one stop at a time
    // ------------------------------------------------------------------
    /** The "Next stop" button at the end of a stop (n = null: back to the top). */
    function NextStop(n, label) {
        const wrap = document.createElement('div');
        wrap.className = 'np-next-stop';
        const a = document.createElement('a');
        a.className = 'np-next-stop__btn';
        a.href = n ? `#stop-${n}` : '#';
        a.innerHTML = label;
        if (!n) a.addEventListener('click', e => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
        wrap.appendChild(a);
        page.appendChild(wrap);
    }

    const tour = document.getElementById('tour');
    const tourLinks = tour ? [...tour.querySelectorAll('a')] : [];
    const DONE_KEY = 'np-done-stops';
    const done = new Set((() => { try { return JSON.parse(localStorage.getItem(DONE_KEY)) || []; } catch (e) { return []; } })());

    function markDone(n) {
        done.add(n);
        try { localStorage.setItem(DONE_KEY, JSON.stringify([...done])); } catch (e) { /* private mode: fine */ }
        renderTour();
    }

    let current = 1;
    function renderTour() {
        tourLinks.forEach(a => {
            const n = Number(a.dataset.stop);
            a.classList.toggle('is-current', n === current);
            a.classList.toggle('is-done', done.has(n));
            if (n === current) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
        });
    }

    /** Show stop n and scroll to it (scroll = false on first load, so the intro stays in view). */
    function showStop(n, scroll = true) {
        current = n;
        pages.forEach(p => { p.hidden = Number(p.dataset.stop) !== n; });
        renderTour();
        window.dispatchEvent(new Event('resize')); // canvases that were hidden measure themselves again
        if (scroll) document.getElementById(`stop-${n}`).scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // Any link to #stop-N (tour bar, intro cards, the hero button, Next stop) opens that stop
    document.addEventListener('click', e => {
        const a = e.target.closest('a[href^="#stop-"]');
        if (!a) return;
        const n = Number(a.getAttribute('href').slice(6));
        if (!pages[n - 1]) return;
        e.preventDefault();
        history.replaceState(null, '', `#stop-${n}`);
        showStop(n);
    });
    window.addEventListener('hashchange', () => {
        const m = location.hash.match(/^#stop-(\d)$/);
        if (m && pages[m[1] - 1]) showStop(Number(m[1]));
    });
    const initial = location.hash.match(/^#stop-(\d)$/);
    showStop(initial && pages[initial[1] - 1] ? Number(initial[1]) : 1, !!initial);

    // For curious developers: poke the simulations from DevTools.
    window.neuron = sim;
    window.hhNeuron = hhSim;
    window.memoryNet = hopNet;
});
