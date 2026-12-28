// What every brand can choose from: scenes, colours and typefaces. A brand's own file (brands/<name>/brand.json) picks
// from these by id, renames them, or adds its own. Plain lists, because the build reads them as well as the pages.
export const SCENES = {
	totality: { name: 'Totality', line: 'An eclipse over a lake, seen from the shore' },
	rift: { name: 'Rift', line: 'Flying down a valley, its hills made of sound' },
	weave: { name: 'Weave', line: 'Woven cloth, every ring stepping to its own sound' },
	embers: { name: 'Embers', line: 'Sparks that gather into shapes', shapes: ['sun', 'tree'] },
	mandelbrot: { name: 'Mandelbrot', line: 'An endless fall, its lines plucked like strings' },
	mandelbulb: { name: 'Mandelbulb', line: 'The same set in 3D, its folds glowing with the sound' }
};
/** Shapes the sparks of Embers know by themselves. A brand can add files of its own. */
export const SHAPES = ['sun', 'tree'];

// dark: behind everything, lines: the drawn lines and the text, light: the light and its glow, haze: the deeper colour further out
export const PALETTES = {
	gold: { name: 'Gold', dark: '#100e0c', lines: '#fbeed6', light: '#f3ae4b', haze: '#e2551c' },
	ember: { name: 'Campfire', dark: '#140a07', lines: '#ffdcae', light: '#ff7a2b', haze: '#d3230f' },
	moon: { name: 'Moonlight', dark: '#0a0e13', lines: '#eef2f4', light: '#a9c3d6', haze: '#d9a95a' },
	floor: { name: 'Dance floor', dark: '#0f0917', lines: '#ffe6f6', light: '#ff4aa6', haze: '#4a63ff' }
};

export const FONTS = {
	wide: { name: 'Wide', family: 'Unbounded', style: '500' },
	poster: { name: 'Poster', family: 'Anton', style: '400' },
	serif: { name: 'Serif', family: 'Instrument Serif', style: 'italic 400' },
	machine: { name: 'Machine', family: 'Michroma', style: '400' },
	bent: { name: 'Bent', family: 'Syne', style: '800' },
	heavy: { name: 'Heavy', family: 'Dela Gothic One', style: '400' },
	black: { name: 'Blackletter', family: 'Pirata One', style: '400' },
	pixel: { name: 'Pixel', family: 'Silkscreen', style: '400' }
};

/** The colours and typefaces of the controls. */
export const THEME = { background: '#16181b', text: '#f1f3f5', accent: '#86b8ff', display: 'Inter Tight', body: 'Inter Tight' };
