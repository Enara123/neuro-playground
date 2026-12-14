# NeuroPlayground: brief for round 1 ("The neuron loop")

Written by Siluni, 12 Dec 2026.

## Site goal (updated 12 Dec)
The site is a friendly "Introduction to Computational Neuroscience": a guided tour through a few classic models (stop 1: one neuron firing; stop 2: what a spike is made of; stop 3: how neurons remember), with no jargon. The intro presents all three stops. **This round builds only the intro and stop 1**; stops 2 and 3 are shown as "coming soon".

## Goal for stop 1
A visitor understands the simple loop a neuron runs through, from start to finish:
rest, collect incoming signals (which slowly leak away), reach the threshold, fire, reset, and back to rest.

## Audience
Complete beginners. Assume no knowledge of computational neuroscience, maths, biology or physics.

## Done criteria
1. A first-time visitor understands what the site is about within 10 seconds.
2. Within 10 seconds of playing with it, they see how the loop works, without reading anything first.
3. After 3 to 5 minutes they can answer basic questions: what is the loop, what happens inside it, and when does a neuron fire?

## Constraints
- Simple tech stack: vanilla HTML/CSS/JS + Chart.js, no build step, deployed on Vercel.
- One standard, reusable component for each of: charts, question boxes, hint boxes, chart controls and explanations (DRY).

## Non-goals
- Building stops 2 and 3 (Hodgkin-Huxley, Hopfield) in this round.
- Over-engineered design or interactions.

## References
- Gerstner, Kistler, Naud & Paninski, *Neuronal Dynamics*, chapter 1 (https://neuronaldynamics.epfl.ch/). Used to fact-check claims, not shown to readers.
