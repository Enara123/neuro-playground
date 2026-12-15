/**
 * Computational Neuroscience Playground
 * Simulation mathematical engines (LIF, Hodgkin-Huxley, Hopfield Network)
 */

// ============================================================================
// 1. LEAKY INTEGRATE-AND-FIRE (LIF) NEURON MODEL
// ============================================================================
class LIFSimulator {
    constructor() {
        // Default parameters
        this.params = {
            v_rest: -70.0,    // Resting membrane potential (mV)
            v_th: -50.0,      // Threshold potential (mV)
            v_reset: -75.0,   // Reset potential (mV)
            r_m: 10.0,        // Membrane resistance (MOhms)
            c_m: 1.0,         // Membrane capacitance (nF) -> tau = 10 ms
            t_ref: 2.0,       // Refractory period (ms)
        };
    }

    /**
     * Run the LIF simulation
     * @param {number} tMax Total simulation time (ms)
     * @param {number} dt Time step (ms)
     * @param {function} currentFn Callback to get input current (nA) at time t
     */
    run(tMax = 100, dt = 0.1, currentFn = (t) => 2.5) {
        const times = [];
        const voltages = [];
        const currents = [];
        const spikes = [];

        let v = this.params.v_rest;
        let lastSpikeTime = -Infinity;
        const tau_m = this.params.r_m * this.params.c_m; // in ms

        const steps = Math.floor(tMax / dt);

        for (let step = 0; step <= steps; step++) {
            const t = step * dt;
            const I = currentFn(t);

            times.push(t);
            currents.push(I);

            if (t - lastSpikeTime < this.params.t_ref) {
                // In refractory period: clamp voltage to reset potential
                v = this.params.v_reset;
                voltages.push(v);
            } else {
                // Euler integration step
                // dV/dt = (-(V - V_rest) + R_m * I) / tau_m
                const dv = (-(v - this.params.v_rest) + this.params.r_m * I) / tau_m;
                v += dv * dt;

                // Threshold check
                if (v >= this.params.v_th) {
                    // Spiked! Record spike, reset voltage, and draw peak line
                    spikes.push(t);
                    voltages.push(30.0); // Visual height of the action potential
                    v = this.params.v_reset;
                    lastSpikeTime = t;
                } else {
                    voltages.push(v);
                }
            }
        }

        return { times, voltages, currents, spikes };
    }

    // ------------------------------------------------------------------
    // Live, step-by-step mode (used by the animated neuron)
    // ------------------------------------------------------------------

    /** Put the neuron back at rest. */
    reset() {
        this.v = this.params.v_rest;
        this.refractoryLeft = 0;
    }

    /**
     * Advance the neuron by one time step.
     * @param {number} dt    Time step (ms)
     * @param {number} I     Steady input current during this step (nA)
     * @param {number} kick  Instant voltage jump from signals arriving this step (mV)
     * @returns {boolean}    true if the neuron fired during this step
     */
    step(dt, I = 0, kick = 0) {
        if (this.v === undefined) this.reset();
        const p = this.params;

        if (this.refractoryLeft > 0) {
            // Just fired: briefly ignores input while it recovers
            this.refractoryLeft -= dt;
            this.v = p.v_reset;
            return false;
        }

        // Same equation as run(): leak back towards rest, plus input
        const tau_m = p.r_m * p.c_m;
        this.v += ((-(this.v - p.v_rest) + p.r_m * I) / tau_m) * dt + kick;

        if (this.v >= p.v_th) {
            this.v = p.v_reset;
            this.refractoryLeft = p.t_ref;
            return true;
        }
        return false;
    }
}

// ============================================================================
// 2. HODGKIN-HUXLEY (HH) BIOPHYSICAL NEURON MODEL
// ============================================================================
class HHSimulator {
    constructor() {
        // Classical parameters from Hodgkin & Huxley 1952
        this.params = {
            c_m: 1.0,        // Membrane capacitance (uF / cm^2)
            g_na: 120.0,     // Max Sodium conductance (mS / cm^2)
            g_k: 36.0,       // Max Potassium conductance (mS / cm^2)
            g_l: 0.3,        // Leak conductance (mS / cm^2)
            e_na: 50.0,      // Sodium reversal potential (mV)
            e_k: -77.0,      // Potassium reversal potential (mV)
            e_l: -54.4,      // Leak reversal potential (mV)
            v_init: -65.0,   // Initial membrane potential (mV)
        };
    }

