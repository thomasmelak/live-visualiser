// The controls and the projector window in a real browser: once for each brand in the repository, and once for a made-up
// client that differs from them in everything a brand can change.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { buildBrand } from '../build.mjs';
import { listBrands, loadBrand } from '../tools/brand.mjs';
import { openBrowser } from '../tools/browser.mjs';
import { serve } from '../tools/serve.mjs';

const CLIENT = fileURLToPath(new URL('client', import.meta.url));
const logo = (n) => join(CLIENT, 'sponsors', n);
let browser;
before(async () => { browser = await openBrowser(['--autoplay-policy=no-user-gesture-required']); });
after(() => browser?.close());

/** Builds a brand, opens its controls, and gathers everything that goes wrong or leaves the building. */
async function open(t, id, from) {
	const out = mkdtempSync(join(tmpdir(), 'dist-')), site = await serve(await buildBrand(id, { from, out }));
	const context = await browser.newContext({ viewport: { width: 1280, height: 1500 } }), wrong = [];
	context.on('weberror', (e) => wrong.push(e.error().message));
	context.on('console', (m) => /error|warning/.test(m.type()) && !/GPU stall/.test(m.text()) && wrong.push(m.text()));
	context.on('request', (r) => !r.url().startsWith(site.url) && !/^(data|blob):/.test(r.url()) && wrong.push(`asked for ${r.url()}`));
	t.after(async () => { await context.close(); site.close(); rmSync(out, { recursive: true }); });
	const page = await context.newPage();
	await page.goto(site.url);
	await page.waitForSelector('.vd-scenes img');
	return { page, context, site, wrong };
}
async function projector(page) {
	const [screen] = await Promise.all([page.waitForEvent('popup'), page.click('[data-do=screen]')]);
	await screen.setViewportSize({ width: 640, height: 360 });
	await screen.waitForSelector('canvas');
	return screen;
}
const settings = (page) => page.evaluate(() => { const { logos, fonts, ...rest } = visualiserDesk.settings; return JSON.parse(JSON.stringify({ ...rest, logos: logos.length })); });
const sound = (page) => page.evaluate(() => { const { play, flow, drop, dropId, held } = visualiserDesk.frame(); return { play, flow, drop, dropId, held }; });
const shown = (screen) => screen.locator('.vs canvas').screenshot({ type: 'jpeg', quality: 60 });
const placed = (page) => page.evaluate(() => [...document.querySelectorAll('.vl-logo.on')].map((e) => `${e.textContent} ${e.style.left} ${e.style.top}`));

