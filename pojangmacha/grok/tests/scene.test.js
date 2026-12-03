import test from "node:test";
import assert from "node:assert/strict";
import { DURATION, SHOTS } from "../js/config.js";
import { cameraPose, poseDistance } from "../js/camera-path.js";
import { drawingSize, stageSize } from "../js/frame.js";
import { hash } from "../js/hash.js";
import { advancePlayback, beginPlayback, createPlayback, seekPlayback } from "../js/playback.js";
import { insideTent, rainDrop } from "../js/rain-field.js";
import { steamPuff } from "../js/steam-field.js";
import { clampTime, shotAt } from "../js/timing.js";
import { bulbGain } from "../js/bulb.js";

test("the film is exactly three shots over 30 seconds", () => {
  assert.equal(DURATION, 30);
  assert.deepEqual(SHOTS.map((shot) => shot.id), ["approach", "counter", "pullback"]);
  assert.equal(shotAt(0).id, "approach");
  assert.equal(shotAt(11.999).id, "approach");
  assert.equal(shotAt(12).id, "counter");
  assert.equal(shotAt(20.499).id, "counter");
  assert.equal(shotAt(20.5).id, "pullback");
  assert.equal(shotAt(30).id, "pullback");
  assert.equal(shotAt(80).id, "pullback");
  assert.equal(clampTime(-4), 0);
  assert.equal(clampTime(Number.NaN), 0);
});

test("the approach moves down the alley and cuts are jumps", () => {
  const start = cameraPose(0);
  const late = cameraPose(10);
  assert.ok(late.position[2] < start.position[2] - 2);
  assert.ok(poseDistance(cameraPose(11.99), cameraPose(12)) > 0.8);
  assert.ok(poseDistance(cameraPose(20.49), cameraPose(20.5)) > 0.8);
  const end = cameraPose(30);
  assert.equal(end.shot, "pullback");
  assert.ok(end.position[2] > 0.8);
  assert.ok(end.position[1] > 2);
  assert.ok(poseDistance(cameraPose(29), cameraPose(30)) < 0.001);
});

test("playback reaches the end by the clock and by seek", () => {
  const started = beginPlayback(1000);
  assert.equal(started.playing, true);
  assert.equal(started.time, 0);
  const mid = advancePlayback(started, 1000 + 12500);
  assert.ok(Math.abs(mid.time - 12.5) < 1e-9);
  assert.equal(mid.playing, true);
  const done = advancePlayback(started, 1000 + 31000);
  assert.equal(done.time, 30);
  assert.equal(done.playing, false);
  const paused = seekPlayback(createPlayback(), 14, 0);
  assert.equal(paused.playing, false);
  assert.equal(paused.time, 14);
  const jumped = seekPlayback(started, 4, 2000);
  assert.equal(jumped.playing, true);
  assert.equal(jumped.time, 4);
  assert.equal(seekPlayback(started, 30, 2000).playing, false);
});

test("rain and steam depend on time, not on call order", () => {
  const a = rainDrop(4, 2.5);
  const b = rainDrop(4, 2.5);
  assert.deepEqual(a, b);
  assert.notEqual(rainDrop(4, 0).y, rainDrop(4, 0.4).y);
  assert.equal(insideTent(0, 1.4, -10.5), true);
  assert.equal(insideTent(0, 1.4, -2), false);
  assert.equal(hash(8), hash(8));
  const puff = steamPuff(1, 3, 5, [0.12, 1.05, -11.62]);
  assert.deepEqual(puff, steamPuff(1, 3, 5, [0.12, 1.05, -11.62]));
  assert.ok(puff.y >= 1.05);
  assert.ok(bulbGain(3) === bulbGain(3));
  assert.ok(bulbGain(3) > 0.8 && bulbGain(3) < 1.1);
});

test("portrait stage letterboxes and caps the drawing size", () => {
  const wide = stageSize(1440, 900);
  assert.equal(wide.height, 900);
  assert.ok(Math.abs(wide.width / wide.height - 9 / 16) < 1e-9);
  const phone = stageSize(390, 844);
  assert.equal(phone.width, 390);
  assert.ok(Math.abs(phone.width / phone.height - 9 / 16) < 1e-9);
  const capped = drawingSize(1080, 1920, 3);
  assert.ok(Math.max(capped.width, capped.height) <= 1920);
  assert.ok(Math.abs(capped.width / capped.height - 9 / 16) < 0.01);
});
