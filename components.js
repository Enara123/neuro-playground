/**
 * NeuroPlayground shared UI components
 *
 * Small functions that return DOM elements, so every chapter uses the same
 * building blocks instead of copy-pasted markup. No framework, no build step.
 *
 *   QuestionBox     – the big question at the top of a chapter + a one-line answer
 *   HintBox         – a "Try this" experiment for the reader
 *   ExplanationBox  – "What just happened": a short explanation, optionally with a colour key
 *   SliderControl   – a labelled slider with a live value and a plain-English hint
 *   createChart     – a Chart.js line chart with the site's shared look
 *   setChartData    – replace a chart's data in one call
 *
 * Content passed in is author-written, never user input.
 */
(function (global) {
    'use strict';

    // ------------------------------------------------------------------
    // Shared helpers
    // ------------------------------------------------------------------

    /** Create an element with a class and optional text content. */
    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined && text !== null) node.textContent = text;
        return node;
    }

    /**
     * Put content into a node. Strings are treated as trusted author HTML so
     * copy can use <strong>/<em>; Nodes are appended as they are.
     */
    function fill(node, content) {
        if (content === undefined || content === null) return node;
        if (content instanceof Node) node.appendChild(content);
        else node.innerHTML = content;
        return node;
    }

    // ------------------------------------------------------------------
    // QuestionBox
    // ------------------------------------------------------------------

    /**
     * @param {object} opts
     * @param {string} opts.question  The chapter's question, e.g. "What makes a neuron fire?"
     * @param {string} [opts.answer]  One-sentence answer shown under it
     * @param {string} [opts.eyebrow] Small label above the question
     */
    function QuestionBox({ question, answer, eyebrow }) {
        const box = el('div', 'np-question'); // not <header>: style.css styles that tag as the sticky site bar
        if (eyebrow) box.appendChild(el('p', 'np-question__eyebrow', eyebrow));
        box.appendChild(el('h1', 'np-question__title', question));
        if (answer) box.appendChild(fill(el('p', 'np-question__answer'), answer));
        return box;
    }

    // ------------------------------------------------------------------
    // HintBox
    // ------------------------------------------------------------------

    /**
     * @param {object} opts
     * @param {string} [opts.title='Try this']
     * @param {string|Node} [opts.body]  Short instruction
     * @param {string[]} [opts.steps]    Numbered steps, for multi-step experiments
     */
    function HintBox({ title = 'Try this', body, steps }) {
        const box = el('aside', 'np-hint');
        box.appendChild(el('p', 'np-hint__title', title));
        if (body) box.appendChild(fill(el('p', 'np-hint__body'), body));
        if (steps && steps.length) {
            const list = el('ol', 'np-hint__steps');
            steps.forEach(step => list.appendChild(fill(el('li'), step)));
            box.appendChild(list);
        }
        return box;
    }

    // ------------------------------------------------------------------
    // ExplanationBox
    // ------------------------------------------------------------------

    /**
     * @param {object} opts
     * @param {string} [opts.title='What just happened']
     * @param {string|Node} [opts.body]  1–3 sentences
     * @param {{color: string, label: string, text: string}[]} [opts.key]
     *        Optional colour key tying chart elements to their meaning
     */
    function ExplanationBox({ title = 'What just happened', body, key }) {
        const box = el('section', 'np-explain');
        box.appendChild(el('h2', 'np-explain__title', title));
        if (body) box.appendChild(fill(el('p', 'np-explain__body'), body));
        if (key && key.length) {
            const list = el('ul', 'np-explain__key');
            key.forEach(({ color, label, text }) => {
                const item = el('li', 'np-explain__key-item');
                const dot = el('span', 'np-explain__dot');
                dot.style.background = color;
                item.appendChild(dot);
                const words = el('span');
                words.appendChild(el('strong', null, label));
                words.appendChild(document.createTextNode(' ' + text));
                item.appendChild(words);
                list.appendChild(item);
            });
            box.appendChild(list);
        }
        return box;
    }

    // ------------------------------------------------------------------
    // SliderControl
    // ------------------------------------------------------------------

    let sliderCount = 0;

    /**
     * @param {object} opts
     * @param {string} opts.label            Plain-English name, e.g. "Input strength"
     * @param {number} opts.min
     * @param {number} opts.max
     * @param {number} opts.step
     * @param {number} opts.value            Starting value
     * @param {(v:number)=>string} [opts.format]  How to show the value (default: the number)
     * @param {string} [opts.hint]           One line under the slider
     * @param {string} [opts.id]             Optional id for the <input>
     * @param {(v:number)=>void} [opts.onInput]   Called on every change
     * @returns {{el: HTMLElement, input: HTMLInputElement, value: number}}
     *          `value` is a live getter/setter (setting it updates the display
     *          and calls onInput).
     */
    function SliderControl({ label, min, max, step, value, format = v => String(v), hint, id, onInput }) {
        const inputId = id || `np-slider-${++sliderCount}`;
        const wrap = el('div', 'np-slider');

        const labelRow = el('label', 'np-slider__label');
        labelRow.htmlFor = inputId;
        labelRow.appendChild(el('span', null, label));
        const readout = el('output', 'np-slider__value');
        readout.htmlFor = inputId;
        labelRow.appendChild(readout);
        wrap.appendChild(labelRow);

        const input = el('input', 'np-slider__input');
        Object.assign(input, { type: 'range', id: inputId, min, max, step, value });
        wrap.appendChild(input);

        if (hint) wrap.appendChild(fill(el('p', 'np-slider__hint'), hint));

        const update = () => {
            const v = parseFloat(input.value);
            readout.textContent = format(v);
            if (onInput) onInput(v);
        };
        input.addEventListener('input', update);
        readout.textContent = format(parseFloat(input.value));

        return {
            el: wrap,
            input,
            get value() { return parseFloat(input.value); },
            set value(v) { input.value = v; update(); },
        };
    }

    // ------------------------------------------------------------------
    // Charts
    // ------------------------------------------------------------------

    const CHART_THEME = {
        grid: 'rgba(255, 255, 255, 0.05)',
        tick: '#64748b',
        font: "'Outfit', sans-serif",
    };

    /**
     * Create a line chart with the shared look.
     *
     * @param {HTMLCanvasElement} canvas
     * @param {object} opts
     * @param {{label: string, color: string, fill?: boolean, dashed?: boolean, width?: number}[]} opts.series
     * @param {string} [opts.xLabel]
     * @param {string} [opts.yLabel]
     * @param {number} [opts.yMin]
     * @param {number} [opts.yMax]
     * @param {boolean} [opts.showXTicks=true]
     * @returns {Chart}
     */
    function createChart(canvas, { series, xLabel, yLabel, yMin, yMax, showXTicks = true }) {
        const axisTitle = text => ({ display: !!text, text: text || '', color: CHART_THEME.tick });
        return new Chart(canvas.getContext('2d'), {
            type: 'line',
            data: {
                labels: [],
                datasets: series.map(s => ({
                    label: s.label,
                    data: [],
                    borderColor: s.color,
                    borderWidth: s.width || (s.dashed ? 1.5 : 2),
                    borderDash: s.dashed ? [5, 5] : [],
                    pointRadius: 0,
                    tension: 0,
                    fill: s.fill ? 'start' : false, // fill down to the bottom axis
                    backgroundColor: s.fill ? withAlpha(s.color, 0.06) : 'transparent',
                })),
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: false,
                plugins: { legend: { display: false }, tooltip: { enabled: false } },
                font: { family: CHART_THEME.font },
                scales: {
                    x: {
                        title: axisTitle(xLabel),
                        ticks: { display: showXTicks, color: CHART_THEME.tick, maxTicksLimit: 8 },
                        grid: { color: CHART_THEME.grid },
                    },
                    y: {
                        min: yMin,
                        max: yMax,
                        title: axisTitle(yLabel),
                        ticks: { color: CHART_THEME.tick },
                        grid: { color: CHART_THEME.grid },
                    },
                },
            },
        });
    }

    /**
     * Replace a chart's x labels and every series' data, then redraw.
     * @param {Chart} chart
     * @param {Array} labels
     * @param {...Array<number>} seriesData  One array per series, in order
     */
    function setChartData(chart, labels, ...seriesData) {
        chart.data.labels = labels;
        seriesData.forEach((data, i) => { chart.data.datasets[i].data = data; });
        chart.update('none');
    }

    /** '#00f2fe' or 'rgb(...)' → same colour with the given alpha. */
    function withAlpha(color, alpha) {
        if (color.startsWith('#') && color.length === 7) {
            const n = parseInt(color.slice(1), 16);
            return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
        }
        return color;
    }

    global.NP = { QuestionBox, HintBox, ExplanationBox, SliderControl, createChart, setChartData };
})(window);