describe('pages', { concurrency: 3 }, () => {
	for (const id of listBrands()) test(`${id}: every scene draws and the projector follows`, async (t) => {
		const { page, wrong } = await open(t, id), { brand } = loadBrand(id);
		assert.equal(await page.title(), brand.title);
		assert.ok((await page.textContent('header')).trim().startsWith(brand.name));
		assert.equal(await page.evaluate(() => [...document.querySelectorAll('img')].filter((i) => !i.naturalWidth).length), 0, 'pictures that did not load');
		const screen = await projector(page), seen = new Set();
		await page.click('[data-do=demo]');
		for (const [i, scene] of brand.scenes.entries()) {
			await page.keyboard.press(String(i + 1));
			assert.equal((await settings(page)).scene, scene.id);
			await screen.waitForTimeout(2200);
			const picture = await shown(screen);
			assert.ok(picture.length > 3000, `${scene.id} is not empty (${picture.length} bytes)`);
			seen.add(picture.toString('base64'));
		}
		assert.equal(seen.size, brand.scenes.length);
		assert.deepEqual(wrong, []);
	});

	test('a client with a look of its own', async (t) => {
		const { page, context, site, wrong } = await open(t, 'client', CLIENT);
		await page.waitForFunction(() => visualiserDesk.settings.logos.length === 2);
		assert.equal(await page.getAttribute('.vd-logo', 'href'), 'https://example.com/?a=1&b=2');
		assert.equal(await page.getAttribute('.vd-logo img', 'alt'), 'Bar & <Grill>');
		assert.equal(await page.textContent('h1'), 'Light show');
		assert.equal(await page.title(), 'Bar & <Grill> light show');
		assert.deepEqual(await page.locator('.vd-scenes span').allTextContents(), ['1Sparks', '2Weave']);
		assert.deepEqual(await page.evaluate(() => { const s = getComputedStyle(document.querySelector('.vd')); return [s.backgroundColor, s.color, getComputedStyle(document.documentElement).colorScheme]; }), ['rgb(251, 250, 244)', 'rgb(20, 33, 61)', 'light']);
		assert.ok(await page.evaluate(() => document.fonts.check('300 15px House')), 'its own typeface is there');
		const s = await settings(page);
		assert.deepEqual([s.word, s.auto, s.glow, s.palette, s.font, s.scene], ['Doors at 9', 0, 0.5, 'house', 'house', 'embers']);
		assert.equal((await page.evaluate(() => Object.keys(localStorage))).every((k) => k.startsWith('client-')), true);
		// a light too dark to see is made brighter, in the same hue
		assert.match(await page.getAttribute('[data-palette=house] i', 'style'), /#802850/);
		const screen = await projector(page);
		await screen.waitForFunction(() => document.querySelectorAll('.vl-logo.on').length === 2);
		assert.equal(await screen.title(), 'Bar & <Grill> light show, projector');
		// once taken away, its logos stay away
		await page.locator('.vd-logos button').first().click();
		await page.locator('.vd-logos button').first().click();
		await page.click('[data-do=logos]');
		const again = await context.newPage();
		await again.goto(site.url);
		await again.waitForSelector('.vd-scenes img');
		await again.waitForTimeout(500);
		assert.equal((await settings(again)).logos, 0);
		assert.deepEqual(wrong, []);
	});

	test('logos and texts wait for Update, colours do not', async (t) => {
		const { page, wrong } = await open(t, 'default'), screen = await projector(page);
		const before = await sound(page);
		await page.waitForTimeout(500);
		assert.deepEqual(await sound(page), before, 'nothing moves without music');
		await page.setInputFiles('.vd-file input', [logo('one.svg'), logo('two.svg')]);
		await page.waitForFunction(() => document.querySelectorAll('.vd-view .vl-logo.on').length === 2);
		await page.click('[data-do=text]');
		await page.keyboard.type('Main stage');
		await page.waitForFunction(() => document.querySelectorAll('.vd-view .vl-logo.on').length === 3);
		assert.equal((await placed(screen)).length, 0);
		await page.click('[data-do=logos]');
		await screen.waitForFunction(() => document.querySelectorAll('.vl-logo.on').length === 3);
		const there = await placed(screen), r = await page.locator('.vh-item').first().boundingBox();
		await page.mouse.move(r.x + 10, r.y + 10);
		await page.mouse.down();
		await page.mouse.move(r.x + 60, r.y - 120, { steps: 5 });
		await page.mouse.up();
		await screen.waitForTimeout(300);
		assert.deepEqual(await placed(screen), there, 'dragging is not seen on the projector');
		await page.click('[data-line=bottom]');
		const bottoms = await page.evaluate(() => [...document.querySelectorAll('.vh-item')].map((e) => Math.round(e.getBoundingClientRect().bottom)));
		assert.equal(new Set(bottoms).size, 1, 'lined up');
		await page.fill('[data-color="1"]', '#19d3a2');
		const s = await settings(page);
		assert.deepEqual([s.palette, s.colors[1]], ['custom', '#19d3a2']);
		await page.fill('#vd-name', 'DJABU');
		assert.equal((await settings(page)).word, '');
		await page.keyboard.press('Enter');
		assert.equal((await settings(page)).word, 'DJABU');
		await screen.close();
		await page.reload();
		await page.waitForFunction(() => document.querySelectorAll('.vd-view .vl-logo.on').length === 3);
		assert.equal((await settings(page)).colors[1], '#19d3a2', 'kept after a reload');
		assert.deepEqual(wrong, []);
	});

	test('the drop lasts for as long as it is held, from either window', async (t) => {
		const { page, wrong } = await open(t, 'default'), screen = await projector(page);
		const pad = await page.locator('[data-do=drop]').boundingBox();
		await page.mouse.move(pad.x + 20, pad.y + 20);
		await page.mouse.down();
		await page.waitForTimeout(1500);
		let f = await sound(page);
		assert.ok(f.dropId === 1 && f.held && f.drop > 0.7, JSON.stringify(f));
		await page.mouse.up();
		await page.waitForTimeout(1500);
		f = await sound(page);
		assert.ok(!f.held && f.drop < 0.2, JSON.stringify(f));
		await screen.bringToFront();
		await screen.keyboard.down(' ');
		await screen.waitForTimeout(500);
		f = await sound(page);
		assert.ok(f.held && f.dropId === 2, JSON.stringify(f));
		await screen.keyboard.up(' ');
		await screen.waitForTimeout(100);
		assert.equal((await sound(page)).held, false);
		await screen.keyboard.press('b');
		assert.equal((await settings(page)).blackout, true);
		assert.deepEqual(wrong, []);
	});
});
