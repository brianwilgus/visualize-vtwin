// A V-twin cut open along the plane its two pistons move in.
// VERIFIED_ARCHITECTURE
//   Two connecting rods, one forked and one a plain blade, share one crankpin between two flywheels (US6164159A).
//   Shared-pin firing gaps: 45 degrees gives 315 then 405, 60 gives 300 then 420, 90 gives 270 then 450 (US6209502B1, US6945201B2).
//   One cycle is four strokes and two turns, 720 degrees. Each cam turns once for two turns of the crank (US8495977B2).
// Everything is placed from one crank angle, so the pistons, valves, gas and beat cannot drift apart.
import * as THREE from "three";
import { blendFields, buildTissue, createStudioStage, cutRevolve, ellipsoidField, tubeField } from "../../../../.agents/skills/visualize/src/studio/engine-a.ts";

const RAD = Math.PI / 180, CRANK = 0.55, ROD = 2.3, BORE = 0.62, DECK = 3.25, LIFT = 0.14, VALVE_X = 0.32;
const mod = (a, b) => ((a % b) + b) % b;
const STROKES = ["power", "exhaust", "intake", "compression"];

/** One cylinder at `angle` degrees after its own spark. Lengths are in drawing units, measured from the crank. */
export function cylinderAt(angle) {
  const a = mod(angle, 720), c = Math.cos(a * RAD), s = Math.sin(a * RAD);
  const open = (start) => (a > start && a < start + 180 ? LIFT * Math.sin((a - start) * RAD) ** 2 : 0);
  return { angle: a, stroke: STROKES[Math.floor(a / 180)], pin: CRANK * c + Math.sqrt(ROD ** 2 - (CRANK * s) ** 2), pinX: CRANK * s, pinY: CRANK * c, exhaust: open(180), intake: open(360) };
}
/** The crankpin's angle from upright, clockwise, when the front cylinder is `phase` degrees past its spark. */
export const crankAngle = (phase, vee) => phase + vee / 2;
/** Shaking force left after the best counterweight, as a share of one piston's. It turns against the crank. */
export function leftover(phase, vee) {
  const t = crankAngle(phase, vee) * RAD, a = (vee / 2) * RAD, f = Math.cos(t - a), r = Math.cos(t + a);
  return [(f - r) * Math.sin(a) - Math.sin(t), (f + r) * Math.cos(a) - Math.cos(t)];
}

const metal = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.25, side: THREE.DoubleSide, ...more });
const mesh = (parent, geometry, material) => { const m = new THREE.Mesh(geometry, material); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
const rodZ = (r, z0, z1, n = 32) => new THREE.CylinderGeometry(r, r, z1 - z0, n).rotateX(Math.PI / 2).translate(0, 0, (z0 + z1) / 2);
const slab = (shape, z0, z1, curveSegments = 32) => new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments }).translate(0, 0, z0);
const tube = (points, r, n = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n, r, 20);
const upright = (outline) => cutRevolve(outline).rotateZ(Math.PI / 2);
const ringShape = (outer, inner) => { const s = new THREE.Shape(); s.absarc(0, 0, outer, 0, Math.PI * 2); const h = new THREE.Path(); h.absarc(0, 0, inner, 0, Math.PI * 2, true); s.holes.push(h); return s; };

const portPath = (side) => [[side * VALVE_X, 3.44], [side * 0.36, 3.6], [side * 0.62, 3.82], [side * 1.0, 3.88]];
const BARREL_BASE = 1.74;
let headGeometry;
function headPieces() {
  if (headGeometry) return headGeometry;
  const box = (x, y, z) => { const q = [Math.abs(x) - 0.82, Math.abs(y - 3.71) - 0.4, Math.abs(z + 0.1) - 0.72]; return Math.hypot(...q.map((v) => Math.max(v, 0))) + Math.min(Math.max(...q), 0) - 0.05; };
  const port = (side) => tubeField(portPath(side).map(([x, y], i) => [x, y, 0, i ? 0.165 : 0.17]));
  const hollow = blendFields(0.03, ellipsoidField([0, 3.2, 0], [0.6, 0.29, 0.6]), port(1), port(-1));
  headGeometry = Object.values(buildTissue({ solid: box, hollow, min: [-1.02, 3.2, -0.95], max: [1.02, 4.3], cell: 0.04, regions: [{ id: "head", near: () => 0, color: 0xc9ccd1 }] }));
  return headGeometry;
}

