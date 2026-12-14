/**
 * NeuroPlayground: "What makes a neuron fire?"
 *
 * Builds the single-page chapter from the shared components (components.js)
 * and drives it with the integrate-and-fire simulation (simulations.js).
 *
 * Later steps of docs/PLAN.md slot in where marked below.
 */
document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const app = document.getElementById('app');
    const sim = new LIFSimulator();

    // ------------------------------------------------------------------
    // 1. Stop 1: the question
    // ------------------------------------------------------------------
    const question = NP.QuestionBox({
        eyebrow: 'Stop 1 · The neuron loop',
        question: 'When does a neuron fire?',
        answer: 'It collects tiny signals until they add up past a <strong>tipping point</strong>. Then it fires, resets, and starts again.',
    });
    question.id = 'stop-1';
    app.appendChild(question);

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
        app.appendChild(section);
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
    app.appendChild(tryHeading);
    const tryPanel = Panel();
    tryPanel.appendChild(NP.TryView({ sim }).el);

    // For curious developers: poke the simulation from DevTools.
    window.neuron = sim;
});
