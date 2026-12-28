// Reads a client's folder, brands/<id>/brand.json and the files beside it. Everything is checked here, when the page is
// built, so that a typing mistake is a clear message now and not a strange picture on the night.
import { existsSync, readFileSync, readdirSync } from 'fs';
import { extname, join, resolve, sep } from 'path';
import { fileURLToPath } from 'url';
import { SCENES, SHAPES, PALETTES, FONTS, THEME } from '../src/ready.js';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const listBrands = (dir = join(ROOT, 'brands')) => readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();

const PICTURES = ['.svg', '.png', '.jpg', '.jpeg', '.webp'], TYPEFACES = ['.woff2', '.woff', '.ttf', '.otf'];
/** What the text can be set in besides a brand's own files: the names of the typefaces in tools/fonts.mjs. */
export const FAMILIES = [...new Set([...Object.values(FONTS).map((f) => f.family), THEME.body])];
// "start" says how the controls stand the first time they are opened: the name in brand.json, the name in the settings, what it may be
const START = {
	scene: ['scene'], palette: ['palette'], font: ['font'], text: ['word', 'text'], bars: ['auto', [0, 16, 32, 64]],
	reaction: ['intensity', 0.2, 2], movement: ['motion', 0.2, 2.2], glow: ['glow', 0, 2], trails: ['trails', 0, 1]
};

const light = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
/** How well one colour reads on the other, from 1 to 21. */
export const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

/**
 * Returns { brand, files }: brand is what the pages get (src/brand.js), files says what to copy next to them,
 * from the address in the build to the file on disk.
 */