function buildCylinder() {
  const g = new THREE.Group(), iron = metal(0x7d8590, { roughness: 0.6 }), alloy = metal(0xc3c7cd), cover = metal(0xdfe2e6, { roughness: 0.25, metalness: 0.5 });
  // Barrel with its cooling fins, turned as one outline.
  const out = [[BARREL_BASE, BORE], [BARREL_BASE, 0.7], [2.12, 0.7]];
  for (let y = 2.16; y < 3.12; y += 0.14) { const tip = Math.min(0.99, y * 0.4); out.push([y, 0.73], [y, tip], [y + 0.055, tip], [y + 0.055, 0.73]); }
  out.push([DECK, 0.73], [DECK, BORE]);
  mesh(g, upright(out), iron);
  for (const p of headPieces()) { mesh(g, p.wall, alloy); mesh(g, p.face, metal(0xa9aeb6, { roughness: 0.7 })); }
  for (const y of [3.33, 3.47, 4.0, 4.13]) for (const side of [-1, 1]) mesh(g, new THREE.BoxGeometry(0.16, 0.05, 0.84).translate(side * 0.94, y, -0.42), alloy);
  mesh(g, new THREE.BoxGeometry(2.04, 0.92, 0.05).translate(0, 3.7, -0.88), alloy);
  // The cover over the cams, a thin arch with a back.
  const arch = (w, top) => { const s = new THREE.Shape(); s.moveTo(-w, 4.15); s.lineTo(-w, top - 0.35); s.quadraticCurveTo(-w, top, -w + 0.35, top); s.lineTo(w - 0.35, top); s.quadraticCurveTo(w, top, w, top - 0.35); s.lineTo(w, 4.15); return s; };
  const shell = arch(0.86, 5.16); shell.holes.push(new THREE.Path(arch(0.79, 5.09).getPoints(10)));
  mesh(g, slab(shell, -0.8, 0), cover);
  mesh(g, slab(arch(0.86, 5.16), -0.86, -0.8), cover);
  return g;
}

function buildPiston() {
  const g = new THREE.Group(), r = BORE - 0.012, outline = [[0.33, 0.001], [0.33, r]];
  for (const y of [0.25, 0.17, 0.09]) outline.push([y, r], [y, r - 0.035], [y - 0.035, r - 0.035], [y - 0.035, r]);
  outline.push([-0.25, r], [-0.25, r - 0.075], [0.19, r - 0.075], [0.21, 0.001]);
  mesh(g, upright(outline), metal(0xe4e6ea, { roughness: 0.32, metalness: 0.45 }));
  mesh(g, rodZ(0.085, -0.5, 0.16), metal(0x7b828c, { metalness: 0.6, roughness: 0.3 }));
  return g;
}

function buildRod(forked) {
  const g = new THREE.Group(), steel = metal(forked ? 0xc3cad4 : 0x858d98, { metalness: 0.55, roughness: 0.36 });
  const shank = (y0, y1, w0, w1) => { const s = new THREE.Shape(); s.moveTo(-w0, y0); s.lineTo(w0, y0); s.lineTo(w1, y1); s.lineTo(-w1, y1); return s; };
  for (const z of forked ? [-0.17, 0.09] : [-0.06]) {
    const t = forked ? 0.08 : 0.12;
    mesh(g, slab(ringShape(0.27, 0.13), z, z + t), steel);
    mesh(g, slab(shank(0.22, forked ? 0.92 : ROD - 0.12, 0.15, forked ? 0.13 : 0.085), z, z + t), steel);
  }
  if (forked) mesh(g, slab(shank(0.8, ROD - 0.12, 0.135, 0.085), -0.17, 0.17), steel);
  mesh(g, slab(ringShape(0.16, 0.085), -0.08, 0.08), steel);
  g.children.at(-1).position.y = ROD;
  return g;
}

