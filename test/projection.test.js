// The dimensional projection's meaning, not its pixels.
//
// The canvas cannot be asserted on under `node --test`, and it does not need
// to be: everything that could be WRONG about it is the mapping from game
// state to the four driving props, and that is a pure function. What each prop
// means is a design claim, so each one gets a test that would fail if the
// claim changed.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { DIMENSIONAL_SETTINGS } from '../game/js/config/dimensional-settings.js';

import { createState } from '../game/js/engine/state.js';
import { CONST } from '../game/js/engine/constants.js';
import { tick } from '../game/js/engine/tick.js';
import {
  projectionProps, waveBoundaryAt, dueForFrame, cacheColor, urgentWave, waveUrgency,
  creditsFromTicks,
  PROJECTION, PROJECTION_DEFAULTS, REF_H, FRAME_MS,
} from '../game/js/ui/projection.js';
import { actionSpecs } from '../game/js/ui/actionspecs.js';

const query = { text: 'q', tokensNeeded: 20, kind: 'chat' };

function base() {
  const s = createState(1);
  s.phase = 1;
  return s;
}

test('a meter the player has not been shown reads as healthy', () => {
  // Before the buffer exists there is no residue to suffocate the waves with,
  // and before the K/V cache exists a cold cache is not a fact about the
  // world. Both would otherwise open the game on a red, strangled orb.
  const s = base();
  s.bufferUnlocked = false;
  s.kvUnlocked = false;
  s.stale = 90;      // engine fields carry values; the reveal gates the READOUT
  s.warmth = 0;
  const p = projectionProps(s);
  assert.equal(p.contextHealth, 100);
  assert.equal(p.cacheHealth, 100);
});

test('context health is the inverse of residue, once the buffer is revealed', () => {
  const s = base();
  s.bufferUnlocked = true;
  s.stale = 0;
  assert.equal(projectionProps(s).contextHealth, 100);
  s.stale = 40;
  assert.equal(projectionProps(s).contextHealth, 60);
  s.stale = 100;
  assert.equal(projectionProps(s).contextHealth, 0);
});

test('cache health is warmth, once the K/V cache is revealed', () => {
  const s = base();
  s.kvUnlocked = true;
  s.warmth = 0;
  assert.equal(projectionProps(s).cacheHealth, 0);
  s.warmth = 75;
  assert.equal(projectionProps(s).cacheHealth, 75);
});

test('both health props stay inside 0..100 for out-of-range engine values', () => {
  // The orb hue is (health / 100) * 120 degrees. A health of 140 would wrap
  // past green into cyan and read as a state the game does not have.
  const s = base();
  s.bufferUnlocked = true;
  s.kvUnlocked = true;
  s.stale = -20;
  s.warmth = 180;
  const p = projectionProps(s);
  assert.equal(p.contextHealth, 100);
  assert.equal(p.cacheHealth, 100);
});

test('autoRate is the gain the engine credited, not the gain that was bought', () => {
  // This used to be loopLevel x rate, which ignores yieldMult — so a choked
  // buffer still showed a full stream of tokens flying into the orb while the
  // loop was in fact producing almost nothing. The engine records the real
  // number each tick precisely so the UI cannot drift from it.
  const s = base();
  s.loopLevel = 3;
  s.activeQuery = null;
  s.loopGain = 0;
  assert.equal(projectionProps(s).autoRate, 0, 'an idle machine shows incoming tokens');

  s.activeQuery = query;
  s.loopGain = 0.6;
  assert.equal(projectionProps(s).autoRate, 0.6 * (1000 / CONST.TICK_MS));
});

