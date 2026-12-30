// Builds the visualiser for one client or for all of them. Each gets a folder of its own, dist/<brand>/, with nothing in
// it but static files: index.html (the controls), screen/index.html (the projector window), fonts and assets.
//   node build.mjs                    every brand
//   node build.mjs eclipse            just this one
//   node build.mjs eclipse --serve    build, open a local address for it, and build again when something changes
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, rmSync, watch, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { pathToFileURL } from 'url';
import { ROOT, contrast, listBrands, loadBrand } from './tools/brand.mjs';
import { ALWAYS, face, ownFace } from './tools/fonts.mjs';

const src = (name) => join(ROOT, 'src', name);
const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** Bundles one of the scripts with the brand inside it. */
export async function bundle(brand, entry, options = {}) {
	const result = await build({
		...(typeof entry === 'string' ? { entryPoints: [entry] } : { stdin: entry }),
		bundle: true, minify: true, format: 'iife', target: 'es2022', write: false,
		plugins: [{
			name: 'brand',
			setup(b) {
				b.onResolve({ filter: /^brand$/ }, () => ({ path: 'brand', namespace: 'brand' }));
				b.onLoad({ filter: /.*/, namespace: 'brand' }, () => ({ contents: JSON.stringify(brand), loader: 'json' }));
			}
		}],
		...options
	});
	return result.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
}
/** For a client without an icon: the eclipse, in their colours. */
const plainIcon = ({ background, accent }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="${accent}"/><circle cx="32" cy="32" r="22" fill="${background}"/></svg>\n`;

/** Builds one brand into a folder. */
export async function buildBrand(id, { out = join(ROOT, 'dist', id), from } = {}) {
	const { brand, files } = loadBrand(id, from), { theme } = brand;
	const css = readFileSync(src('visualiser.css'), 'utf8');
	// the typefaces of the controls are in the page itself, those of the text in a sheet that is fetched afterwards
	const shown = [...new Set([theme.display, theme.body])], own = brand.fonts.filter((f) => f.file);
	const later = [...new Set([...brand.fonts.filter((f) => !f.file).map((f) => f.family), ...ALWAYS])].filter((f) => !shown.includes(f));
	const pages = [
		{ entry: 'desk-page.js', to: 'index.html', root: './', title: brand.title, description: brand.description },
		{ entry: 'screen-page.js', to: 'screen/index.html', root: '../', title: `${brand.title}, projector`, description: `The projector window of ${brand.title}. Open the controls on another screen to run it.` }
	];
	const made = await Promise.all(pages.map(async ({ entry, to, root, title, description }) => {
		const faces = shown.filter((f) => !own.some((o) => o.family === f)).map((f) => face(f, `${root}fonts/`));
		for (const f of faces) f.files.forEach((file, name) => files.set(name, file));
		const first = [...faces.slice(0, 2).map((f) => f.latin), ...own.filter((o) => shown.includes(o.family)).map((o) => o.file)];
		const parts = {
			ROOT: root, TITLE: escape(title), DESCRIPTION: escape(description), BACKGROUND: theme.background, ICON: brand.icon,
			PRELOAD: first.map((f) => `<link rel="preload" href="${root}${f}" as="font" crossorigin />`).join('\n'),
			FONTS: [...faces.map((f) => f.css), ...own.map((o) => ownFace(o, root))].join('\n'),
			THEME: `:root{color-scheme:${contrast(theme.background, '#000000') < contrast(theme.background, '#ffffff') ? 'dark' : 'light'};--back:${theme.background};--text:${theme.text};--accent:${theme.accent};--display:'${theme.display}','Noto Sans Ethiopic',system-ui,sans-serif;--body:'${theme.body}','Noto Sans Ethiopic',system-ui,sans-serif}`,
			CSS: css, JS: await bundle(brand, src(entry))
		};
		return [to, readFileSync(src('page.html'), 'utf8').replace(/\/\*([A-Z]+)\*\//g, (all, name) => parts[name] ?? all)];
	}));
	const text = later.map((f) => face(f, './'));
	for (const f of text) f.files.forEach((file, name) => files.set(name, file));

	rmSync(out, { recursive: true, force: true });
	const write = (to, content) => { mkdirSync(dirname(join(out, to)), { recursive: true }); writeFileSync(join(out, to), content); };
	for (const [to, content] of made) write(to, content);
	write('fonts/text.css', text.map((f) => f.css).join('\n'));
	if (!files.has(brand.icon)) write(brand.icon, plainIcon(theme));
	for (const [to, file] of files) { mkdirSync(dirname(join(out, to)), { recursive: true }); copyFileSync(file, join(out, to)); }
	return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
	const ids = process.argv.slice(2).filter((a) => !a.startsWith('--')), all = listBrands();
	const unknown = ids.filter((id) => !all.includes(id));
	if (unknown.length) { console.error(`There is no brand called ${unknown.join(', ')}. There are ${all.join(', ')}.`); process.exit(1); }
	const run = async (id) => {
		try { await buildBrand(id); console.log(`built dist/${id}`); return true; }
		catch (err) { console.error(err.message); return false; }
	};
	if (process.argv.includes('--serve')) {
		const [id = 'default'] = ids, { serve } = await import('./tools/serve.mjs');
		await run(id);
		const { url } = await serve(join(ROOT, 'dist', id), 4173);
		console.log(`open ${url}`);
		let soon = 0;
		for (const dir of ['src', 'brands']) watch(join(ROOT, dir), { recursive: true }, () => { clearTimeout(soon); soon = setTimeout(run, 150, id); });
	} else {
		const good = await Promise.all((ids.length ? ids : all).map(run));
		if (good.includes(false)) process.exit(1);
	}
}