function buildValveTrain(inner) {
  const g = new THREE.Group(), steel = metal(0xb9bec6, { metalness: 0.6, roughness: 0.3 }), wire = metal(0x59606a, { metalness: 0.5 }), dark = metal(0x5a4a78, { roughness: 0.4 });
  const one = (x) => {
    const valve = new THREE.Group(); valve.position.x = x; g.add(valve);
    mesh(valve, new THREE.LatheGeometry([[0.001, 3.4], [0.2, 3.4], [0.2, 3.43], [0.1, 3.48], [0.035, 3.6], [0.035, 4.52], [0.001, 4.56]].map(([r, y]) => new THREE.Vector2(r, y)), 28), steel);
    mesh(valve, new THREE.CylinderGeometry(0.13, 0.13, 0.04, 24).translate(0, 4.46, 0), steel);
    const coil = []; for (let i = 0; i <= 120; i++) { const a = (i / 120) * Math.PI * 9; coil.push(new THREE.Vector3(0.1 * Math.cos(a), i / 120, 0.1 * Math.sin(a))); }
    const spring = mesh(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 160, 0.016, 8), wire); spring.position.set(x, 4.16, 0);
    // The cam's edge is the lift curve itself, so it always just touches the stem.
    const cam = new THREE.Group(); cam.position.set(x, 4.56 + 0.12, 0); g.add(cam);
    const edge = []; for (let i = 0; i < 120; i++) { const a = (i / 120) * 2 * Math.PI, off = Math.abs(mod(a + Math.PI, 2 * Math.PI) - Math.PI), r = 0.12 + (off < Math.PI / 4 ? LIFT * Math.cos(2 * off) ** 2 : 0); edge.push(new THREE.Vector2(r * Math.sin(a), -r * Math.cos(a))); }
    mesh(cam, slab(new THREE.Shape(edge), -0.1, 0.1), dark);
    mesh(cam, rodZ(0.05, -0.8, 0.13), steel);
    return { valve, spring, cam };
  };
  const intake = one(inner * VALVE_X), exhaust = one(-inner * VALVE_X);
  const move = ({ valve, spring, cam }, lift, turn) => { valve.position.y = -lift; spring.scale.y = 0.28 - lift; cam.rotation.z = -turn * RAD; };
  return { g, set(c) { move(intake, c.intake, (c.angle - 450) / 2); move(exhaust, c.exhaust, (c.angle - 270) / 2); } };
}

function buildPlug() {
  const g = new THREE.Group();
  mesh(g, new THREE.CylinderGeometry(0.045, 0.045, 0.62, 20).translate(0, 4.3, 0), metal(0xf6f3ea, { metalness: 0, roughness: 0.3 }));
  mesh(g, new THREE.CylinderGeometry(0.075, 0.075, 0.12, 6).translate(0, 4.04, 0), metal(0x8f969f, { metalness: 0.6 }));
  mesh(g, new THREE.CylinderGeometry(0.055, 0.055, 0.5, 20).translate(0, 3.74, 0), metal(0x9ba2ab, { metalness: 0.6 }));
  mesh(g, new THREE.CylinderGeometry(0.016, 0.016, 0.1, 10).translate(0, 3.46, 0), metal(0x565c65));
  return g;
}