test('a choked buffer starves the incoming stream, as it starves the loop', () => {
  // The end-to-end claim, driven through the real tick rather than asserted
  // against a formula: residue throttles the loop, so it must also thin the
  // tokens flying in. Feedback on effect (Law 5).
  const clean = base();
  clean.loopLevel = 4;
  clean.activeQuery = { ...query };
  clean.bufferUnlocked = true;
  clean.stale = 0;
  tick(clean);

  const choked = base();
  choked.loopLevel = 4;
  choked.activeQuery = { ...query };
  choked.bufferUnlocked = true;
  choked.stale = 100;
  tick(choked);

  const fast = projectionProps(clean).autoRate;
  const slow = projectionProps(choked).autoRate;
  assert.ok(fast > 0, 'a healthy loop credited nothing');
  assert.ok(slow < fast, `choked stream (${slow}) is not slower than clean (${fast})`);
});

test('no loop means no incoming tokens even with a user waiting', () => {
  const s = base();
  s.loopLevel = 0;
  s.activeQuery = { ...query };
  tick(s);
  assert.equal(s.loopGain, 0);
  assert.equal(projectionProps(s).autoRate, 0);
});

test('the token button is the last thing in the tray, in every scene', () => {
  // It is a hero surface now and it anchors the bottom of the tray. A button
  // revealed later must stack ABOVE it rather than pushing it around, so the
  // thing the player presses continuously never moves under their thumb.
  const scenes = [
    (s) => { s.resolvedCount = 0; },
    (s) => { s.bufferUnlocked = true; s.stale = 40; s.activeQuery = query; },
    (s) => {
      s.bufferUnlocked = true; s.kvUnlocked = true; s.stale = 40; s.warmth = 60;
      s.resolvedCount = 40; s.lastResolveTaps = 90; s.lifetimeCycles = 99; s.cycles = 99;
      s.compactCount = 9; s.draftCapHits = 9; s.era = 3; s.activeQuery = query;
    },
  ];
  for (const setup of scenes) {
    const s = base();
    setup(s);
    const specs = actionSpecs(s);
    assert.equal(specs.at(-1).testid, 'process',
      `tray ended with ${specs.at(-1).testid}: ${specs.map((sp) => sp.testid).join(', ')}`);
    // Exactly one primary, or the CSS hero rule would apply to two surfaces.
    assert.equal(specs.filter((sp) => sp.primary).length, 1);
  }
});

// The face the tray actually produces: full-width, 104px tall. The sandbox was
// authored against 380x120, which is a completely different aspect.
const FACE = [494, 104];
const RING = 48;   // the ring at rest on that face

test('a clean buffer lets a wave run clear off the face', () => {
  // The failure this replaces: waveReach was a flat 350px authored for a
  // 380-wide button. Scaled by height alone, most of that range fell outside
  // a tray button, so a suffocating buffer and a clean one drew the same
  // picture and the meter reported nothing.
  const halfDiagonal = Math.hypot(...FACE) / 2;
  assert.ok(waveBoundaryAt(100, RING, ...FACE) > halfDiagonal,
    'a wave at full health stops inside the face — the corners never clear');
});

test('a full buffer collapses the wave onto the ring', () => {
  const boundary = waveBoundaryAt(0, RING, ...FACE);
  assert.ok(boundary > RING, 'the boundary is inside the ring itself');
  assert.ok(boundary - RING < FACE[1] / 4,
    `a wave still travels ${(boundary - RING).toFixed(0)}px at zero health — nothing looks trapped`);
});

test('the boundary closes in monotonically, and accelerates as it does', () => {
  // Quadratic, not linear: residue is meant to be forgiving at first and then
  // close in fast. A linear ramp would make the last 20% of the buffer feel
  // the same as the first 20%.
  const at = (h) => waveBoundaryAt(h, RING, ...FACE);
  for (let h = 0; h < 100; h += 5) {
    assert.ok(at(h + 5) > at(h), `boundary did not grow between health ${h} and ${h + 5}`);
  }
  // The last fifth of the buffer has to cost far more than the first: filling
  // a clean buffer to 20% barely moves the wall, and the final 20% slams it in.
  const firstFifth = at(100) - at(80);
  const lastFifth = at(20) - at(0);
  assert.ok(lastFifth > firstFifth * 4,
    `the ramp is near-linear (${firstFifth.toFixed(0)} then ${lastFifth.toFixed(0)}) — the squeeze has no bite`);
});

