# Fact-check, 15 Dec 2026

Every sentence a visitor can read (intro, three stops, missions, hints, endings: about 90) was checked
against the simulations in `simulations.js` and the sources in `docs/references.md`.
Behaviour claims ("one tap never fires", "every fire is the same height") were tested by running the models in scripts.

## Fixed

| Where | Was | Now | Why |
|---|---|---|---|
| Intro | "It all happens in tiny cells called neurons." | "It starts with tiny cells called neurons." | Overclaim: other cells (e.g. glia) matter too. |
| Stop 1 ending | "Every neuron runs this same loop." | "Most neurons in your brain run a loop like this." | Overclaim: some neurons don't fire spikes at all. |
| Stop 2 heading | "slow it down about 1,000 times" | "thousands of times" | Measured: the sequence plays the fire 1,100× to 5,500× slower depending on the step. |
| Stop 2, step 5 | "Until the jams clear, it can't fire again." | "…it's very hard to fire again." | Only true at first (absolute refractory period); later a big enough push can fire it (relative refractory period). |
| Stop 2, mission 4 | "so pain signals can't fire" | "so pain signals can't get through" | Local anaesthetics block sodium channels along the nerve, stopping signals from travelling. |
| Stop 2 ending | "Hodgkin and Huxley worked them [the channels] out in 1952" | "worked out how they behave in 1952 … long before anyone could see the doors themselves" | They measured currents and described gates mathematically; the channel proteins were only seen decades later. |
| Stop 3, step 2 | "neurons that fire together get linked (green); lit and dark ones get 'stay apart' (red)" | "pairs that match (both lit, or both dark) get a stick-together link (green); mixed pairs get stay-apart (red)" | In the Hopfield rule, two dark neurons are linked positively too. |
| Stop 3 vote counts | counted links | weighted by link strength | With several memories stored, plain counts could disagree with what the neuron then did. |
| Stop 3, mission 2 | "That's why a smell or a few notes can bring back a whole memory." | "It's one idea for how…" | Pattern completion is a model of recall, not a proven explanation. |
| Stop 3, mission 3 | "slides back to whichever memory it's closest to" | "usually slides back to…" | It can also land in a mixed state. |

## Checked and kept (deliberate simplifications)

- **"Each signal adds a little."** Real neurons also get signals that lower the level (inhibition). Left out to keep Stop 1 to one idea.
- **"Tipping point" as a line.** The integrate-and-fire model has a fixed threshold; in Hodgkin–Huxley it is only approximate. The Stop 2 graph draws it as a soft band.
- **"Two kinds of doors."** Real neurons have many channel types; the Hodgkin–Huxley model (which Stop 2 is based on) uses sodium, potassium and a leak.
- **Level = charge.** The membrane potential is proportional to the charge stored on the membrane, so "how much charge it holds" is fair.
- **Dates and prizes.** Hodgkin–Huxley 1952, Nobel Prize in Physiology or Medicine 1963 (shared with Eccles); Hopfield 1982, Nobel Prize in Physics 2024 (shared with Hinton).
- **Behaviour claims, all re-run:** Stop 1: same-size fires, faster input → more fires, reset below rest. Stop 2: one small tap never fires, two quick taps do, peaks stay ~40 mV however hard you push, no second fire for ~15 ms after the first with the same push, blocked in-doors → no fire. Stop 3: heart survives a quarter of its squares wrong, heart + smiley + note are recalled together, all six pictures overload it.
