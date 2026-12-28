// A browser for drawing the stills and for the tests. Set CHROMIUM to use one that is already on this computer;
// otherwise Playwright's own is used (npx playwright install chromium).
import { chromium } from 'playwright';

export const openBrowser = (args = []) => chromium.launch({
	executablePath: process.env.CHROMIUM || undefined,
	args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...args] // draws without a graphics card, so the result is the same everywhere
});