    // Rate functions for gating variables (m, h, n)
    // Resting potential is set at -65 mV
    alphaM(v) {
        const x = v + 40.0;
        if (Math.abs(x) < 1e-6) return 1.0; // Avoid division by zero
        return (0.1 * x) / (1.0 - Math.exp(-x / 10.0));
    }

    betaM(v) {
        return 4.0 * Math.exp(-(v + 65.0) / 18.0);
    }

    alphaH(v) {
        return 0.07 * Math.exp(-(v + 65.0) / 20.0);
    }

    betaH(v) {
        return 1.0 / (1.0 + Math.exp(-(v + 35.0) / 10.0));
    }

    alphaN(v) {
        const x = v + 55.0;
        if (Math.abs(x) < 1e-6) return 0.1; // Avoid division by zero
        return (0.01 * x) / (1.0 - Math.exp(-x / 10.0));
    }

    betaN(v) {
        return 0.125 * Math.exp(-(v + 65.0) / 80.0);
    }

    /**
     * Run the HH simulation
     * @param {number} tMax Total simulation time (ms)
     * @param {number} dt Time step (ms, typically very small e.g. 0.01 or 0.02 ms for stability)
     * @param {function} currentFn Callback to get input current (uA / cm^2) at time t
     */
    run(tMax = 100, dt = 0.02, currentFn = (t) => 10.0) {
        const times = [];
        const voltages = [];
        const currents = [];
        const mVars = [];
        const hVars = [];
        const nVars = [];
        
        let v = this.params.v_init;
        
        // Initial steady-state values for m, h, n
        let m = this.alphaM(v) / (this.alphaM(v) + this.betaM(v));
        let h = this.alphaH(v) / (this.alphaH(v) + this.betaH(v));
        let n = this.alphaN(v) / (this.alphaN(v) + this.betaN(v));

        const steps = Math.floor(tMax / dt);

        for (let step = 0; step <= steps; step++) {
            const t = step * dt;
            const I = currentFn(t);

            times.push(t);
            voltages.push(v);
            currents.push(I);
            mVars.push(m);
            hVars.push(h);
            nVars.push(n);

            // Gating variable rates
            const am = this.alphaM(v);
            const bm = this.betaM(v);
            const ah = this.alphaH(v);
            const bh = this.betaH(v);
            const an = this.alphaN(v);
            const bn = this.betaN(v);

            // Euler integration for m, h, n
            m += (am * (1.0 - m) - bm * m) * dt;
            h += (ah * (1.0 - h) - bh * h) * dt;
            n += (an * (1.0 - n) - bn * n) * dt;

            // Currents through channels
            const I_Na = this.params.g_na * Math.pow(m, 3) * h * (v - this.params.e_na);
            const I_K = this.params.g_k * Math.pow(n, 4) * (v - this.params.e_k);
            const I_L = this.params.g_l * (v - this.params.e_l);

            // Euler integration for membrane potential V
            // dV/dt = (I_inj - I_Na - I_K - I_L) / C_m
            const dv = (I - I_Na - I_K - I_L) / this.params.c_m;
            v += dv * dt;
        }

        return { times, voltages, currents, mVars, hVars, nVars };
    }

    // ------------------------------------------------------------------
    // Live, step-by-step mode (used by Stop 2)
    // ------------------------------------------------------------------

    /** Put the neuron back at rest, with every gate at its resting value. */
    reset() {
        const v = this.params.v_init;
        this.v = v;
        this.m = this.alphaM(v) / (this.alphaM(v) + this.betaM(v));
        this.h = this.alphaH(v) / (this.alphaH(v) + this.betaH(v));
        this.n = this.alphaN(v) / (this.alphaN(v) + this.betaN(v));
    }

    /**
     * Advance the neuron by one time step (same equations as run()).
     * @param {number} dt  Time step (ms); keep it at 0.02 or smaller
     * @param {number} I   Input current during this step (uA / cm^2)
     * @returns {boolean}  true if the voltage crossed 0 mV upwards (a spike) during this step
     */
    step(dt = 0.01, I = 0) {
        if (this.v === undefined) this.reset();
        const p = this.params;
        const v = this.v;
        this.m += (this.alphaM(v) * (1 - this.m) - this.betaM(v) * this.m) * dt;
        this.h += (this.alphaH(v) * (1 - this.h) - this.betaH(v) * this.h) * dt;
        this.n += (this.alphaN(v) * (1 - this.n) - this.betaN(v) * this.n) * dt;
        const I_Na = p.g_na * this.m ** 3 * this.h * (v - p.e_na);
        const I_K = p.g_k * this.n ** 4 * (v - p.e_k);
        const I_L = p.g_l * (v - p.e_l);
        this.iNa = I_Na;
        this.iK = I_K;
        this.v = v + ((I - I_Na - I_K - I_L) / p.c_m) * dt;
        return v < 0 && this.v >= 0;
    }
}

