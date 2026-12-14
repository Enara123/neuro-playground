/**
 * Computational Neuroscience Playground
 * Frontend UI & Visualization Controller
 */

document.addEventListener('DOMContentLoaded', () => {
    // ============================================================================
    // TAB NAVIGATION
    // ============================================================================
    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetTab = btn.getAttribute('data-tab');

            // Toggle active classes
            tabButtons.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));

            btn.classList.add('active');
            document.getElementById(`${targetTab}-tab`).classList.add('active');

            // Resize charts to fit their containers if they are displayed
            if (targetTab === 'lif') {
                lifVoltageChart.resize();
                lifCurrentChart.resize();
                runLIFSimulation();
            } else if (targetTab === 'hh') {
                hhVoltageChart.resize();
                hhGatesChart.resize();
                runHHSimulation();
            } else if (targetTab === 'hopfield') {
                drawHopfield();
            }
        });
    });

    // Chart.js Default Dark Mode Styling
    Chart.defaults.color = '#94a3b8';
    Chart.defaults.font.family = "'Outfit', sans-serif";
    Chart.defaults.scale.grid.color = 'rgba(255, 255, 255, 0.05)';
    Chart.defaults.scale.ticks.color = '#64748b';

    // ============================================================================
    // 1. LEAKY INTEGRATE-AND-FIRE (LIF) SYSTEM
    // ============================================================================
    const lifSim = new LIFSimulator();
    
    // LIF DOM inputs
    const lifParamCurrent = document.getElementById('lif-param-current');
    const lifParamResistance = document.getElementById('lif-param-resistance');
    const lifParamCapacitance = document.getElementById('lif-param-capacitance');
    const lifParamThreshold = document.getElementById('lif-param-threshold');
    const lifParamNoise = document.getElementById('lif-param-noise');

    const lifValCurrent = document.getElementById('lif-val-current');
    const lifValResistance = document.getElementById('lif-val-resistance');
    const lifValCapacitance = document.getElementById('lif-val-capacitance');
    const lifValThreshold = document.getElementById('lif-val-threshold');
    const lifValNoise = document.getElementById('lif-val-noise');
    const lifSpikeCount = document.getElementById('lif-spike-count');

    // Chart canvases
    const ctxLifVoltage = document.getElementById('lif-voltage-chart').getContext('2d');
    const ctxLifCurrent = document.getElementById('lif-current-chart').getContext('2d');

    // Initialize LIF Charts
    const lifVoltageChart = new Chart(ctxLifVoltage, {
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: 'Membrane Potential V(t) (mV)',
                data: [],
                borderColor: '#00f2fe',
                borderWidth: 2,
                pointRadius: 0,
                tension: 0.1,
                fill: true,
                backgroundColor: 'rgba(0, 242, 254, 0.03)'
            }, {
                label: 'Spike Threshold',
                data: [],
                borderColor: 'rgba(239, 68, 68, 0.5)',
                borderWidth: 1.5,
                borderDash: [5, 5],
                pointRadius: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    title: { display: true, text: 'Time (ms)', color: '#64748b' }
                },
                y: {
                    min: -85,
                    max: 35,
                    title: { display: true, text: 'Voltage (mV)', color: '#64748b' }
                }
            }
        }
    });

    const lifCurrentChart = new Chart(ctxLifCurrent, {
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: 'Injected Current I(t) (nA)',
                data: [],
                borderColor: 'rgba(255, 255, 255, 0.4)',
                borderWidth: 1.5,
                pointRadius: 0,
                tension: 0,
                fill: true,
                backgroundColor: 'rgba(255, 255, 255, 0.02)'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    ticks: { display: false }
                },
                y: {
                    min: 0,
                    max: 12,
                    title: { display: true, text: 'Current (nA)', color: '#64748b' }
                }
            }
        }
    });

    function runLIFSimulation() {
        const current = parseFloat(lifParamCurrent.value);
        const resistance = parseFloat(lifParamResistance.value);
        const capacitance = parseFloat(lifParamCapacitance.value);
        const threshold = parseFloat(lifParamThreshold.value);
        const noiseLevel = parseFloat(lifParamNoise.value);

        // Update display text
        lifValCurrent.textContent = `${current.toFixed(1)} nA`;
        lifValResistance.textContent = `${resistance.toFixed(1)} MΩ`;
        lifValCapacitance.textContent = `${capacitance.toFixed(1)} nF`;
        lifValThreshold.textContent = `${threshold.toFixed(0)} mV`;
        lifValNoise.textContent = noiseLevel.toFixed(1);

        // Update simulation parameters
        lifSim.params.r_m = resistance;
        lifSim.params.c_m = capacitance;
        lifSim.params.v_th = threshold;

        // Custom noise integration
        const currentFn = (t) => {
            const base = current;
            if (noiseLevel > 0) {
                // simple box-muller transform for gaussian noise
                const u1 = Math.random() || 0.0001;
                const u2 = Math.random() || 0.0001;
                const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.sin(2.0 * Math.PI * u2);
                return Math.max(0, base + z * noiseLevel);
            }
            return base;
        };

        const result = lifSim.run(150, 0.2, currentFn);

        // Update charts
        lifVoltageChart.data.labels = result.times.map(t => t.toFixed(1));
        lifVoltageChart.data.datasets[0].data = result.voltages;
        lifVoltageChart.data.datasets[1].data = result.times.map(() => threshold);
        lifVoltageChart.update();

        lifCurrentChart.data.labels = result.times.map(t => t.toFixed(1));
        lifCurrentChart.data.datasets[0].data = result.currents;
        lifCurrentChart.update();

        lifSpikeCount.textContent = `Spikes: ${result.spikes.length}`;
    }

    // Connect LIF listeners
    [lifParamCurrent, lifParamResistance, lifParamCapacitance, lifParamThreshold, lifParamNoise].forEach(el => {
        el.addEventListener('input', runLIFSimulation);
    });

    // LIF presets
    document.getElementById('lif-preset-sub').addEventListener('click', () => {
        lifParamCurrent.value = 1.5;
        lifParamNoise.value = 0;
        runLIFSimulation();
    });
    document.getElementById('lif-preset-reg').addEventListener('click', () => {
        lifParamCurrent.value = 2.5;
        lifParamNoise.value = 0;
        runLIFSimulation();
    });
    document.getElementById('lif-preset-fast').addEventListener('click', () => {
        lifParamCurrent.value = 6.0;
        lifParamNoise.value = 0;
        runLIFSimulation();
    });
    document.getElementById('lif-preset-noisy').addEventListener('click', () => {
        lifParamCurrent.value = 3.0;
        lifParamNoise.value = 2.0;
        runLIFSimulation();
    });

    // ============================================================================
    // 2. HODGKIN-HUXLEY (HH) SYSTEM
    // ============================================================================
    const hhSim = new HHSimulator();

    // HH DOM Inputs
    const hhParamCurrent = document.getElementById('hh-param-current');
    const hhParamDuration = document.getElementById('hh-param-duration');
    const hhParamGna = document.getElementById('hh-param-gna');
    const hhParamGk = document.getElementById('hh-param-gk');

    const hhValCurrent = document.getElementById('hh-val-current');
    const hhValDuration = document.getElementById('hh-val-duration');
    const hhValGna = document.getElementById('hh-val-gna');
    const hhValGk = document.getElementById('hh-val-gk');

    // Chart canvases
    const ctxHhVoltage = document.getElementById('hh-voltage-chart').getContext('2d');
    const ctxHhGates = document.getElementById('hh-gates-chart').getContext('2d');

    // Initialize HH Charts
    const hhVoltageChart = new Chart(ctxHhVoltage, {
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: 'Membrane Potential V(t) (mV)',
                data: [],
                borderColor: '#b624ff',
                borderWidth: 2,
                pointRadius: 0,
                tension: 0.1,
                fill: true,
                backgroundColor: 'rgba(182, 36, 255, 0.03)'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    title: { display: true, text: 'Time (ms)', color: '#64748b' }
                },
                y: {
                    min: -90,
                    max: 40,
                    title: { display: true, text: 'Voltage (mV)', color: '#64748b' }
                }
            }
        }
    });

    const hhGatesChart = new Chart(ctxHhGates, {
        type: 'line',
        data: {
            labels: [],
            datasets: [
                {
                    label: 'm (Na+ Activation)',
                    data: [],
                    borderColor: '#00f2fe',
                    borderWidth: 1.5,
                    pointRadius: 0,
                    tension: 0.1
                },
                {
                    label: 'h (Na+ Inactivation)',
                    data: [],
                    borderColor: '#ef4444',
                    borderWidth: 1.5,
                    pointRadius: 0,
                    tension: 0.1
                },
                {
                    label: 'n (K+ Activation)',
                    data: [],
                    borderColor: '#b624ff',
                    borderWidth: 1.5,
                    pointRadius: 0,
                    tension: 0.1
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: { boxWidth: 12, padding: 8, font: { size: 11 } }
                }
            },
            scales: {
                x: {
                    ticks: { display: false }
                },
                y: {
                    min: 0,
                    max: 1,
                    title: { display: true, text: 'Gate Probability', color: '#64748b' }
                }
            }
        }
    });

    // Custom stimulation type flag
    let stimType = 'pulse'; // 'pulse' or 'constant'

    function runHHSimulation() {
        const current = parseFloat(hhParamCurrent.value);
        const duration = parseFloat(hhParamDuration.value);
        const gNa = parseFloat(hhParamGna.value);
        const gK = parseFloat(hhParamGk.value);

        // Update displays
        hhValCurrent.textContent = `${current.toFixed(1)} uA/cm²`;
        hhValDuration.textContent = `${duration.toFixed(0)} ms`;
        hhValGna.textContent = `${gNa.toFixed(0)} mS/cm²`;
        hhValGk.textContent = `${gK.toFixed(0)} mS/cm²`;

        // Update parameters
        hhSim.params.g_na = gNa;
        hhSim.params.g_k = gK;

        // Stimulation current function
        const currentFn = (t) => {
            if (stimType === 'constant') {
                return t >= 5 ? current : 0;
            } else {
                // Pulse duration starting at 10ms
                return (t >= 10 && t < 10 + duration) ? current : 0;
            }
        };

        const result = hhSim.run(80, 0.04, currentFn);

        // Map values to chart
        hhVoltageChart.data.labels = result.times.map(t => t.toFixed(1));
        hhVoltageChart.data.datasets[0].data = result.voltages;
        hhVoltageChart.update();

        hhGatesChart.data.labels = result.times.map(t => t.toFixed(1));
        hhGatesChart.data.datasets[0].data = result.mVars;
        hhGatesChart.data.datasets[1].data = result.hVars;
        hhGatesChart.data.datasets[2].data = result.nVars;
        hhGatesChart.update();
    }

    // Connect HH listeners
    [hhParamCurrent, hhParamDuration, hhParamGna, hhParamGk].forEach(el => {
        el.addEventListener('input', runHHSimulation);
    });

    // HH presets
    document.getElementById('hh-preset-single').addEventListener('click', () => {
        stimType = 'pulse';
        hhParamCurrent.value = 10;
        hhParamDuration.value = 5;
        runHHSimulation();
    });
    document.getElementById('hh-preset-train').addEventListener('click', () => {
        stimType = 'constant';
        hhParamCurrent.value = 10;
        hhParamDuration.value = 75; // Clamped in visual display, acts as infinite
        runHHSimulation();
    });
    document.getElementById('hh-preset-sub').addEventListener('click', () => {
        stimType = 'pulse';
        hhParamCurrent.value = 2.5;
        hhParamDuration.value = 10;
        runHHSimulation();
    });

    // ============================================================================
    // 3. HOPFIELD NETWORK SYSTEM
    // ============================================================================
    const hopSize = 10;
    const hopNet = new HopfieldNetwork(hopSize);
    const storedPatterns = [];

    // Canvas configuration
    const canvas = document.getElementById('hopfield-canvas');
    const ctx = canvas.getContext('2d');
    const cellPixelSize = canvas.width / hopSize;
    
    // Current grid state (-1 = inactive, 1 = active)
    let gridState = new Int8Array(hopSize * hopSize).fill(-1);

    // Mouse painting tracking
    let isDrawing = false;
    let drawMode = 1; // 1 = activate, -1 = deactivate

    function getGridCoordinates(e) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const x = Math.floor((e.clientX - rect.left) * scaleX / cellPixelSize);
        const y = Math.floor((e.clientY - rect.top) * scaleY / cellPixelSize);
        return { x, y };
    }

    function handleDraw(x, y) {
        if (x >= 0 && x < hopSize && y >= 0 && y < hopSize) {
            const index = y * hopSize + x;
            gridState[index] = drawMode;
            drawHopfield();
        }
    }

    canvas.addEventListener('mousedown', (e) => {
        isDrawing = true;
        const { x, y } = getGridCoordinates(e);
        if (x >= 0 && x < hopSize && y >= 0 && y < hopSize) {
            const index = y * hopSize + x;
            // Draw mode is the inverse of current state of the cell clicked
            drawMode = gridState[index] === 1 ? -1 : 1;
            handleDraw(x, y);
        }
    });

    canvas.addEventListener('mousemove', (e) => {
        if (!isDrawing) return;
        const { x, y } = getGridCoordinates(e);
        handleDraw(x, y);
    });

    window.addEventListener('mouseup', () => {
        isDrawing = false;
    });

    // Canvas touch support for mobile compatibility
    canvas.addEventListener('touchstart', (e) => {
        isDrawing = true;
        const touch = e.touches[0];
        const { x, y } = getGridCoordinates(touch);
        if (x >= 0 && x < hopSize && y >= 0 && y < hopSize) {
            const index = y * hopSize + x;
            drawMode = gridState[index] === 1 ? -1 : 1;
            handleDraw(x, y);
        }
    });

    canvas.addEventListener('touchmove', (e) => {
        if (!isDrawing) return;
        e.preventDefault();
        const touch = e.touches[0];
        const { x, y } = getGridCoordinates(touch);
        handleDraw(x, y);
    });

    function drawHopfield() {
        ctx.fillStyle = '#0d1222';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        for (let y = 0; y < hopSize; y++) {
            for (let x = 0; x < hopSize; x++) {
                const index = y * hopSize + x;
                const state = gridState[index];

                const px = x * cellPixelSize;
                const py = y * cellPixelSize;

                // Draw cell background
                if (state === 1) {
                    // Glowing active state
                    const grad = ctx.createRadialGradient(
                        px + cellPixelSize/2, py + cellPixelSize/2, 2,
                        px + cellPixelSize/2, py + cellPixelSize/2, cellPixelSize/2
                    );
                    grad.addColorStop(0, '#60efff');
                    grad.addColorStop(1, '#00f5a0');
                    ctx.fillStyle = grad;
                } else {
                    // Inactive background
                    ctx.fillStyle = '#090d1a';
                }

                ctx.fillRect(px + 2, py + 2, cellPixelSize - 4, cellPixelSize - 4);

                // Cell borders
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
                ctx.lineWidth = 1;
                ctx.strokeRect(px, py, cellPixelSize, cellPixelSize);
                
                // Active cell neon outline
                if (state === 1) {
                    ctx.strokeStyle = 'rgba(0, 245, 160, 0.6)';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(px + 1, py + 1, cellPixelSize - 2, cellPixelSize - 2);
                }
            }
        }
    }

    // Stored Patterns Management
    const patternListEl = document.getElementById('hop-pattern-list');
    const hopStatusEl = document.getElementById('hopfield-status');

    function updatePatternsUI() {
        patternListEl.innerHTML = '';
        
        if (storedPatterns.length === 0) {
            patternListEl.innerHTML = '<div class="empty-patterns">No patterns stored yet. Draw one and click "Store Current Grid".</div>';
            return;
        }

        storedPatterns.forEach((pat, idx) => {
            const item = document.createElement('div');
            item.className = 'pattern-item';
            
            // Create thumbnail
            const thumb = document.createElement('div');
            thumb.className = 'saved-pattern-thumb';
            for (let i = 0; i < 100; i++) {
                const px = document.createElement('div');
                px.className = `saved-pattern-pixel ${pat[i] === 1 ? 'active' : ''}`;
                thumb.appendChild(px);
            }

            const label = document.createElement('span');
            label.textContent = `Pattern #${idx + 1}`;

            const delBtn = document.createElement('button');
            delBtn.innerHTML = 'Delete';
            delBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                storedPatterns.splice(idx, 1);
                hopNet.train(storedPatterns);
                updatePatternsUI();
                setHopfieldStatus(`Pattern deleted. Total in memory: ${storedPatterns.length}`);
            });

            // Set grid state to this pattern when item is clicked
            item.addEventListener('click', () => {
                gridState = new Int8Array(pat);
                drawHopfield();
                setHopfieldStatus(`Loaded Pattern #${idx + 1}`);
            });

            item.appendChild(thumb);
            item.appendChild(label);
            item.appendChild(delBtn);
            patternListEl.appendChild(item);
        });
    }

    function setHopfieldStatus(msg) {
        hopStatusEl.textContent = `Status: ${msg}`;
    }

    // Hopfield Buttons Actions
    document.getElementById('hop-btn-store').addEventListener('click', () => {
        // Store a deep copy of current grid state
        const patternCopy = Array.from(gridState);
        storedPatterns.push(patternCopy);
        
        // Retrain network
        hopNet.train(storedPatterns);
        updatePatternsUI();
        setHopfieldStatus(`Stored and trained pattern. Total in memory: ${storedPatterns.length}`);
    });

    document.getElementById('hop-btn-clear').addEventListener('click', () => {
        gridState.fill(-1);
        drawHopfield();
        setHopfieldStatus('Grid cleared.');
    });

    document.getElementById('hop-btn-noise').addEventListener('click', () => {
        // Flip 20 random cells
        const noiseCount = Math.floor(0.2 * hopSize * hopSize);
        const indices = Array.from({ length: 100 }, (_, i) => i);
        for (let i = 0; i < noiseCount; i++) {
            const randIdx = Math.floor(Math.random() * indices.length);
            const neuronIdx = indices.splice(randIdx, 1)[0];
            gridState[neuronIdx] = gridState[neuronIdx] === 1 ? -1 : 1;
        }
        drawHopfield();
        setHopfieldStatus('Added 20% random noise.');
    });

    document.getElementById('hop-btn-reset-weights').addEventListener('click', () => {
        storedPatterns.length = 0;
        hopNet.train([]);
        updatePatternsUI();
        gridState.fill(-1);
        drawHopfield();
        setHopfieldStatus('All memory reset.');
    });

    // Step Recall
    document.getElementById('hop-btn-step').addEventListener('click', () => {
        if (storedPatterns.length === 0) {
            setHopfieldStatus('Error: Train the network first!');
            return;
        }
        hopNet.setState(Array.from(gridState));
        const changed = hopNet.recallStep();
        gridState = new Int8Array(hopNet.getState());
        drawHopfield();
        
        if (changed) {
            setHopfieldStatus('Recalled step: Network updating.');
        } else {
            setHopfieldStatus('Converged (stable state reached).');
        }
    });

    // Run Recall (Animated loop)
    let recallInterval = null;
    document.getElementById('hop-btn-run').addEventListener('click', () => {
        if (storedPatterns.length === 0) {
            setHopfieldStatus('Error: Train the network first!');
            return;
        }
        
        const runBtn = document.getElementById('hop-btn-run');
        if (recallInterval) {
            // Stop current run
            clearInterval(recallInterval);
            recallInterval = null;
            runBtn.textContent = 'Run Recall';
            setHopfieldStatus('Recall paused.');
            return;
        }

        hopNet.setState(Array.from(gridState));
        runBtn.textContent = 'Stop Recall';
        setHopfieldStatus('Running asynchronous updates...');

        let stepsCount = 0;
        recallInterval = setInterval(() => {
            const changed = hopNet.recallStep();
            gridState = new Int8Array(hopNet.getState());
            drawHopfield();
            stepsCount++;

            if (!changed || stepsCount >= 15) {
                // Stabilized or hit loop limit
                clearInterval(recallInterval);
                recallInterval = null;
                runBtn.textContent = 'Run Recall';
                if (!changed) {
                    setHopfieldStatus(`Converged in ${stepsCount} cycles.`);
                } else {
                    setHopfieldStatus('Stopped after max iterations.');
                }
            }
        }, 80);
    });

    // Letter presets drawing helper
    function drawPreset(presetMask) {
        gridState.fill(-1);
        for (let i = 0; i < 100; i++) {
            if (presetMask[i] === 1) {
                gridState[i] = 1;
            }
        }
        drawHopfield();
        setHopfieldStatus('Preset loaded onto grid.');
    }

    // Letter presets data grids (10x10)
    // 0 represents inactive, 1 represents active
    const presetA = [
        0,0,0,0,1,1,0,0,0,0,
        0,0,0,1,0,0,1,0,0,0,
        0,0,0,1,0,0,1,0,0,0,
        0,0,1,0,0,0,0,1,0,0,
        0,0,1,1,1,1,1,1,0,0,
        0,1,0,0,0,0,0,0,1,0,
        0,1,0,0,0,0,0,0,1,0,
        0,1,0,0,0,0,0,0,1,0,
        1,0,0,0,0,0,0,0,0,1,
        1,0,0,0,0,0,0,0,0,1
    ];

    const presetH = [
        1,0,0,0,0,0,0,0,0,1,
        1,0,0,0,0,0,0,0,0,1,
        1,0,0,0,0,0,0,0,0,1,
        1,0,0,0,0,0,0,0,0,1,
        1,1,1,1,1,1,1,1,1,1,
        1,0,0,0,0,0,0,0,0,1,
        1,0,0,0,0,0,0,0,0,1,
        1,0,0,0,0,0,0,0,0,1,
        1,0,0,0,0,0,0,0,0,1,
        1,0,0,0,0,0,0,0,0,1
    ];

    const presetCross = [
        0,0,0,0,1,1,0,0,0,0,
        0,0,0,0,1,1,0,0,0,0,
        0,0,0,0,1,1,0,0,0,0,
        0,0,0,0,1,1,0,0,0,0,
        1,1,1,1,1,1,1,1,1,1,
        1,1,1,1,1,1,1,1,1,1,
        0,0,0,0,1,1,0,0,0,0,
        0,0,0,0,1,1,0,0,0,0,
        0,0,0,0,1,1,0,0,0,0,
        0,0,0,0,1,1,0,0,0,0
    ];

    const presetFrame = [
        1,1,1,1,1,1,1,1,1,1,
        1,0,0,0,0,0,0,0,0,1,
        1,0,0,0,0,0,0,0,0,1,
        1,0,0,0,0,0,0,0,0,1,
        1,0,0,0,0,0,0,0,0,1,
        1,0,0,0,0,0,0,0,0,1,
        1,0,0,0,0,0,0,0,0,1,
        1,0,0,0,0,0,0,0,0,1,
        1,0,0,0,0,0,0,0,0,1,
        1,1,1,1,1,1,1,1,1,1
    ];

    document.getElementById('hop-preset-a').addEventListener('click', () => drawPreset(presetA));
    document.getElementById('hop-preset-h').addEventListener('click', () => drawPreset(presetH));
    document.getElementById('hop-preset-cross').addEventListener('click', () => drawPreset(presetCross));
    document.getElementById('hop-preset-frame').addEventListener('click', () => drawPreset(presetFrame));

    // ============================================================================
    // INITIALIZATION RUNS
    // ============================================================================
    // Run both simulations on boot to fill charts
    runLIFSimulation();
    runHHSimulation();
    
    // Draw initial empty Hopfield grid
    drawHopfield();

    // Log welcome info to user developer console
    console.log("%cΨ Computational Neuroscience Playground loaded!", "color:#00f2fe; font-size:16px; font-weight:bold;");
    console.log("Feel free to inspect and modify instances of classes:");
    console.log("- LIFSimulator is configured via globally accessible: 'lifSim'");
    console.log("- HHSimulator is configured via globally accessible: 'hhSim'");
    console.log("- HopfieldNetwork is configured via globally accessible: 'hopNet'");

    // Expose objects to window for interactive exploring (as suggested in Tip)
    window.lifSim = lifSim;
    window.hhSim = hhSim;
    window.hopNet = hopNet;
});
