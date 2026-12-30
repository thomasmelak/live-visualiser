// The Mandelbrot scene falls from one copy of the set into the next. No dive may repeat another, and where the copy hands
// over to the whole set the two have to look the same.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDive } from '../src/dive.js';

function seeded(n) {
	return () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function inside(x, y, steps) {
	for (let i = 0, a = 0, b = 0; i < steps; i++) { [a, b] = [a * a - b * b + x, 2 * a * b + y]; if (a * a + b * b > 1e4) return false; }
	return true;
}
test('40 dives in a row', () => {
	const dive = createDive(seeded(4)), off = [];
	for (let i = 0; i < 40; i++) {
		const here = dive.stage(i), next = dive.stage(i + 1);
		let wrong = 0;
		for (const r of [0.1, 0.2, 0.35]) for (let k = 0; k < 24; k++) {
			const a = (k / 24) * 2 * Math.PI, far = Math.exp(here.zero - here.next) * r;
			const [cx, cy] = [0, 1].map((j) => here.middle[j] + here.shift[j]), [nx, ny] = [0, 1].map((j) => next.middle[j] + next.shift[j]);
			wrong += inside(cx + far * Math.cos(a + here.turn), cy + far * Math.sin(a + here.turn), here.period * 400) !== inside(nx + r * Math.cos(a + next.turn), ny + r * Math.sin(a + next.turn), 400);
		}
		off.push(wrong);
	}
	assert.ok(off.reduce((a, b) => a + b) / off.length < 2, `points of 72 that differ: ${off}`);
	assert.equal(new Set(dive.places.map(([, x, y]) => `${x.toFixed(6)} ${y.toFixed(6)}`)).size, dive.places.length);
});
