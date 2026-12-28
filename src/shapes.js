// What the sparks of Embers gather into: a sun, a tree, and whatever files the brand has brought.
// Every point is x, y, z and what kind of thing it belongs to: 0 lies flat and shines (the sun), 1 is solid and turns,
// PICTURE is a drawing with a little depth, which only leans to one side and the other, so that it can always be read.
import { acacia, rng } from './nature.js';
import { readLogo, inkOf } from './logos.js';
import { assetFile } from './brand.js';

const PICTURE = 0.75;
function points(count, one) {
	const out = new Float32Array(count * 4);
	for (let i = 0; i < count; i++) out.set(one(i), i * 4);
	return out;
}

/** A tight bright rim and rays of uneven length. */
export function sun(count) {
	const r = rng(99), RAYS = 170, ray = Array.from({ length: RAYS }, () => 0.10 + 0.95 * r() ** 3);
	return points(count, () => {
		const a = r() * 6.283;
		if (r() < 0.4) { const d = 0.262 + r() ** 3 * 0.02; return [Math.cos(a) * d, Math.sin(a) * d, (r() - 0.5) * 0.02, 0]; }
		const k = Math.floor(r() * RAYS), b = ((k + (r() - 0.5) * 0.45) / RAYS) * 6.283, d = 0.27 + r() ** 1.7 * 0.36 * ray[k];
		return [Math.cos(b) * d, Math.sin(b) * d, (r() - 0.5) * 0.05, 0];
	});
}

/** An acacia: its branches, a few leaves and the grass at its foot. */
export function tree(count) {
	const r = rng(98), t = acacia(23, 1.25), total = [];
	let sum = 0;
	for (const [a, b, w] of t.branches) total.push((sum += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * (0.35 + w * 26)));
	const s = 0.78, y0 = -0.44;
	return points(count, () => {
		if (r() < 0.42) {
			const x = r() * sum;
			let lo = 0, hi = total.length - 1;
			while (lo < hi) { const m = (lo + hi) >> 1; total[m] < x ? (lo = m + 1) : (hi = m); }
			const [a, b, w] = t.branches[lo], u = r(), th = r() * 6.283, d = w * 0.5;
			return [(a[0] + (b[0] - a[0]) * u + Math.cos(th) * d) * s, (a[1] + (b[1] - a[1]) * u) * s + y0, (a[2] + (b[2] - a[2]) * u + Math.sin(th) * d) * s, 1];
		}
		if (r() < 0.06) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.75; return [Math.cos(a) * d, y0 + (r() - 0.5) * 0.008, Math.sin(a) * d, 1]; }
		const l = t.leaves[Math.floor(r() * t.leaves.length)];
		return [l[0] * s, l[1] * s + y0, l[2] * s, 1];
	});
}

/** Points taken from a 3D model: whole numbers of 16 bits, x, y and z in turn, where 32000 is half its length. */
function model(buffer, count) {
	const r = rng(97), p = new Int16Array(buffer), n = p.length / 3, s = 0.56 / 32000, j = () => (r() - 0.5) * 0.0035;
	return points(count, () => {
		const k = Math.floor(r() * n) * 3;
		return [p[k] * s + j(), p[k + 1] * s + j() - 0.06, p[k + 2] * s + j(), 1];
	});
}

/** A picture, such as a logo. Half the sparks draw its edges and half fill it. */
async function picture(file, count) {
	const r = rng(96), c = await inkOf(await readLogo(file)), w = c.width, h = c.height;
	const d = c.getContext('2d').getImageData(0, 0, w, h).data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 128;
	const inside = [], edge = [], thin = Math.max(1, Math.round(Math.max(w, h) / 500));
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) {
		inside.push(x, y);
		if (!on(x - thin, y) || !on(x + thin, y) || !on(x, y - thin) || !on(x, y + thin)) edge.push(x, y);
	}
	if (!inside.length) throw new Error(`${file.name} is empty`);
	const s = Math.min(0.56 / h, 1.15 / w);
	return points(count, () => {
		const from = r() < 0.5 ? edge : inside, k = Math.floor((r() * from.length) / 2) * 2;
		return [(from[k] + r() - w / 2) * s, (h / 2 - from[k + 1] - r()) * s, (r() - 0.5) * 0.03, PICTURE];
	});
}

/** The points of a file in the brand's folder. */
export async function fromFile(path, count) {
	const file = await assetFile(path);
	return path.endsWith('.points') ? model(await file.arrayBuffer(), count) : picture(file, count);
}
