// The typefaces come from the @fontsource packages (all SIL Open Font License) and are served with the pages, so the
// visualiser asks nobody else for anything and also works without the internet.
import { readFileSync } from 'fs';
import { createRequire } from 'module';
import { dirname, extname, join } from 'path';

const { resolve } = createRequire(import.meta.url);
const SHEETS = {
	Unbounded: '@fontsource-variable/unbounded/index.css',
	'Inter Tight': '@fontsource-variable/inter-tight/index.css',
	Anton: '@fontsource/anton/400.css',
	'Instrument Serif': '@fontsource/instrument-serif/400-italic.css',
	Michroma: '@fontsource/michroma/400.css',
	Syne: '@fontsource/syne/800.css',
	'Dela Gothic One': '@fontsource/dela-gothic-one/400.css',
	'Pirata One': '@fontsource/pirata-one/400.css',
	Silkscreen: '@fontsource/silkscreen/400.css',
	'Noto Sans Ethiopic': '@fontsource/noto-sans-ethiopic/500.css',
	'Noto Serif Ethiopic': '@fontsource/noto-serif-ethiopic/500.css'
};
/** Amharic in the text is drawn with these, whichever typeface it is set in. */
export const ALWAYS = ['Noto Sans Ethiopic', 'Noto Serif Ethiopic'];

/** One typeface: { css, files, latin }. at is where the files will be, seen from the page or sheet that the css goes into. */
export function face(family, at) {
	const sheet = resolve(SHEETS[family]), folder = dirname(sheet), files = new Map();
	files.set(`fonts/${family.toLowerCase().replaceAll(' ', '-')}-OFL.txt`, join(folder, 'LICENSE'));
	const css = readFileSync(sheet, 'utf8').replace(/\/\*[^]*?\*\//g, '')
		.replace(/font-family: *'[^']+'/g, `font-family: '${family}'`)
		.replace(/src: *url\(\.\/files\/([\w.-]+\.woff2)\)[^;]*;/g, (_, file) => {
			files.set(`fonts/${file}`, join(folder, 'files', file));
			return `src: url('${at}${file}') format('woff2');`;
		})
		.replace(/\s+/g, ' ').replace(/ ?([{};:,]) ?/g, '$1').trim();
	return { css, files, latin: [...files.keys()].find((f) => /-latin-(wght|\d)/.test(f)) };
}
/** A typeface of the brand's own. */
export function ownFace({ family, file, style }, root) {
	const format = { '.woff2': 'woff2', '.woff': 'woff', '.ttf': 'truetype', '.otf': 'opentype' }[extname(file).toLowerCase()];
	return `@font-face{font-family:'${family}';font-style:${/italic/.test(style) ? 'italic' : 'normal'};font-weight:100 900;font-display:swap;src:url('${root}${file}') format('${format}')}`;
}
