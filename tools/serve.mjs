// A small local web server for a built folder, for trying it out and for the tests.
import { createServer } from 'http';
import { readFile } from 'fs/promises';
import { extname, join, normalize } from 'path';

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
export function serve(folder, port = 0) {
	const server = createServer(async (ask, answer) => {
		const path = normalize(decodeURIComponent(new URL(ask.url, 'http://localhost').pathname));
		try {
			const file = await readFile(join(folder, path.endsWith('/') ? `${path}index.html` : path));
			answer.writeHead(200, { 'content-type': TYPES[extname(path) || '.html'] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(file);
		} catch { answer.writeHead(404).end('Not found'); }
	});
	return new Promise((done, fail) => {
		server.on('error', fail);
		server.listen(port, 'localhost', () => done({ url: `http://localhost:${server.address().port}/`, close: () => { server.closeAllConnections(); server.close(); } }));
	});
}