export function loadBrand(id, dir = join(ROOT, 'brands', id)) {
	const wrong = [], files = new Map();
	const say = (text) => wrong.push(text);
	const stop = () => { throw new Error(`brands/${id}/brand.json\n${wrong.map((w) => `  - ${w}`).join('\n')}`); };
	if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) say(`the folder name "${id}" is part of the web address: use small letters, digits and dashes`);
	let given = {};
	try { given = JSON.parse(readFileSync(join(dir, 'brand.json'), 'utf8')); } catch (err) { say(err.code === 'ENOENT' ? 'there is no such file' : err.message); stop(); }

	const known = (what, object, fields) => {
		for (const k of Object.keys(object)) if (!fields.includes(k)) say(`${what}"${k}" is not a field. The fields are ${fields.join(', ')}`);
	};
	const text = (what, value, or = '') => {
		if (value === undefined) return or;
		if (typeof value === 'string' && value.trim()) return value.trim();
		say(`${what} has to be some text`);
		return or;
	};
	const color = (what, value, or) => {
		if (value === undefined) return or;
		if (/^#[0-9a-f]{6}$/i.test(value)) return value.toLowerCase();
		say(`${what} has to be a colour like "#1a2b3c", not ${JSON.stringify(value)}`);
		return or;
	};
	/** A file from the brand's folder. Returns its address in the build. */
	const file = (what, name, kinds) => {
		const from = resolve(dir, String(name));
		if (!from.startsWith(resolve(dir) + sep)) say(`${what}: ${name} is outside the brand's folder`);
		else if (!kinds.includes(extname(from).toLowerCase())) say(`${what}: ${name} has to be one of ${kinds.join(', ')}`);
		else if (!existsSync(from)) say(`${what}: there is no file ${name} in brands/${id}`);
		const to = `assets/${String(name).replace(/^\.?\//, '').replace(/[^\w./-]+/g, '-')}`;
		files.set(to, from);
		return to;
	};
	/** A list whose entries are ids of ready things, or things of the brand's own if it may have those. An own entry with a ready id changes just what it says. */
	const choose = (what, list, ready, fields, finish, mayOwn = true) => {
		if (list === undefined) list = Object.keys(ready);
		if (!Array.isArray(list) || !list.length) { say(`${what} has to be a list with something in it`); return []; }
		const seen = new Set();
		return list.map((entry) => {
			const own = typeof entry === 'string' ? { id: entry } : entry ?? {};
			if (typeof own.id !== 'string' || !/^[a-z0-9-]+$/.test(own.id)) say(`${what}: every entry needs an "id" of small letters, digits and dashes`);
			else if (seen.has(own.id)) say(`${what}: "${own.id}" is there twice`);
			else if (!ready[own.id] && !(mayOwn && typeof entry === 'object')) say(`${what}: there is no "${own.id}". Ready to use are ${Object.keys(ready).join(', ')}`);
			seen.add(own.id);
			known(`${what}, ${own.id}: `, own, ['id', ...fields]);
			return finish({ ...ready[own.id], ...own });
		});
	};

	known('', given, ['name', 'product', 'title', 'description', 'home', 'icon', 'logo', 'theme', 'scenes', 'palettes', 'fonts', 'start', 'logos']);
	const name = text('name', given.name), product = text('product', given.product);
	if (!name) say('"name" is missing: the name at the top of the controls');
	const title = text('title', given.title, product ? `${name} ${product.toLowerCase()}` : name);
	const home = text('home', given.home);
	if (home && !/^(https?:\/\/|\/|\.)/.test(home)) say('home has to be a web address that begins with https://');

	const theme = { ...THEME, ...given.theme };
	known('theme: ', theme, Object.keys(THEME));
	for (const k of ['background', 'text', 'accent']) theme[k] = color(`theme: ${k}`, theme[k], THEME[k]);
	if (contrast(theme.text, theme.background) < 7) say(`theme: the text is hard to read on the background (contrast ${contrast(theme.text, theme.background).toFixed(1)}, it takes 7)`);
	if (contrast(theme.accent, theme.background) < 4.5) say(`theme: the accent is hard to see on the background (contrast ${contrast(theme.accent, theme.background).toFixed(1)}, it takes 4.5)`);

	const fonts = choose('fonts', given.fonts, FONTS, ['name', 'file', 'style'], (f) => {
		if (!f.file) return { id: f.id, name: f.name, family: f.family, style: f.style };
		return { id: f.id, name: text(`fonts, ${f.id}: name`, f.name, f.id), family: text(`fonts, ${f.id}: name`, f.name, f.id), style: f.style ?? '400', file: file(`fonts, ${f.id}`, f.file, TYPEFACES) };
	});
	for (const f of fonts) if (!f.family) say(`fonts, ${f.id}: it needs a "file"`);
	for (const f of fonts) if (/['"\\<>;{}]/.test(f.family)) say(`fonts, ${f.id}: the name can't have quotes or brackets in it`);
	const families = [...FAMILIES, ...fonts.filter((f) => f.file).map((f) => f.family)];
	for (const k of ['display', 'body']) if (!families.includes(theme[k])) say(`theme: there is no typeface "${theme[k]}" for ${k}. There are ${families.join(', ')}`);

	const palettes = choose('palettes', given.palettes, PALETTES, ['name', 'dark', 'lines', 'light', 'haze'], (p) => {
		const colors = Object.fromEntries(['lines', 'light', 'haze'].map((k) => [k, p[k] === undefined ? say(`palettes, ${p.id}: "${k}" is missing`) : color(`palettes, ${p.id}: ${k}`, p[k], '#ffffff')]));
		if (p.id === 'custom') say('palettes: "custom" is taken by the colours people choose themselves');
		return { id: p.id, name: text(`palettes, ${p.id}: name`, p.name, p.id), dark: color(`palettes, ${p.id}: dark`, p.dark), ...colors };
	});
	const scenes = choose('scenes', given.scenes, SCENES, ['name', 'line', 'shapes'], (s) => {
		if (!SCENES[s.id]) return s;
		const own = join(dir, 'stills', `${s.id}.webp`), still = `assets/stills/${s.id}.webp`;
		files.set(still, existsSync(own) ? own : join(ROOT, 'src/stills', `${s.id}.webp`));
		const scene = { id: s.id, name: text(`scenes, ${s.id}: name`, s.name), line: text(`scenes, ${s.id}: line`, s.line), still };
		if (s.shapes && s.id !== 'embers') say(`scenes, ${s.id}: only embers has shapes`);
		else if (s.shapes && (!Array.isArray(s.shapes) || !s.shapes.length)) say('scenes, embers: shapes has to be a list with something in it');
		else if (s.shapes) scene.shapes = s.shapes.map((shape) => (SHAPES.includes(shape) ? shape : file('scenes, embers', shape, [...PICTURES, '.points'])));
		return scene;
	}, false);

	const start = {};
	known('start: ', given.start ?? {}, Object.keys(START));
	for (const [k, [setting, a, b]] of Object.entries(START)) {
		const v = given.start?.[k];
		if (v === undefined) continue;
		const list = { scene: scenes, palette: palettes, font: fonts }[k];
		if (list && !list.some((x) => x.id === v)) say(`start: ${k} has to be one of ${list.map((x) => x.id).join(', ')}`);
		else if (Array.isArray(a) && !a.includes(v)) say(`start: ${k} has to be one of ${a.join(', ')}`);
		else if (typeof a === 'number' && !(v >= a && v <= b)) say(`start: ${k} has to be a number from ${a} to ${b}`);
		else if (a === 'text' && typeof v !== 'string') say(`start: ${k} has to be some text`);
		start[setting] = v;
	}
	start.scene ??= scenes[0]?.id;
	start.palette ??= palettes[0]?.id;
	start.font ??= fonts[0]?.id;

	const logos = (given.logos ?? []).map((l) => file('logos', l, PICTURES));
	const brand = {
		id, name, product, title, home, theme, scenes, palettes, fonts, start, logos,
		description: text('description', given.description, 'Live visuals that follow the music through a microphone and play on a projector, with your own text and sponsor logos.'),
		icon: given.icon ? file('icon', given.icon, ['.svg', '.png']) : 'assets/icon.svg',
		logo: given.logo ? file('logo', given.logo, PICTURES) : ''
	};
	if (wrong.length) stop();
	return { brand, files };
}