// ============================================================================
// 3. HOPFIELD NETWORK MODEL
// ============================================================================
class HopfieldNetwork {
    /**
     * @param {number} size Width/Height of the 2D grid (total neurons = size^2)
     */
    constructor(size = 10) {
        this.size = size;
        this.N = size * size;
        
        // Weight matrix N x N
        this.weights = Array.from({ length: this.N }, () => new Float32Array(this.N));
        
        // Current state vector (+1 or -1)
        this.state = new Int8Array(this.N).fill(-1);
    }

    /**
     * Set the network current state
     * @param {Array<number>} stateArr Array of size N, values should be +1 or -1
     */
    setState(stateArr) {
        for (let i = 0; i < this.N; i++) {
            this.state[i] = stateArr[i] >= 0 ? 1 : -1;
        }
    }

    /**
     * Get the current state vector
     */
    getState() {
        return Array.from(this.state);
    }

    /**
     * Train the network using Hebbian Learning
     * @param {Array<Array<number>>} patterns Array of patterns (each pattern is array of length N)
     */
    train(patterns) {
        // Clear weights
        for (let i = 0; i < this.N; i++) {
            this.weights[i].fill(0);
        }

        if (patterns.length === 0) return;

        // Apply Hebbian rule: W_ij = (1 / N) * sum_u (x_i^u * x_j^u)
        const scale = 1.0 / this.N;
        for (let i = 0; i < this.N; i++) {
            for (let j = 0; j < this.N; j++) {
                if (i === j) continue; // No self-connections
                
                let sum = 0;
                for (let u = 0; u < patterns.length; u++) {
                    const pi = patterns[u][i] >= 0 ? 1 : -1;
                    const pj = patterns[u][j] >= 0 ? 1 : -1;
                    sum += pi * pj;
                }
                this.weights[i][j] = sum * scale;
            }
        }
    }

    /**
     * Perform one step of asynchronous update
     * Selects neurons in a random order and updates them.
     * @returns {boolean} True if any state changed, False if reached stability
     */
    recallStep() {
        // Create a shuffled list of indices
        const indices = Array.from({ length: this.N }, (_, i) => i);
        for (let i = indices.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [indices[i], indices[j]] = [indices[j], indices[i]];
        }

        let changed = false;

        for (let idx = 0; idx < indices.length; idx++) {
            const i = indices[idx];
            
            // Calculate input to neuron i: h_i = sum_j (W_ij * s_j)
            let activation = 0;
            for (let j = 0; j < this.N; j++) {
                activation += this.weights[i][j] * this.state[j];
            }

            // Target state: sign(activation)
            // If activation is exactly 0, keep current state
            let newState = this.state[i];
            if (activation > 0) {
                newState = 1;
            } else if (activation < 0) {
                newState = -1;
            }

            if (newState !== this.state[i]) {
                this.state[i] = newState;
                changed = true;
            }
        }

        return changed;
    }

    // ------------------------------------------------------------------
    // One neuron at a time (used by Stop 3, so the visitor can watch each vote)
    // ------------------------------------------------------------------

    /**
     * Let neuron i check its links and go with the vote.
     * @param {number} i  Neuron index
     * @returns {{changed: boolean, yes: number, no: number}}
     *   yes / no: the vote, as a number of linked neurons. Links have different strengths, so the
     *   counts are weighted: yes / (yes + no) is the share of the total push towards firing.
     */
    updateNeuron(i) {
        let activation = 0, pos = 0, neg = 0, linked = 0;
        for (let j = 0; j < this.N; j++) {
            const push = this.weights[i][j] * this.state[j];
            activation += push;
            if (Math.abs(this.weights[i][j]) > 1e-9) linked++;
            if (push > 0) pos += push; else neg -= push;
        }
        let yes = pos + neg > 0 ? Math.round(linked * pos / (pos + neg)) : 0;
        if (activation > 0 && yes <= linked / 2) yes = Math.floor(linked / 2) + 1; // keep the shown vote in line with the result
        if (activation < 0 && yes >= linked / 2) yes = Math.ceil(linked / 2) - 1;
        const no = linked - yes;
        const before = this.state[i];
        if (activation > 0) this.state[i] = 1;
        else if (activation < 0) this.state[i] = -1;
        return { changed: this.state[i] !== before, yes, no };
    }
}
