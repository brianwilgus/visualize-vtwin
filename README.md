# How a V-Twin Engine Works

An interactive 3D lesson that cuts a motorcycle V-twin open and shows how two pistons turn one crankshaft, why the beat is uneven, and why a wider V shakes less.

**[Open the lesson](https://brianwilgus.github.io/visualize-vtwin/)**

It has seven narrated steps, sliders for the V angle and engine speed, and presets such as a dead rear spark plug and a 45° and 90° engine side by side. The whole lesson is one HTML file that also works offline.

## Made with the Visualize skill

This lesson was made in Claude Code with [Visualize](https://github.com/Aaryan1524/Visualize) (version 5.0.0, MIT license), an open-source skill by Aaryan for AI coding agents.

Visualize turns a question into an offline page with a model you can explore and a guided explanation. It asks the agent to find sources before drawing anything, to tie each claim to a source passage or a calculation, and to check the finished page. Its tools supply the page, the 3D parts and the narration voice. The engine scene and the lesson text in this repository were written by Claude for this topic.

## The prompt

```text
/visualize show me how a V Twin motorcycle engine works
```

Follow-up requests asked for fixes and further reviews, and for publishing the page.

## Evidence

All sources were accessed on 29 December 2026. The lesson's **Evidence** panel links each claim to its passage.

| # | Source | What it supports |
|---|---|---|
| 1 | [Four Stroke Cycle Engines](https://courses.washington.edu/engr100/Section_Wei/engine/UofWindsorManual/Four%20Stroke%20Cycle%20Engines.htm). Small-engine manual hosted by a University of Washington course; the page names no author. | The four strokes in two crank turns, the spark, how burning gas drives the crank, what the valves do, and real spark and intake timing |
| 2 | [US 6,209,502 B1](https://patents.google.com/patent/US6209502B1/en). *Intake manifold with multiple stage ram induction.* Background section. | A 45° V-twin's pushes come 315° and then 405° apart |
| 3 | [US 6,945,201 B2](https://patents.google.com/patent/US6945201B2/en). *Positive crankcase ventilation in an engine having a cyclically varying crankcase volume.* Description, on firing every 360°. | With one shared pin, 270° and 450° at a 90° V, and 300° and 420° at 60°; that a 90° twin can be balanced |
| 4 | [US 6,164,159 A](https://patents.google.com/patent/US6164159A/en). *Motorcycle flywheel assembly.* Description of figure 1. | A forked rod and a blade rod sharing one crankpin |
| 5 | [US 8,495,977 B2](https://patents.google.com/patent/US8495977B2/en). *Intake and exhaust apparatus for four-stroke internal-combustion engine.* Description of figures 3 and 4. | A camshaft turning once for every two crank turns |

The "leftover shake" figures are the lesson's own calculation, not a sourced number. For two equal pistons on one pin with the best counterweight, the main shake left is the cosine of the V angle: 71% of one piston's at 45°, 50% at 60°, 26% at 75° and 0% at 90°.

## Limits

- Proportions are simplified and match no particular motorcycle. The lesson shows sparks exactly at the top of the stroke and leaves out smaller, faster shakes.
- On the last step, the red arrow shows the shake as a share of one piston's force **at the current speed**. It doesn't grow at 3,000 rpm, even though the shake itself is nine times stronger than at 1,000 rpm. The page doesn't explain this yet, and the last AI facts review failed the lesson on that point.
- The reviews were done by AI agents. No human expert has checked the lesson.

## Files

- `v-twin-engine/v-twin-engine.html`: the finished lesson
- `v-twin-engine/v-twin-engine.spec.json`: the text, model, claims and sources
- `v-twin-engine/v-twin-engine.scene.mjs`: the 3D engine
- `v-twin-engine/v-twin-engine.scene.test.mjs`: tests for the engine's motion and geometry
- `v-twin-engine/v-twin-engine.voice.json`: the recorded computer-generated narration
- `THIRD_PARTY_NOTICES.txt`: licenses for the software and fonts inside the page
