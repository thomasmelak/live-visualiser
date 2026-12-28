// The client this build is for. The build reads brands/<name>/brand.json, checks it, fills in what it leaves out and
// puts the result here, so nothing else in src knows or cares whose visualiser it is.
import brand from 'brand';

export default brand;

const root = new URL(document.documentElement.dataset.root ?? './', document.baseURI);
/** The address of a file that came with the build, from whichever page asks. */
export const asset = (path) => new URL(path, root).href;
/** The same file, as if someone had picked it from their disk. */
export async function assetFile(path) {
	const answer = await fetch(asset(path));
	if (!answer.ok) throw new Error(`${path}: ${answer.status}`);
	const blob = await answer.blob();
	return new File([blob], path.split('/').pop(), { type: blob.type });
}
