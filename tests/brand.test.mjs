// What a client's folder may say, and what happens when it says something that can't work.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { listBrands, loadBrand } from '../tools/brand.mjs';
import { SCENES, PALETTES, FONTS } from '../src/ready.js';

const dir = mkdtempSync(join(tmpdir(), 'brand-'));
after(() => rmSync(dir, { recursive: true }));
const load = (given, id = 'client') => { writeFileSync(join(dir, 'brand.json'), typeof given === 'string' ? given : JSON.stringify(given)); return loadBrand(id, dir).brand; };

test('a name is enough', () => {
	const b = load({ name: 'Club' });
	assert.equal(b.title, 'Club');
	assert.deepEqual(b.scenes.map((s) => s.id), Object.keys(SCENES));
	assert.deepEqual(b.palettes.map((p) => p.id), Object.keys(PALETTES));
	assert.deepEqual(b.fonts.map((f) => f.id), Object.keys(FONTS));
	assert.deepEqual(b.start, { scene: 'totality', palette: 'gold', font: 'wide' });
});
test('ready things can be picked, put in order and renamed', () => {
	const b = load({ name: 'Club', scenes: ['weave', { id: 'rift', name: 'Valley' }], palettes: [{ id: 'gold', haze: '#112233' }] });
	assert.deepEqual(b.scenes.map((s) => s.name), ['Weave', 'Valley']);
	assert.equal(b.scenes[1].line, SCENES.rift.line);
	assert.equal(b.palettes[0].haze, '#112233');
	assert.equal(b.palettes[0].light, PALETTES.gold.light);
	assert.equal(b.start.scene, 'weave');
});
test('every brand in the repository is in order, and all its files are there', () => {
	for (const id of listBrands()) for (const file of loadBrand(id).files.values()) assert.ok(existsSync(file), `${id}: ${file}`);
});
for (const [what, given, message] of [
	['a missing name', {}, /"name" is missing/],
	['broken JSON', '{ "name": ', /JSON/],
	['a misspelt field', { name: 'x', colour: '#fff' }, /"colour" is not a field.*palettes/],
	['an unknown scene', { name: 'x', scenes: ['totalty'] }, /no "totalty".*totality/],
	['a scene twice', { name: 'x', scenes: ['rift', 'rift'] }, /"rift" is there twice/],
	['no scenes', { name: 'x', scenes: [] }, /scenes has to be a list with something in it/],
	['a file that is not there', { name: 'x', icon: 'nothing.svg' }, /there is no file nothing.svg/],
	['a file from somewhere else', { name: 'x', icon: '../../package.json' }, /outside the brand's folder/],
	['a kind of file that will not work', { name: 'x', scenes: [{ id: 'embers', shapes: ['brand.json'] }] }, /has to be one of .svg/],
	['a colour that is none', { name: 'x', theme: { accent: 'red' } }, /accent has to be a colour/],
	['text that can not be read', { name: 'x', theme: { background: '#777777' } }, /text is hard to read/],
	['an unfinished palette', { name: 'x', palettes: [{ id: 'own', lines: '#ffffff', light: '#ffffff' }] }, /"haze" is missing/],
	['a typeface that is not there', { name: 'x', theme: { display: 'Comic Sans' } }, /no typeface "Comic Sans"/],
	['a start it does not have', { name: 'x', scenes: ['rift'], start: { scene: 'weave' } }, /scene has to be one of rift/],
	['a start out of reach', { name: 'x', start: { glow: 9 } }, /glow has to be a number from 0 to 2/],
	['a home that runs something', { name: 'x', home: 'javascript:alert(1)' }, /home has to be a web address/]
]) test(`says what is wrong with ${what}`, () => assert.throws(() => load(given), message));
test('says what is wrong with the name of the folder', () => assert.throws(() => load({ name: 'x' }, 'My Club'), /small letters/));
test('names everything that is wrong at once', () => assert.throws(() => load({ colour: 1, scenes: ['a', 'b'] }), (err) => err.message.split('\n  - ').length === 5));
