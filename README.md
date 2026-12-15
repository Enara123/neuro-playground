# 🧠 NeuroPlayground

**A hands-on, jargon-free introduction to computational neuroscience.** Watch a neuron fire, zoom inside a single spike, and see how a team of neurons remembers, then try each one yourself.

**▶ Live demo: [neuro-playground.vercel.app](https://neuro-playground.vercel.app)**

It's also an experiment in **directing an AI coding agent**. I built it twice: first with a one-line prompt, then with a brief, sketches, small reviewed steps and a fact-check. The difference between the two versions is what I learned.

---

## The tour

No maths, biology or physics needed. Each stop teaches one idea: first you watch it in slow motion, then you play with it in short missions.

1. **When does a neuron fire?** Be the incoming signals: tap to fill a neuron, watch it leak, make it fire. *(Leaky integrate-and-fire)*
2. **What is a "fire" made of?** Watch the tiny "doors" in the cell wall open, jam and close, then block them like a dentist's anaesthetic. *(Hodgkin–Huxley, Nobel Prize 1963)*
3. **How do neurons remember?** Smudge a picture and watch 64 neurons vote it back into a memory, then overload them. *(Hopfield network, Nobel Prize 2024)*

Every animation and mission runs on the real model, not a canned animation, and every claim on the page was fact-checked ([docs/FACTCHECK.md](docs/FACTCHECK.md)).

## Two versions, two ways of working with an agent

**Version 1 (Gemini / Antigravity, one prompt).** I asked: *"I'm interested in computational neuroscience. What simple projects can I do?"* and let the agent design and build everything. It worked, but it was rough: three disconnected tabs of sliders and charts, jargon on every screen, and a review later found four scientifically wrong or misleading explanations. That version is still here: [classic/](classic/index.html).

**Version 2 (Claude, directed).** I treated the agent like a capable colleague who needs a clear brief:

1. **Brief first.** I wrote down the audience (complete beginners), what "done" means (understand the site in 10 seconds, explain the loop after 5 minutes) and what's out of scope ([docs/BRIEF.md](docs/BRIEF.md)).
2. **Sketches before code.** For each section I asked for 2–3 rough options, picked one and changed it before anything was built ([mockups/](mockups/)).
3. **Small steps, each reviewed.** One feature per step, checked in the browser by me, with my feedback driving the next step ("too fast", "too much text", "this chart doesn't explain anything").
4. **Verify, don't trust.** Every mission claim was tested against the simulation, and the text was fact-checked against a textbook. Ten sentences were corrected.
5. **Keep a record.** [LOG.md](LOG.md) has every step: what I asked, what the agent did, and what I decided.

## My role

- **I owned:** the goal and audience, the teaching approach (watch first, then play; one idea per stop; no jargon until the end), every design decision and change of direction, reviewing each step, and deciding when it was good enough to ship.
- **The agent owned:** writing the code, proposing sketches and options, running the simulations to check claims, and the first draft of the fact-check.

## What I learned

- **About agents:** a vague prompt gets you a plausible-looking but shallow result. A brief with an audience and "done" criteria, plus small reviewed steps, gets you something you'd actually ship.
- **About verification:** the agent's first explanations sounded confident and were sometimes wrong. Checking against the model and a textbook is not optional.
- **About teaching:** if a visual needs a paragraph to explain it, the visual is wrong. Cutting text made the site clearer every time.

## Run it locally

No build step. Open `index.html` in a browser, or serve the folder:

```bash
npx serve .
```

Built with plain HTML, CSS and JavaScript (canvas and SVG), no frameworks. Curious? The models are on `window` (`neuron`, `hhNeuron`, `memoryNet`), so you can poke them from DevTools.

## Sources

Gerstner, Kistler, Naud & Paninski, *[Neuronal Dynamics](https://neuronaldynamics.epfl.ch/)* (chapters 1, 2 and 17), Hodgkin & Huxley (1952) and Hopfield (1982). Full list in [docs/references.md](docs/references.md).
