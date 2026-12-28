// Draws the small picture of each scene that the controls show, in the brand's own colours and with its own shapes, into
// brands/<id>/stills. A brand without that folder shows the ones in src/stills. They are ready-made so that opening the
// page does not have to draw them all. Run this again when a scene changes, or the brand's colours do.
//   npm run stills eclipse
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { bundle, buildBrand } from '../build.mjs';
import { ROOT, listBrands, loadBrand } from './brand.mjs';
import { openBrowser } from './browser.mjs';
import { serve } from './serve.mjs';

const ids = process.argv.slice(2), browser = await openBrowser();
for (const id of ids.length ? ids : listBrands()) {
	const js = await bundle(loadBrand(id).brand, {
		contents: `
			import { createRenderer, DEFAULTS } from './src/renderer.js';
			import { createPretend } from './src/pretend.js';
			import { createDive } from './src/dive.js';
			import { createPlunge } from './src/plunge.js';
			const seeded = (n) => () => (n += 0.618) % 1; // always the same way in
			window.draw = async () => {
				const canvas = document.createElement('canvas'), R = createRenderer(canvas, { small: true }), small = document.createElement('canvas');
				R.size(1024, 576);
				Object.assign(small, { width: 384, height: 216 });
				const g = small.getContext('2d'), out = {};
				g.imageSmoothingQuality = 'high';
				for (const s of R.scenes) {
					await R.prepare(s.id);
					const scene = R.scene(s.id), music = createPretend({ arrange: false });
					await scene.ready;
					scene.show?.(s.shapes.find((x) => x.includes('/')) ?? s.shapes[0]); // the brand's own shape, if it has one
					music.skip(s.id === 'embers' ? 11 : 9.25);
					if (s.id === 'mandelbrot') Object.assign(music.frame, { dive: -1, way: createDive(seeded(0)) });
					if (s.id === 'mandelbulb') music.frame.plunge = Object.assign(createPlunge(seeded(0.71)), { deep: 2.2 });
					for (let i = 0; i < (s.needs ? 120 : 3) || scene.busy; i++) R.render(s.steady ? music.frame : music.step(1 / 60), { ...DEFAULTS, word: '', scene: s.id }, i ? 1 / 60 : 2);
					g.drawImage(canvas, 0, 0, 384, 216);
					out[s.id] = small.toDataURL('image/webp', 0.7).split(',')[1];
				}
				return out;
			};`,
		resolveDir: ROOT
	});
	const site = await serve(await buildBrand(id)), page = await browser.newPage();
	page.on('console', (m) => m.type() === 'warning' && !/GPU stall/.test(m.text()) && console.warn(m.text()));
	await page.goto(`${site.url}empty`); // a page with nothing on it, at the address where the shapes are fetched from
	await page.addScriptTag({ content: js });
	const stills = await page.evaluate(() => window.draw());
	await page.close();
	site.close();
	mkdirSync(join(ROOT, 'brands', id, 'stills'), { recursive: true });
	for (const [scene, data] of Object.entries(stills)) {
		const file = Buffer.from(data, 'base64');
		writeFileSync(join(ROOT, 'brands', id, 'stills', `${scene}.webp`), file);
		console.log(id, scene, file.length, 'bytes');
	}
}
await browser.close();