test('the boundary scales with the face, not with a hardcoded button', () => {
  // Both departures from the sandbox in one assertion: a wider face gets more
  // headroom, so the composition survives a phone and a desktop.
  const narrow = waveBoundaryAt(100, RING, 320, 104);
  const wide = waveBoundaryAt(100, RING, 700, 104);
  assert.ok(wide > narrow * 1.5, `${wide.toFixed(0)} vs ${narrow.toFixed(0)} — reach is not tracking width`);
});

test('the dev suite tunes knobs the projection actually has', () => {
  // A tuner key with no matching knob is worse than a missing one: the slider
  // moves, the apply succeeds, the file is written, and the button does not
  // change. The tuner shipped with buttonColor/bezelColor against a module
  // that has neither, which is exactly this failure.
  const server = readFileSync(new URL('../devtools/server.js', import.meta.url), 'utf8');
  const block = server.match(/dimensional:\s*\{[\s\S]*?\n {4}\},\n {2}\},/);
  assert.ok(block, 'no dimensional tool found in devtools/server.js');
  const schema = block[0].match(/^ {6}(\w+):\s*(?:num|bool|str|oneOf)\(/gm) || [];
  const keys = schema.map((line) => line.trim().split(':')[0]);
  assert.ok(keys.length > 10, `only parsed ${keys.length} schema keys — the matcher is stale`);

  const unwired = keys.filter((k) => !(k in PROJECTION));
  assert.deepEqual(unwired, [], `dev-suite knobs the projection ignores: ${unwired.join(', ')}`);

  // And the other way: a knob with no slider is a knob nobody can reach.
  const untunable = Object.keys(PROJECTION).filter((k) => !keys.includes(k));
  assert.deepEqual(untunable, [], `projection knobs the dev suite cannot reach: ${untunable.join(', ')}`);
});

test('the override layer only ever overrides knobs that exist', () => {
  // `partial: true` means the generated module is an override layer; if it
  // stops exporting DIMENSIONAL_SETTINGS the game fails to boot, not the suite.
  //
  // Deliberately NOT asserting it is empty. Applying a tuning change and
  // shipping it is the entire point of the tuner, and a test that required
  // this file to stay empty would block exactly the release it was written
  // for. What matters is that every key in it lands somewhere.
  assert.equal(typeof DIMENSIONAL_SETTINGS, 'object');
  const stray = Object.keys(DIMENSIONAL_SETTINGS).filter((k) => !(k in PROJECTION_DEFAULTS));
  assert.deepEqual(stray, [], `applied settings the projection ignores: ${stray.join(', ')}`);
});

test('every projection length is authored against the reference height', () => {
  // The sandbox hardcoded a 380x120 button and told the porting agent to keep
  // the numbers in step with the CSS by hand. This asserts the replacement
  // contract: REF_H is a real number the draw loop divides by, and the tunables
  // it scales are all finite. A NaN here paints an invisible button.
  assert.equal(typeof REF_H, 'number');
  assert.ok(REF_H > 0);
  for (const [key, value] of Object.entries(PROJECTION)) {
    if (typeof value === 'boolean' || typeof value === 'string') continue;
    assert.equal(typeof value, 'number', `PROJECTION.${key} is not a number`);
    assert.ok(Number.isFinite(value), `PROJECTION.${key} is not finite`);
  }
  // At rest the whole composition fits inside the face. At peak tap the ring
  // deliberately presses PAST the top and bottom edges and is clipped by them
  // — that is the enclosure the energy is pushing against, and it is the shot.
  // What must not happen is the resting state already being cut off, which
  // would read as a rendering bug rather than as pressure.
  const atRest = PROJECTION.orbRadius + PROJECTION.ringBaseDistance;
  assert.ok(atRest < REF_H / 2,
    `the ring is clipped at rest: ${atRest} in a half-height of ${REF_H / 2}`);
  assert.ok(PROJECTION.orbRadius + PROJECTION.ringMaxDistance > REF_H / 2,
    'a tap no longer pushes the ring into the enclosure — the shot is gone');
});

