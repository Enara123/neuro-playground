# Plan for round 1: the neuron loop

Status: draft, waiting for Siluni's approval.
Every step is one small change and one commit, on the branch `redesign/neuron-loop`. main is untouched until the end.

## Scope decision
The site becomes one page about the neuron loop, built on the existing integrate-and-fire simulation.
The Hodgkin-Huxley and Hopfield pages are removed from the navigation, but their code stays in the repo so a later round can bring them back.

## Steps
0. **Setup.** Add an AGENTS.md instruction file, docs/BRIEF.md, docs/references.md and LOG.md. Pin the Chart.js version (it is currently unpinned, so it could break without warning).
1. **Component standard.** components.js and shared CSS for: QuestionBox, HintBox, ExplanationBox, SliderControl, and a chart factory with one shared style. Each is a small function that returns DOM, with no framework.
2. **Strip the page down.** (done) Then **2b. Intro** (added 12 Dec): "Introduction to Computational Neuroscience" heading, a friendly intro, and three stop cards (mockup A chosen from 3 rough versions).
   Original step 2: One page with the heading "What makes a neuron fire?", the old tabs hidden, and the Welcome text folded into a two-line intro.
3. **Animated neuron** (feedback 12 Dec: too fast, not interactive enough. To be reworked with step 4) (changed by Siluni on 12 Dec, replacing the loop diagram). A live picture of one neuron: signals travel in and fill it, the level leaks away, and when it crosses the tipping point it flashes, fires a pulse to the next neuron, and resets. It is driven by the real simulation in slow motion. This is the "understand at a glance" piece.
4. **"Send a signal" button.** Each tap adds a small input. Tap slowly and the charge leaks away; tap fast and it reaches the threshold and fires. This is the "play within 10 seconds" piece.
5. **Live chart.** Labels drawn directly on the chart ("threshold", "fire!", "reset"), plus a spikes counter.
6. **Input-strength slider and hints.** One slider for constant input, a "spikes per second" readout, and 2 or 3 hint boxes with small experiments.
7. **Explanations.** One metaphor (a leaky bucket), and a glossary for the 3 new words: signal, threshold, fire.
8. **"Go deeper" (collapsed).** The other sliders, the equation with each symbol explained, units, and the DevTools tip.
9. **Check.** Fact-check every claim against Neuronal Dynamics ch. 1, run a fresh-session review against the brief, check on mobile, and have one friend test it.
10. **README.** Rewrite it, including "My Role & What I Learned" taken from LOG.md. Then merge to main, which deploys the site.

## Assumptions (tell me if any are wrong)
- Keep the current dark visual style.
- It must work on a phone as well as on desktop.
- English only.
