// The brand's colours, and one set of your own.
import brand from './brand.js';

const parts = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const linear = (h) => parts(h).map((v) => (v / 255) ** 2.2);

/** The colours to choose for a mood of your own, and how bright each has to be at least, or the picture and the text would sink into the dark. */
export const ROLES = [
	['Lines', 'The drawn lines and the text', 0.6],
	['Light', 'The light and its glow', 0.5],
	['Haze', 'The deeper colour further out', 0.35]
];
/** swatch is the three colours as they are shown, colors is what the scenes draw with: the dark behind everything, then those three. */
function mood({ id, name, dark, lines, light, haze }) {
	const [line, glow, hot] = [lines, light, haze].map((h, i) => {
		const c = parts(h), top = Math.max(...c), least = 255 * ROLES[i][2];
		return top >= least ? c : c.map((v) => (top ? (v / top) * least : least)); // brighter, but the same colour
	});
	// left to itself the dark is nearly black, with a breath of the light and the haze
	const deep = dark ? parts(dark) : glow.map((v, i) => 7 + 5 * (v / Math.max(...glow) + hot[i] / Math.max(...hot)));
	const swatch = [line, glow, hot].map(toHex);
	return { id, name, swatch, colors: [toHex(deep), ...swatch].map(linear) };
}
export const PALETTES = brand.palettes.map(mood);

let made = null, madeOf = '';
/** The mood that these settings ask for. */
export function moodOf({ palette, colors }) {
	if (palette !== 'custom' || !colors) return PALETTES.find((p) => p.id === palette) ?? PALETTES[0];
	if (String(colors) !== madeOf) made = mood({ id: 'custom', name: 'Custom', lines: colors[0], light: colors[1], haze: colors[2] });
	madeOf = String(colors);
	return made;
}