const FRESH = 0x3f86ea;
const GAS = { intake: 0x5fa4f5, compression: 0x2f5fd6, fire: 0xff6a1a, spent: 0xc98f6b, exhaust: 0x8c8782 };
function buildCharge() {
  const g = new THREE.Group(), material = new THREE.MeshStandardMaterial({ color: GAS.intake, roughness: 1, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
  material.userData.baseOpacity = 0.72;
  const column = new THREE.Mesh(upright([[0, 0.001], [0, BORE - 0.015], [1, BORE - 0.015], [1, 0.001]]), material), dome = [];
  for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI / 2; dome.push([DECK + 0.23 * Math.sin(a), Math.max(0.001, 0.585 * Math.cos(a))]); }
  const roof = new THREE.Mesh(upright([[DECK, 0.001], ...dome]), material);
  const beadMaterial = new THREE.MeshStandardMaterial({ color: GAS.intake, roughness: 0.6 }); beadMaterial.userData.lockColor = true;
  const spark = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14).translate(0, 3.38, 0.05), new THREE.MeshStandardMaterial({ color: 0xfff1b0, emissive: 0xffd23c, emissiveIntensity: 2.2 }));
  spark.material.userData.lockColor = spark.material.userData.glows = true;
  for (const m of [column, roof]) { m.userData.isGas = true; m.renderOrder = 2; }
  g.add(column, roof, spark);
  const now = new THREE.Color(), next = new THREE.Color();
  return {
    g, material,
    set(c, fires) {
      const crown = c.pin + 0.335, u = (c.angle % 180) / 180;
      column.position.y = crown; column.scale.y = Math.max(0.001, DECK - crown);
      if (c.stroke === "intake") now.set(GAS.intake);
      else if (c.stroke === "compression") now.set(GAS.intake).lerp(next.set(GAS.compression), u);
      else if (!fires) now.set(GAS.compression).lerp(next.set(GAS.intake), c.stroke === "power" ? u : 1);
      else if (c.stroke === "power") now.set(GAS.fire).lerp(next.set(GAS.spent), u);
      else now.set(GAS.spent).lerp(next.set(GAS.exhaust), Math.min(1, u * 2));
      // The stage may give each mesh its own copy of the material.
      column.material.color.copy(now); roof.material.color.copy(now);
      spark.visible = fires && c.angle < 26;
    },
  };
}

/** Beads that ride through a port while its valve is open. */
function buildStream(side, color) {
  const live = new THREE.Color(color);
  const material = metal(color, { metalness: 0, roughness: 0.55 }); material.userData.lockColor = true;
  const path = new THREE.CatmullRomCurve3([...portPath(side).reverse(), [side * 0.36, 3.2]].map(([x, y]) => new THREE.Vector3(x, y, 0.02)));
  const g = new THREE.Group(), beads = Array.from({ length: 18 }, (_, i) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 8), material); b.userData.at = i / 18; b.userData.stream = side; g.add(b); return b; });
  return { g, set(open, travel, tint = color) {
    g.visible = open > 0.004;
    // The stage repaints each part from its starting color, unless the material names a live one.
    if (g.visible) { live.setHex(tint); for (const b of beads) b.material.userData.liveColor = live; }
    if (g.visible) beads.forEach((b, i) => { const u = mod(b.userData.at + travel, 1); path.getPointAt(u, b.position); b.position.y += 0.05 * Math.sin(i * 2.4); b.position.z += 0.05 * Math.cos(i * 1.7); });
  } };
}

/** The part of an outline on one cylinder's side of the middle, so the two decks meet there and never enter the other bore. */
export function deckOutlines(a, sign) {
  const collar = [[0.655, 1.46], [0.655, BARREL_BASE], [0.92, BARREL_BASE], [0.92, 1.63], [0.86, 1.56], [0.86, 1.47], [0.8, 1.38], [0.72, 1.43]];
  const back = [[-0.92, 1.42], [-0.92, BARREL_BASE], [0.92, BARREL_BASE], [0.92, 1.42]];
  // Across the bore and up it, turned to lean with the cylinder. Both are worked out for the right side, then mirrored.
  const lean = (side) => ([x, y]) => [side * x * Math.cos(a) + y * Math.sin(a), y * Math.cos(a) - side * x * Math.sin(a)];
  const clip = (points) => points.flatMap((p, i) => {
    const q = points[(i + 1) % points.length], out = p[0] >= 0 ? [p] : [];
    if ((p[0] >= 0) !== (q[0] >= 0)) { const u = p[0] / (p[0] - q[0]); out.push([0, p[1] + u * (q[1] - p[1])]); }
    return out;
  });
  return [collar.map(lean(1)), collar.map(lean(-1)), back.map(lean(1))].map((o) => clip(o).map(([x, y]) => [sign * x, y]));
}

