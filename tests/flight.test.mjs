// The camera over the Mandelbulb steers itself, so nothing else keeps it off the surface or away from places with nothing to see.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bulb, createFlight } from '../src/flight.js';

function seeded(n) {
	return () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Two minutes of music: a groove, a breakdown, a riser and a drop each minute. */
function fly(seed) {
	const f = createFlight(seeded(seed)), way = [];
	let closest = 9, turn = 0, far = 0;
	for (let i = 0, before = f.ahead; i < 60 * 120; i++) {
		const t = (i / 60) % 60, out = t > 30 && t < 38 ? 1 : 0, near = t >= 38 && t < 46 ? (t - 38) / 8 : 0, drop = t >= 46 ? Math.exp(-(t - 46) * 0.9) : 0;
		f.step(1 / 60, { pace: 0.35 * (1 - 0.85 * Math.max(out, near ? 1 : 0)) + 3.2 * drop, far: out, near });
		closest = Math.min(closest, bulb(f.eye, f.spin, 8) / f.height);
		turn = Math.max(turn, Math.acos(Math.min(1, f.ahead.reduce((a, v, k) => a + v * before[k], 0))) * 60 * (180 / Math.PI));
		before = f.ahead;
		far = Math.max(far, Math.hypot(...f.eye));
		if (i % 600 === 0) way.push(f.eye.map((v) => v.toFixed(3)).join(' '));
	}
	return { closest, turn, far, way };
}

test('it never touches the surface, never spins and never flies off', () => {
	for (const seed of [1, 2, 3]) {
		const { closest, turn, far } = fly(seed);
		assert.ok(closest > 0.12, `flight ${seed}: came within ${closest.toFixed(3)} of its height`);
		assert.ok(turn < 120, `flight ${seed}: turned ${turn.toFixed()} degrees a second`);
		assert.ok(far < 5, `flight ${seed}: ${far.toFixed(1)} away from the middle`);
	}
});
test('no two flights are the same, and it stands still without music', () => {
	assert.notDeepEqual(fly(4).way, fly(5).way);
	const f = createFlight(seeded(6)), eye = [...f.eye];
	for (let i = 0; i < 60; i++) f.step(0, { pace: 1, far: 0, near: 0 });
	assert.deepEqual([...f.eye], eye);
});
