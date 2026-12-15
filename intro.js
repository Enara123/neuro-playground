/**
 * Intro section behaviour:
 *   1. The scary title "defuses" itself once, shortly after the page loads.
 *   2. The clickable neuron network is drawn beside the title.
 *   3. Stop-card previews play on hover, or when scrolled into view on touch screens.
 */
document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // 1. Title: split the two words and show what they mean
    const defuse = document.getElementById('defuse');
    if (defuse) {
        if (reducedMotion) defuse.closest('.np-hero').classList.add('is-defused');
        else setTimeout(() => defuse.closest('.np-hero').classList.add('is-defused'), 1400);
    }

    // 2. Network
    const networkBox = document.getElementById('hero-network');
    if (networkBox && window.NP && NP.NetworkView) {
        const net = NP.NetworkView();
        networkBox.prepend(net.el);
        net.start();
    }

    // 3a. Stop 3 preview: a 5x5 "H" where a few cells start wrong and get fixed
    const memory = document.getElementById('memory-preview');
    if (memory) {
        const H = [
            '1...1',
            '1...1',
            '11111',
            '1...1',
            '1...1',
        ];
        const wrong = new Set(['0,2', '1,1', '2,3', '3,4', '4,0', '1,3']); // cells that start scrambled
        const size = 12, gap = 2, x0 = 100 - (5 * (size + gap)) / 2, y0 = 40 - (5 * (size + gap)) / 2;
        H.forEach((row, r) => [...row].forEach((c, col) => {
            const on = c === '1';
            const scrambled = wrong.has(`${r},${col}`);
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('x', x0 + col * (size + gap));
            rect.setAttribute('y', y0 + r * (size + gap));
            rect.setAttribute('width', size);
            rect.setAttribute('height', size);
            rect.setAttribute('rx', 2);
            rect.setAttribute('class', `pv-cell-px ${on ? 'on' : 'off'}${scrambled ? ' flips' : ''}`);
            memory.appendChild(rect);
        }));
    }

    // 3b. Touch screens can't hover, so play each preview when it scrolls into view
    if (window.matchMedia('(hover: none)').matches && 'IntersectionObserver' in window) {
        const io = new IntersectionObserver(entries => entries.forEach(e => {
            e.target.classList.toggle('is-playing', e.isIntersecting);
        }), { threshold: 0.6 });
        document.querySelectorAll('.np-stop').forEach(card => io.observe(card));
    }
    // 4. Back-to-top button: shows once the intro has scrolled out of view
    const toTop = document.getElementById('to-top');
    const hero = document.querySelector('.np-hero');
    if (toTop && hero && 'IntersectionObserver' in window) {
        new IntersectionObserver(([e]) => toTop.classList.toggle('is-visible', !e.isIntersecting))
            .observe(hero);
    } else if (toTop) {
        toTop.classList.add('is-visible');
    }
    if (toTop) {
        toTop.addEventListener('click', e => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
        });
    }
});
