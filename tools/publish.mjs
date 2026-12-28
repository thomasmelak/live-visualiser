// Puts the built brands online with Cloudflare Pages, each in a project of its own: live-visualiser for the default brand
// and live-visualiser-<id> for a client. A project that is not there yet is made. .github/workflows/publish.yml runs this:
// what is on main goes to the brand's address, a pull request to a preview address of its own.
//   CLOUDFLARE_API_TOKEN=... node tools/publish.mjs --branch main
// CLOUDFLARE_ACCOUNT_ID is only needed if the token can reach more than one account.
import { appendFileSync, existsSync } from 'fs';
import { execFileSync } from 'child_process';
import { join } from 'path';
import { ROOT, listBrands } from './brand.mjs';

const WRANGLER = 'wrangler@4.177.0', at = process.argv.indexOf('--branch'), branch = at > 0 && process.argv[at + 1];
if (!branch) { console.error('Say which branch this is: --branch main'); process.exit(1); }
const env = { ...process.env };
if (!env.CLOUDFLARE_ACCOUNT_ID) delete env.CLOUDFLARE_ACCOUNT_ID;
const wrangler = (...args) => execFileSync('npx', ['--yes', WRANGLER, 'pages', ...args], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });

const list = () => Object.fromEntries(JSON.parse(wrangler('project', 'list', '--json')).map((p) => [p['Project Name'], p['Project Domains'].split(', ')]));
let there = list();
const lines = [];
for (const id of listBrands()) {
	const folder = join(ROOT, 'dist', id), name = id === 'default' ? 'live-visualiser' : `live-visualiser-${id}`;
	if (!existsSync(folder)) { console.error(`dist/${id} is not built yet: npm run build`); process.exit(1); }
	if (!there[name]) {
		console.log(wrangler('project', 'create', name, '--production-branch', 'main'));
		there = list();
	}
	const said = wrangler('deploy', folder, '--project-name', name, '--branch', branch, '--commit-dirty=true');
	console.log(said);
	// main is at the project's own address, a client's own domain if it has one. Another branch has an address that stays the same
	const own = there[name]?.at(-1), url = branch === 'main' && own ? `https://${own}` : said.match(/https:\/\/[\w.-]+\.pages\.dev/g)?.at(-1);
	lines.push(`- ${id}: ${url ?? 'published'}`);
}
if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `### Online now\n\n${lines.join('\n')}\n`);
console.log(lines.join('\n'));