/** The crankcase deck a barrel is bolted to: a collar on each side of the bore and a wall behind it. */
function deckGeometry(a, sign) {
  const [outer, inner, back] = deckOutlines(a, sign), shape = (o) => new THREE.Shape(o.map(([x, y]) => new THREE.Vector2(x, y)));
  const slabs = [slab([outer, inner].filter((o) => o.length > 2).map(shape), -0.9, 0, 1), slab(shape(back), -0.9, -0.72, 1)], joined = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "uv"]) {
    const from = slabs.map((g) => g.attributes[name]), all = new Float32Array(from[0].array.length + from[1].array.length);
    all.set(from[0].array); all.set(from[1].array, from[0].array.length);
    joined.setAttribute(name, new THREE.BufferAttribute(all, from[0].itemSize));
  }
  for (const g of slabs) g.dispose();
  return joined;
}

function buildEngine() {
  const make = () => new THREE.Group(), g = Object.fromEntries(["front_cylinder", "rear_cylinder", "front_piston", "rear_piston", "rods", "crankshaft", "crankpin", "valves", "plugs", "charge", "pipes", "crankcase"].map((id) => [id, make()]));
  const sides = [{ id: "front", sign: 1, inner: -1 }, { id: "rear", sign: -1, inner: 1 }].map(({ id, sign, inner }) => {
    const leaning = (parent, child) => { const t = make(); t.add(child); parent.add(t); return t; };
    const train = buildValveTrain(inner), charge = buildCharge(), rod = buildRod(id === "rear"), piston = g[id + "_piston"];
    const into = buildStream(inner, FRESH), out = buildStream(-inner, 0x77716b);
    g[id + "_cylinder"].add(buildCylinder());
    piston.add(buildPiston());
    const leaned = [leaning(g.valves, train.g), leaning(g.plugs, buildPlug()), leaning(g.charge, charge.g), leaning(g.charge, into.g), leaning(g.charge, out.g)];
    g.rods.add(rod);
    return { id, sign, inner, train, charge, rod, piston, into, out, leaned };
  });

  const steel = metal(0x858d98, { metalness: 0.5, roughness: 0.38 }), dark = metal(0x4d535c, { metalness: 0.45, roughness: 0.45 });
  const wheel = make(); g.crankshaft.add(wheel);
  const disc = new THREE.Shape(); disc.absarc(0, 0, 1.2, 0, Math.PI * 2);
  for (const x of [-0.52, 0.52]) { const h = new THREE.Path(); h.absarc(x, 0.62, 0.23, 0, Math.PI * 2, true); disc.holes.push(h); }
  mesh(wheel, slab(disc, -0.52, -0.3, 64), steel);
  const heavy = new THREE.Shape(); heavy.absarc(0, 0, 1.12, Math.PI * 1.1, Math.PI * 1.9); heavy.absarc(0, 0, 0.5, Math.PI * 1.9, Math.PI * 1.1, true);
  mesh(wheel, slab(heavy, -0.3, -0.21, 40), dark);
  mesh(wheel, rodZ(0.21, -1.05, -0.24), dark);
  mesh(g.crankpin, rodZ(0.128, -0.36, 0.24), metal(0xd7dbe1, { metalness: 0.5, roughness: 0.25 }));

  const casing = metal(0xb4b9c1, { roughness: 0.55 }), chrome = metal(0xd9dde2, { roughness: 0.2, metalness: 0.6 }), black = metal(0x858d98, { roughness: 0.55 });
  mesh(g.crankcase, slab(ringShape(1.72, 0.22), -0.95, -0.87, 64), casing);
  for (const x of [-0.95, 0.95]) mesh(g.crankcase, new THREE.BoxGeometry(0.5, 0.34, 0.86).translate(x, -1.63, -0.46), casing);
  const bent = [], keep = (parent, material) => { const m = mesh(parent, new THREE.BufferGeometry(), material); bent.push(m); return m; };
  const wallOuter = keep(g.crankcase, casing), wallMiddle = keep(g.crankcase, casing), decks = [0, 1].map(() => keep(g.crankcase, casing)), runs = [0, 1].map(() => keep(g.pipes, black)), exhausts = [0, 1].map(() => keep(g.pipes, chrome));
  const body = make(); g.pipes.add(body);
  mesh(body, new THREE.CylinderGeometry(0.24, 0.24, 0.36, 32).translate(0, 0.2, 0), black);
  mesh(body, new THREE.CylinderGeometry(0.44, 0.44, 0.26, 40).translate(0, 0.5, 0), chrome);

  let shaped = NaN;
  function reshape(vee) {
    if (vee === shaped) return;
    shaped = vee;
    const a = (vee / 2) * RAD, mouth = 25.7 * RAD, put = (m, geometry) => { m.geometry.dispose(); m.geometry = geometry; };
    const arc = (from, to) => { const s = new THREE.Shape(); s.absarc(0, 0, 1.72, from, to); s.absarc(0, 0, 1.6, to, from, true); return slab(s, -0.9, 0, 64); };
    put(wallOuter, arc(Math.PI / 2 + a + mouth, Math.PI * 2.5 - a - mouth));
    put(wallMiddle, a > mouth + 0.02 ? arc(Math.PI / 2 - a + mouth, Math.PI / 2 + a - mouth) : new THREE.BufferGeometry());
    sides.forEach(({ sign }, i) => put(decks[i], deckGeometry(a, sign)));
    // A port leaves the head at (side, 3.88) in the cylinder's own frame.
    const at = (sign, x, y) => [x * Math.cos(a) + sign * y * Math.sin(a), y * Math.cos(a) - sign * x * Math.sin(a)];
    const top = at(1, -1.0, 3.88), high = top[1] + 0.35 + 0.25 * top[0];
    body.position.set(0, high, -0.32);
    sides.forEach(({ sign, inner }, i) => {
      const [x, y] = at(sign, inner * 0.84, 3.88), [x1, y1] = at(sign, inner * 1.2, 3.9);
      put(runs[i], tube([[x, y, 0], [x1, y1, -0.03], [sign * 0.12, high - 0.12, -0.26], [0, high + 0.08, -0.32]], 0.17));
      const [ex, ey] = at(sign, -inner * 0.84, 3.88), [fx, fy] = at(sign, -inner * 1.25, 3.88);
      put(exhausts[i], tube([[ex, ey, 0], [fx, fy, -0.02], [fx + sign * 0.24, fy - 0.42, -0.16], [fx + sign * 0.26, fy - 1.5, -0.3]], 0.19));
    });
  }

  return {
    parts: g, sides,
    set({ phase, vee, rearFires, shortGap, x = 0 }) {
      reshape(vee);
      const turn = crankAngle(phase, vee) * RAD, px = CRANK * Math.sin(turn), py = CRANK * Math.cos(turn);
      for (const id of ["crankshaft", "crankcase", "pipes", "rods", "valves", "plugs", "charge", "front_cylinder", "rear_cylinder"]) g[id].position.x = x;
      wheel.rotation.z = -turn;
      // Valves, plugs and gas lean with the front cylinder, so a label on them stays on it.
      for (const id of ["valves", "plugs", "charge"]) g[id].rotation.z = -vee / 2 * RAD;
      g.crankpin.position.set(x + px, py, 0);
      for (const s of sides) {
        const c = cylinderAt(s.id === "front" ? phase : phase - shortGap), lean = -s.sign * (vee / 2) * RAD;
        g[s.id + "_cylinder"].rotation.z = lean;
        for (const t of s.leaned) t.rotation.z = lean + vee / 2 * RAD;
        s.piston.position.set(x - Math.sin(lean) * c.pin, Math.cos(lean) * c.pin, 0); s.piston.rotation.z = lean;
        s.rod.position.set(px, py, 0); s.rod.rotation.z = lean + Math.atan2(c.pinX, c.pin - c.pinY);
        s.train.set(c); s.charge.set(c, s.id === "front" || rearFires);
        s.into.set(c.intake, c.angle / 260); 
        // A cylinder that never fired pushes out fresh mixture, not burnt gas.
        s.out.set(c.exhaust, 1 - c.angle / 260, s.id === "front" || rearFires ? undefined : FRESH);
      }
    },
  };
}

