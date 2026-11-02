# 🧠 NeuroPlayground

An interactive computational neuroscience playground built as a personal project to explore how **AI agents** work — specifically Google DeepMind's **Gemini** — by pairing it with a genuine curiosity in computational neuroscience.

## 🧪 The Experiment

This project was not just about neuroscience. It was about **understanding how an AI coding agent reasons, plans, and builds software** when given a high-level goal rather than specific instructions.

The prompt was simple: *"I'm interested in learning computational neuroscience. I come from a software engineering background. What are some simple projects I can do?"*

From that single question, Gemini proposed a learning roadmap, designed an architecture, generated all the code, added beginner explanations, and even published this repository — with minimal manual input.

## 🎯 The Problem It Solves

Computational neuroscience sits at the intersection of biology, physics, and mathematics. For a curious beginner, the subject can feel intimidating fast — dense equations, unfamiliar terminology, and a lack of hands-on tools to build intuition.

**NeuroPlayground aims to fix that** by:

- Replacing jargon with plain-English analogies (especially for software engineers)
- Making every model *interactive* — tweak a parameter and see the effect instantly
- Annotating every chart so you always know what you're looking at
- Providing guided experiments so you know where to start

## 🔬 What's Inside

Three classic models, each building on the last:

### 1. Leaky Integrate-and-Fire (LIF) Neuron
The "Hello World" of computational neuroscience. A neuron is modelled as an RC electrical circuit — incoming current charges a capacitor (the membrane), and when voltage hits a threshold, the neuron fires a spike and resets. Simple, fast, and foundational.

**Key insight:** The *rate* of spikes encodes signal intensity. More input → more spikes per second.

### 2. Hodgkin-Huxley Model
The Nobel Prize-winning biophysical model. Instead of a manual reset, this model simulates the actual sodium (Na⁺) and potassium (K⁺) ion channel gates that generate and terminate spikes automatically. Four coupled differential equations, solved in real time.

**Key insight:** A spike is a self-resetting cascade — sodium channels open to drive the spike up, then potassium channels open to pull it back down.

### 3. Hopfield Network (Associative Memory)
A recurrent neural network that stores binary patterns using Hebbian learning. Feed it a corrupted or incomplete pattern and it iteratively reconstructs the original — just like human associative memory.

**Key insight:** Memory lives in the *weights* between neurons, not in any single neuron. Recall is an energy minimisation process.

## 🚀 Running Locally

No build step needed. Just open `index.html` in any modern browser.

```bash
# Or serve it with any static file server, e.g.:
npx serve .
```

Then visit [http://localhost:3000](http://localhost:3000).

## 🛠️ Tech Stack

- **HTML / CSS / Vanilla JS** — no frameworks, no build tools
- **[Chart.js](https://www.chartjs.org/)** (via CDN) — for real-time interactive plots
- **Euler integration** — for solving the differential equations in the browser

The simulation engines (`LIFSimulator`, `HHSimulator`, `HopfieldNetwork`) are also exposed on the browser `window` object, so you can open DevTools and run your own experiments directly in the console.

## 📁 Project Structure

```
neuro-playground/
├── index.html       # Layout, tabs, controls, and chart containers
├── style.css        # Dark glassmorphic theme and component styles
├── simulations.js   # Mathematical simulation engines (LIF, HH, Hopfield)
└── ui.js            # Event bindings, Chart.js visualisations, canvas grid
```

## 💡 Acknowledgements

This project was fully designed and coded by **[Gemini (Google DeepMind)](https://deepmind.google/)**, an AI coding agent, in response to a conversational prompt. The human's role was to provide direction, review plans, and give feedback on the output.

It serves as a real-world example of what AI-assisted learning and development looks like today.

---

*Made with curiosity. Powered by AI.*
