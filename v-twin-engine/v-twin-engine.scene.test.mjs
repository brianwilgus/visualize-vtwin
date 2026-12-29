import { test } from "node:test";
import assert from "node:assert/strict";
import { mountScene } from "../../../../.agents/skills/visualize/test/fixtures/scene.mjs";
import { cylinderAt, deckOutlines, leftover, mount } from "./v-twin-engine.scene.mjs";

test("each piston is highest at its spark, and the rods both end on one crankpin", () => {
  for (const vee of [45, 60, 75, 90]) for (let phase = 0; phase < 720; phase += 5) {
    const a = (vee / 2) * Math.PI / 180, t = (phase + vee / 2) * Math.PI / 180;
    const pin = [0.55 * Math.sin(t), 0.55 * Math.cos(t)];
    for (const [sign, angle] of [[1, phase], [-1, phase - (360 - vee)]]) {
      const c = cylinderAt(angle), wrist = [sign * Math.sin(a) * c.pin, Math.cos(a) * c.pin];
      assert.ok(Math.abs(Math.hypot(wrist[0] - pin[0], wrist[1] - pin[1]) - 2.3) < 1e-9, `rod length at ${vee}, ${phase}, ${sign}`);
    }
  }
  assert.ok(Math.abs(cylinderAt(0).pin - 2.85) < 1e-9 && Math.abs(cylinderAt(180).pin - 1.75) < 1e-9);
});

test("valves are shut for compression and power, and never reach the piston", () => {
  for (let a = 0; a < 720; a++) {
    const c = cylinderAt(a);
    if (c.stroke === "power" || c.stroke === "compression") assert.equal(c.intake + c.exhaust, 0);
    assert.ok(3.4 - Math.max(c.intake, c.exhaust) > c.pin + 0.33 || c.intake + c.exhaust === 0, `clash at ${a}`);
  }
});

test("the leftover shake has a steady size, cos V, and turns against the crank", () => {
  for (const vee of [45, 60, 75, 90]) {
    let last;
    for (let p = 0; p < 360; p += 10) {
      const [x, y] = leftover(p, vee);
      assert.ok(Math.abs(Math.hypot(x, y) - Math.cos(vee * Math.PI / 180)) < 1e-9);
      if (vee < 90 && last) assert.ok(x * last[1] - y * last[0] < 0, "anticlockwise");
      last = [x, y];
    }
  }
});

test("on the page, the crank and cams keep a two to one ratio", () => {
  const { root, update } = mountScene(mount), sim = { rpm: 1000, slowX: 40, shownVDeg: 45, shortWaitDeg: 315, rearSpark: 1, wide: 0 };
  update(sim);
  const crank = root.getObjectByName("part_crankshaft").children[0], cam = root.getObjectByName("part_valves").children[0].children[0].children[2];
  assert.ok(cam.isGroup);
  const a = [crank.rotation.z, cam.rotation.z]; update(sim, 0.5);
  const b = [crank.rotation.z, cam.rotation.z];
  assert.ok(Math.abs((b[0] - a[0]) / (b[1] - a[1]) - 2) < 1e-6 && b[0] < a[0], JSON.stringify([a, b]));
});

test("on the page, a cylinder that never fired pushes out fresh mixture, not burnt gas", () => {
  const colors = (rearSpark) => {
    const { root, update } = mountScene(mount), sim = { rpm: 1000, slowX: 40, shownVDeg: 45, shortWaitDeg: 315, rearSpark, wide: 0 }, seen = {};
    for (let i = 0; i < 260; i++) {
      update(sim, 1 / 30);
      // The two streams of one cylinder: the rear exhaust leaves on the far left, the front one on the far right.
      root.getObjectByName("part_charge").traverse((o) => {
        if (!o.isMesh || o.userData.at !== 0 || !o.parent.visible) return;
        const lean = o.parent.parent.rotation.z, cylinder = Math.abs(lean) < 1e-6 ? "front" : "rear";
        const way = (cylinder === "front" ? 1 : -1) === o.userData.stream ? "out" : "in";
        (seen[cylinder + " " + way] ??= new Set()).add(o.material.color.getHexString());
      });
    }
    return Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, [...v].join()]));
  };
  const fresh = "3f86ea", burnt = "77716b";
  assert.deepEqual(colors(1), { "front out": burnt, "front in": fresh, "rear out": burnt, "rear in": fresh });
  assert.deepEqual(colors(0), { "front out": burnt, "front in": fresh, "rear out": fresh, "rear in": fresh });
});

test("at every V angle, a deck joins each barrel to the crankcase and stays out of both bores", () => {
  for (let vee = 45; vee <= 90; vee += 5) for (const sign of [1, -1]) {
    const a = (vee / 2) * Math.PI / 180, own = ([x, y], s) => [x * Math.cos(a) - s * y * Math.sin(a), y * Math.cos(a) + s * x * Math.sin(a)];
    const [outer, inner] = deckOutlines(a, sign);
    // The barrel's wall runs from 0.62 to 0.7 across, and its foot is 1.74 up. The case wall is 1.6 to 1.72 from the crank.
    const feet = outer.map((p) => own(p, sign)).filter(([, y]) => Math.abs(y - 1.74) < 1e-9).map(([x]) => Math.abs(x));
    assert.ok(Math.min(...feet) < 0.7 && Math.max(...feet) > 0.7, `barrel is not seated at ${vee}`);
    assert.ok(outer.some(([x, y]) => Math.hypot(x, y) > 1.6 && Math.hypot(x, y) < 1.72), `deck misses the case at ${vee}`);
    for (const p of [...outer, ...inner]) for (const s of [1, -1]) {
      const [x, y] = own(p, s);
      assert.ok(Math.abs(x) >= 0.655 - 1e-9 || y < 1.46 - 1e-9 && s !== sign, `deck enters a bore at ${vee}: ${x}, ${y}`);
    }
  }
});