/** Two turns of the crank laid out as a strip: a peg for each push and a bar for each wait. */
function buildBeat(width) {
  const g = new THREE.Group(), paint = (hex) => { const m = metal(hex, { metalness: 0, roughness: 0.6 }); m.userData.lockColor = true; return m; };
  const bar = (color, h, z) => mesh(g, new THREE.BoxGeometry(1, h, 0.12).translate(0.5, 0, z), paint(color));
  const short = bar(0xd69624, 0.16, 0), long = bar(0x2f6fe0, 0.16, 0), pegs = [0, 1, 2].map(() => mesh(g, new THREE.CylinderGeometry(0.1, 0.1, 0.42, 24), paint(0xe5521c)));
  const hand = mesh(g, new THREE.ConeGeometry(0.12, 0.24, 24).rotateX(Math.PI).translate(0, 0.42, 0), paint(0xa9b0ba));
  const at = (deg) => (deg / 720 - 0.5) * width;
  return { g, set({ phase, shortGap, rearFires }) {
    short.visible = pegs[1].visible = rearFires;
    short.position.x = at(0); short.scale.x = (shortGap / 720) * width;
    const from = rearFires ? shortGap : 0;
    long.position.x = at(from); long.scale.x = ((720 - from) / 720) * width;
    [0, shortGap, 720].forEach((d, i) => { const near = mod(phase - d, 720); pegs[i].position.x = at(d); pegs[i].scale.setScalar(1 + 0.45 * Math.max(0, 1 - near / 60)); });
    hand.position.x = at(mod(phase, 720));
  } };
}

