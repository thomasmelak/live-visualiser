// The camera that falls into the Mandelbulb finds its own way, so nothing else keeps it off the surface or on its way to something.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlunge } from '../src/plunge.js';

function seeded(n) {
	return () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Two minutes of music: a groove, a breakdown, a riser and a drop each minute. */
function fall(seed) {
	const f = createPlunge(seeded(seed)), way = [];
	let closest = 9, off = 0, turn = 0;
	for (let i = 0, before = null; i < 60 * 120; i++) {
		const t = (i / 60) % 60, out = t > 30 && t < 38 ? 1 : 0, near = t >= 38 && t < 46 ? 1 : 0, drop = t >= 46 ? Math.exp(-(t - 46) * 0.9) : 0;
		f.step(1 / 60, { pace: 0.35 * (1 - 0.85 * Math.max(out, near)) + 3.2 * drop, far: out });
		if (i % 6) continue;
		const { eye, ahead } = f.view();
		closest = Math.min(closest, f.gap(eye));
		off = Math.max(off, Math.abs(f.gap([0, 0, 0])));
		if (before) turn = Math.max(turn, Math.acos(Math.min(1, ahead.reduce((a, v, k) => a + v * before[k], 0))) * 10 * (180 / Math.PI));
		before = ahead;
		if (i % 600 === 0) way.push(ahead.map((v) => v.toFixed(3)).join(' '), f.view().home.map((v) => v.toPrecision(4)).join(' '));
	}
	return { closest, off, turn, way, deep: f.deep };
}

test('it falls on and on, never into the surface, always towards some of it, and never spins', () => {
	for (const seed of [1, 2, 3]) {
		const { closest, off, turn, deep } = fall(seed);
		assert.ok(deep > 30, `fall ${seed}: only ${deep.toFixed(1)} deep`);
		assert.ok(closest > 0.03, `fall ${seed}: the surface came within ${closest.toFixed(3)} of the camera`);
		assert.ok(off < 0.05, `fall ${seed}: nothing nearer than ${off.toFixed(3)} to the place it falls to`);
		assert.ok(turn < 90, `fall ${seed}: turned ${turn.toFixed()} degrees a second`);
	}
});
test('no two falls are the same, and it stands still without music', () => {
	assert.notDeepEqual(fall(4).way, fall(5).way);
	const f = createPlunge(seeded(6)), before = JSON.stringify(f.view());
	for (let i = 0; i < 60; i++) f.step(0, { pace: 1, far: 0 });
	assert.equal(JSON.stringify(f.view()), before);
});
