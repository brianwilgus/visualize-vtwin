// Lets the scene test find three.js in the installed Visualize skill.
// Run: node --import ./three-loader.mjs --test v-twin-engine.scene.test.mjs
import { registerHooks, createRequire } from "node:module";
import { homedir } from "node:os";
const parentURL = "file://" + homedir() + "/.agents/skills/visualize/package.json";
registerHooks({ resolve: (s, c, next) => next(s, s === "three" || s.startsWith("three/") ? { ...c, parentURL } : c) });