function buildArrow() {
  const g = new THREE.Group(), turn = new THREE.Group(), red = metal(0xdc2f2f, { metalness: 0, roughness: 0.5 }); red.userData.lockColor = true;
  const stem = mesh(turn, new THREE.CylinderGeometry(0.07, 0.07, 1, 20).translate(0, 0.5, 0), red), tip = mesh(turn, new THREE.ConeGeometry(0.19, 0.36, 28).translate(0, 0.18, 0), red);
  const hub = mesh(g, new THREE.SphereGeometry(0.13, 24, 16), red);
  g.add(turn); g.position.z = 0.55; hub.position.z = 0;
  return { g, set([x, y]) { const size = Math.hypot(x, y); turn.visible = size > 0.02; const long = Math.max(0.001, 1.9 * size - 0.3); stem.scale.y = long; tip.position.y = long; turn.rotation.z = Math.atan2(-x, y); } };
}

/** Label lines cross both pale paper and dark metal, so each gets a solid stroke with an outline of the opposite shade. */
function outlineLabelLines(doc) {
  if (!doc?.head || doc.getElementById("v-twin-label-lines")) return;
  const style = doc.createElement("style"), halo = "drop-shadow(0 0 0.7px var(--leader-halo))";
  style.id = "v-twin-label-lines";
  style.textContent = `.sd-callout-line { stroke: var(--ink); stroke-width: 1.4; filter: ${halo} ${halo} ${halo}; }`;
  doc.head.append(style);
}