test('the draw loop is paced to the rate its physics were authored at', () => {
  // The bug this pins: every constant in the draw loop is per-FRAME and was
  // authored at 60fps — `sparkleEnergy -= 1 / (60 * sparkleDuration)` says so
  // in the source it was ported from. Uncapped on a 120Hz display, waves,
  // sparkles and the ring settle all ran at double speed and incoming tokens
  // spawned twice as often as autoRate asked for.
  assert.ok(Math.abs(FRAME_MS - 1000 / 60) < 1e-9, 'the cap is no longer 60fps');

  // A 120Hz display offers a frame every 8.33ms: every other one is due.
  let last = 0;
  let drawn = 0;
  for (let i = 1; i <= 120; i += 1) {
    const now = i * (1000 / 120);
    if (dueForFrame(now, last)) { drawn += 1; last = now; }
  }
  assert.ok(drawn >= 59 && drawn <= 61, `120Hz produced ${drawn} draws in a second, wanted ~60`);

  // A 60Hz display must NOT be halved by the slack. rAF there lands a hair
  // early often enough that a strict >= FRAME_MS comparison drops every
  // second frame — which is why the rule carries 1ms of tolerance.
  last = 0;
  drawn = 0;
  for (let i = 1; i <= 60; i += 1) {
    const now = i * (1000 / 60) - 0.4;        // consistently early, as rAF is
    if (dueForFrame(now, last)) { drawn += 1; last = now; }
  }
  assert.ok(drawn >= 59, `60Hz was halved to ${drawn} draws — the slack is too tight`);
});

test('an empty cache is cool and pale, not an alarm', () => {
  // The ramp this replaces went red at 0. An empty K/V cache is the ordinary
  // resting state of a machine nobody has asked anything of yet, and it is the
  // first thing a new player sees — reading it as alarm also spent the colour
  // that the states which ARE bad now need.
  const cold = cacheColor(0);
  assert.ok(cold.h > 180 && cold.h < 230, `empty cache is hue ${cold.h.toFixed(0)}, wanted a blue`);
  assert.ok(cold.l > 75, `empty cache lightness ${cold.l.toFixed(0)} — "very light" means pale`);
  assert.ok(cold.s < 45, `empty cache saturation ${cold.s.toFixed(0)} — pale means unsaturated`);
});

test('warming walks the cache to green, then to vividness', () => {
  const cold = cacheColor(0);
  const mid = cacheColor(60);
  const hot = cacheColor(100);

  // Hue arrives at green by the midpoint and then stops moving.
  assert.ok(mid.h > 120 && mid.h < 150, `midpoint hue ${mid.h.toFixed(0)} is not green`);
  assert.ok(Math.abs(hot.h - mid.h) < 1, 'hue kept travelling past the green it had arrived at');

  // The last stretch is saturation and depth, which is what "gaining
  // saturation as we progress" asks for.
  assert.ok(hot.s > mid.s + 20, `saturation only moved ${(hot.s - mid.s).toFixed(0)} over the top 40%`);
  assert.ok(hot.l < mid.l, 'a fully warm cache should read deeper, not paler');

  // Monotone hue: no wandering back toward blue on the way.
  let prev = cold.h;
  for (let h = 5; h <= 60; h += 5) {
    const c = cacheColor(h);
    assert.ok(c.h <= prev + 1e-6, `hue rose at ${h}% — it should only fall toward green`);
    prev = c.h;
  }
});

test('the blue holds through the early warmth rather than leaving immediately', () => {
  // Eased, not linear: a nearly-cold cache must still read as cold. At 20%
  // warmth a linear ramp would already be a third of the way to green.
  const cold = cacheColor(0);
  const early = cacheColor(20);
  const travelled = (cold.h - early.h) / (cold.h - cacheColor(60).h);
  assert.ok(travelled < 0.25, `20% warmth already travelled ${(travelled*100).toFixed(0)}% of the way to green`);
});

