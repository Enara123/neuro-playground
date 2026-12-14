# NeuroPlayground: rules for AI agents

Read docs/BRIEF.md and docs/PLAN.md before changing anything.

## Audience
Complete beginners: no maths, biology or physics. Every new word gets a plain-English explanation the first time it appears.

## Content
- The site teaches one thing: the neuron loop (rest, collect, leak, threshold, fire, reset).
- One metaphor everywhere: a leaky bucket. Don't add other analogies.
- Every scientific claim must agree with docs/references.md. If you're not sure, say so instead of guessing.
- Symbols, units and equations go only in the collapsed "Go deeper" section.

## Code
- Vanilla HTML/CSS/JS + Chart.js (pinned version). No build step, no new dependencies.
- Reuse the shared components (question box, hint box, explanation box, slider control, chart factory). Don't copy and paste markup or chart setup.
- Keep simulations.js free of DOM code.

## Workflow
- One small step from PLAN.md at a time. Stop after each step so a human can check and commit it.
- Open the page and check the change before calling it done.
- Add one line to LOG.md per step: what was asked, what was done, and anything you were unsure of.