export function mount(canvas, ctx = {}) {
  outlineLabelLines(canvas?.ownerDocument);
  const stage = createStudioStage(canvas, {
    theme: ctx.theme === "dark" ? "dark" : "light", frustumSize: 9.6, initialCamera: "hero", pixelRatioCap: 2,
    cameraPresets: {
      hero: { position: [2.6, 3.6, 15], target: [0, 1.25, -0.2], zoom: 1 },
      front: { position: [3.4, 4.2, 14], target: [0.3, 1.35, -0.2], zoom: 1.12 },
      top: { position: [1.6, 5.0, 13], target: [0, 2.9, -0.2], zoom: 1.5 },
      crank: { position: [8.5, 4.6, 10.5], target: [0, 0.75, -0.1], zoom: 1.3 },
      beat: { position: [0.8, 2.0, 15], target: [0, 1.05, -0.2], zoom: 0.98 },
      versus: { position: [1.2, 3.4, 16], target: [0.5, 1.0, -0.2], zoom: 0.72 },
    },
  });
  const engine = buildEngine(), beat = buildBeat(6), arrow = buildArrow();
  const twin = buildEngine(), twinBeat = buildBeat(6), twinArrow = buildArrow(), wide = new THREE.Group();
  wide.add(...Object.values(twin.parts), twinBeat.g, twinArrow.g);
  const labels = {
    front_cylinder: [[0.98, 2.75, 0], "cobalt"], rear_cylinder: [[-0.98, 2.75, 0], "cobalt"], front_piston: [[0.2, 0.1, 0.05], "ember"], rear_piston: [[-0.2, 0.1, 0.05], "ember"],
    rods: [[0, 0.9, 0.1], "gold"], crankshaft: [[0.0, -0.8, -0.2], "gold"], crankpin: [[0, 0, 0.24], "ember"], valves: [[0.32, 4.7, 0.1], "gold"], plugs: [[0, 4.5, 0.05], "gold"], charge: [[0.3, 3.2, 0.02], "ember"],
    pipes: [[0, 4.6, -0.1], "cobalt"], crankcase: [[-1.6, -0.5, 0], "cobalt"], beat: [[-2.95, 0, 0.1], "gold"], shake: [[0, 0, 0], "ember"], wide_twin: [[0, 4.75, 0], "cobalt"],
  };
  const parts = { ...engine.parts, beat: beat.g, shake: arrow.g, wide_twin: wide };
  const start = { phase: 40, vee: 45, rearFires: true, shortGap: 315 };
  engine.set(start); twin.set({ phase: 40, vee: 90, rearFires: true, shortGap: 270 });
  for (const [id, [anchor, accent]] of Object.entries(labels)) { parts[id].name = "part_" + id; stage.registerPart(id, parts[id], { anchor, accent }); }
  let phase = 40, vee = 45, beside = 0;
  wide.userData.hiddenBySim = true;
  return {
    engineKind: "A",
    getRegisteredIds: () => stage.getRegisteredIds(),
    getCameraPresets: () => stage.getCameraPresets(),
    setFocus: (ids, accents) => stage.setFocus(ids ?? null, accents || undefined),
    setReveal: (ids) => stage.setReveal(ids ?? null),
    setCamera: (preset, zoom) => stage.goToCamera(preset || "hero", zoom),
    resetCamera: () => stage.resetCamera(),
    setTheme: (theme) => stage.setTheme(theme === "dark" ? "dark" : "light"),
    resize: () => stage.resize(),
    getCalloutPos: (id) => stage.projectAnchor(id),
    update(dt, sim = {}) {
      const step = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.1)) : 0.016, glide = (from, to, near) => (Math.abs(to - from) < near ? to : from + (to - from) * (1 - Math.exp(-step * 6)));
      phase = mod(phase + (step * 6 * (sim.rpm ?? 1000)) / (sim.slowX ?? 40), 720);
      const goal = sim.shownVDeg ?? 45, on = sim.wide > 0 ? 1 : 0, rearFires = (sim.rearSpark ?? 1) > 0;
      vee = glide(vee, goal, 0.05); beside = glide(beside, on, 0.002);
      // While the V is still opening, the gap follows the picture. At rest it is the model's own number.
      const shortGap = vee === goal ? sim.shortWaitDeg ?? 360 - goal : 360 - vee, x = -4.1 * beside;
      engine.set({ phase, vee, rearFires, shortGap, x });
      beat.g.position.set(x, -2.35, 0.1); beat.set({ phase, shortGap, rearFires });
      arrow.g.position.x = x; arrow.set(leftover(phase, vee));
      arrow.g.userData.hiddenBySim = !(sim.arrowShown > 0);
      wide.userData.hiddenBySim = beside < 0.01;
      if (beside >= 0.01) {
        wide.position.x = 4.9 + 8 * (1 - beside);
        twin.set({ phase, vee: 90, rearFires: true, shortGap: 270 });
        twinBeat.g.position.set(0, -2.35, 0.1); twinBeat.set({ phase, shortGap: 270, rearFires: true });
        twinArrow.set(leftover(phase, 90));
      }
      stage.render(step);
    },
  };
}

globalThis.STUDIO_SCENE = { mount };