test('a healthy buffer leaves the wave exactly the era colour it inherited', () => {
  // The healthy anchor is the ERA's own wave colour, so the CRT eras keep
  // their palette. Any drift at 100% would tint every era toward one hue.
  const violet = { h: 270, s: 91, l: 65 };
  const healthy = urgentWave(violet, waveUrgency(100));
  assert.ok(Math.abs(healthy.h - violet.h) < 0.01, 'the wave is not the era colour at full health');
  assert.ok(Math.abs(healthy.s - violet.s) < 0.01);
  assert.ok(Math.abs(healthy.l - violet.l) < 0.01);
});

test('a full buffer turns the wave urgent red, whichever era it started in', () => {
  for (const base of [{ h: 270, s: 91, l: 65 }, { h: 182, s: 52, l: 58 }]) {
    const dead = urgentWave(base, waveUrgency(0));
    const h = dead.h;
    const isRed = h < 12 || h > 348;
    assert.ok(isRed, `hue ${h.toFixed(0)} from base ${base.h} is not red`);
    assert.ok(dead.s > 70, `red at ${dead.s.toFixed(0)}% saturation is not urgent`);
    assert.ok(dead.l > 40 && dead.l < 62, `lightness ${dead.l.toFixed(0)} is not the mid-tone asked for`);
  }
});

test('the wave takes the warm route round the wheel, never the cold one', () => {
  // Violet must climb through magenta; cyan must fall through green and amber.
  // The other direction is a tour of colours that mean nothing here — a violet
  // wave passing through blue and cyan on its way to red reads as "colder".
  const violet = urgentWave({ h: 270, s: 91, l: 65 }, waveUrgency(50));
  assert.ok(violet.h > 270, `violet went DOWN to ${violet.h.toFixed(0)} — through blue, the cold way`);

  const cyan = urgentWave({ h: 182, s: 52, l: 58 }, waveUrgency(50));
  assert.ok(cyan.h < 182, `cyan went UP to ${cyan.h.toFixed(0)} — through blue, the cold way`);
});

test('urgency only ever increases as the buffer fills', () => {
  let prev = -1;
  for (let h = 100; h >= 0; h -= 5) {
    const u = waveUrgency(h);
    assert.ok(u > prev, `urgency did not rise between health ${h + 5} and ${h}`);
    prev = u;
  }
  assert.equal(waveUrgency(100), 0);
  assert.equal(waveUrgency(0), 1);
});

test('a paused game credits no incoming tokens', () => {
  // The bug: with the game frozen for a harness card the tick stops, but
  // state.loopGain keeps its last value. Driving the stream from rate x
  // wall-clock kept flying tokens into an orb that was receiving nothing —
  // the animation asserting something the engine was not doing, which is the
  // whole failure mode this readout exists to avoid.
  assert.equal(creditsFromTicks(100, 100, 0.4), 0, 'a stalled tick credited tokens');
  assert.equal(creditsFromTicks(null, 100, 0.4), 0, 'the first sample credited a backlog');
  assert.equal(creditsFromTicks(100, 99, 0.4), 0, 'a rewound tick credited tokens');
});

test('credits track ticks, and a jump cannot fire a burst', () => {
  const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-9, `${why}: ${a} vs ${b}`);
  near(creditsFromTicks(10, 11, 0.4), 0.4, 'one tick');
  near(creditsFromTicks(10, 13, 0.4), 1.2, 'three ticks');
  // A debug speed-up or a resumed save advances hundreds of ticks between
  // frames. Paying all of them out at once is a burst that never happened at
  // a watchable rate, so the visible stream stays honest about the last moment.
  near(creditsFromTicks(10, 5000, 0.4), 1.2, 'a huge jump was not clamped');
  // No loop, no tokens, however many ticks passed.
  assert.equal(creditsFromTicks(10, 20, 0), 0);
});
