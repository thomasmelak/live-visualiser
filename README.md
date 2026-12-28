# Live visualiser

Listens to the room through a microphone or an audio interface and draws scenes in time with the music: controls on one screen, the picture on the projector. Every client gets a build of their own, with their name, logo, colours, typefaces and scenes. The result is a folder of static files with no server behind it. Nothing that is heard, typed or uploaded leaves the laptop.

```sh
npm install
npm run dev -- eclipse     # http://localhost:4173, builds again when something changes
npm run build              # every client, into dist/<client>/
npm run build -- eclipse   # just this one
npm test                   # needs a browser: npx playwright install chromium
```

## A new client

1. Make a folder `brands/<client>/`. Its name becomes part of the address and of what the browser remembers, so use small letters, digits and dashes.
2. Put a `brand.json` in it. Only `name` has to be there; everything else has a neutral default. Files are named relative to the folder.
3. `npm run dev -- <client>` to look at it. A mistake in the file stops the build with a message that says what is wrong.
4. `npm run stills -- <client>` draws the small scene pictures in the client's own colours.

```json
{
	"name": "Harbour Club",
	"product": "Visuals",
	"home": "https://example.com",
	"logo": "logo.svg",
	"icon": "icon.svg",
	"theme": { "background": "#0d1420", "text": "#f2f5f9", "accent": "#ffb454", "display": "House" },
	"fonts": [{ "id": "house", "name": "House", "file": "house.woff2" }, "poster", "serif"],
	"palettes": [{ "id": "harbour", "name": "Harbour", "lines": "#ffffff", "light": "#ffb454", "haze": "#1d6fd8" }, "moon"],
	"scenes": ["totality", { "id": "embers", "name": "Sparks", "shapes": ["sun", "logo.svg"] }, "mandelbrot"],
	"start": { "text": "Harbour Club", "bars": 32 },
	"logos": ["sponsors/one.svg"]
}
```

| Field | What it does |
| --- | --- |
| `name`, `product` | The name at the top of the controls, and what the client calls the visualiser |
| `title`, `description` | For the browser tab and for search results. Made from the name if left out |
| `home` | Where the name links to |
| `logo`, `icon` | A picture in place of the name, and the icon in the browser tab |
| `theme` | `background`, `text` and `accent` of the controls, light or dark. `display` and `body` name the typefaces of the headings and the rest |
| `scenes` | Which scenes there are, in this order. An entry is an id, or an object that also changes the `name` and the `line` that describes it |
| `shapes` (in `embers`) | What the sparks gather into, one after another: `sun`, `tree`, a picture such as the client's logo, or a `.points` file |
| `palettes` | The colours to choose from: ready ones by id, or the client's own `lines`, `light` and `haze`, with `dark` for the background if it should not be worked out. Colours too dark to see on a projector are made brighter in the same hue |
| `fonts` | The typefaces for the text on screen: ready ones by id, or a `file` with a `name` and a `style` such as `700` or `italic 400` |
| `start` | How the controls stand the first time: `scene`, `palette`, `font`, `text`, `bars` between scenes (0, 16, 32 or 64), `reaction`, `movement`, `glow`, `trails` |
| `logos` | Sponsor logos that are on screen from the start |

The ready scenes, palettes and typefaces are in `src/ready.js`. A `.points` file is a 3D model as a cloud of points: x, y and z as 16-bit whole numbers, little-endian, where 32000 is half the model's length along x. `brands/eclipse/van.points` has 12,000 of them.

## Putting it online

`.github/workflows/publish.yml` checks every change and then puts each client on Cloudflare Pages, in a project of its own: `live-visualiser` for the default brand, `live-visualiser-<client>` for the others. A new folder in `brands/` gets its project by itself. What is on `main` goes to the client's address, a pull request to a preview address, both listed in the summary of the run. It needs one repository secret, `CLOUDFLARE_API_TOKEN`, a token that may edit Cloudflare Pages, and `CLOUDFLARE_ACCOUNT_ID` too if that token can reach several accounts. A client's own domain is added to its project in Cloudflare.

`dist/<client>/` can also go on any other static host, at the root of an address or in a folder. The address has to be `https`, or the browser will not give access to the microphone.

## Running a show

- Keys, in either window: `1` to `9` scenes, `Space` drop (hold it to stay there), `B` blackout, `T` tap tempo, `N` primary text, `F` full screen.
- Text and logos reach the projector when Update is clicked, never while they are being typed or dragged.
- "Play demo track" runs through a groove, a breakdown, a riser and a drop, for trying it without a DJ.
- Settings and logos are kept in the browser, separately for each client.

## How it works

- `listener.js`: loudness per band, every new sound, kicks and hats, and tempo. Each band is measured between its own recent quietest and loudest moments, so a laptop microphone and a limited booth feed both fill the range.
- `structure.js`: whether music is playing at all, and where in the track it is: groove, breakdown, riser or drop. It learns how much bass this record's kick has, so bass notes in a breakdown are not taken for the drop.
- `story.js`: turns that into the numbers the scenes move by. All movement runs on the music's own clock, so a scene stands still when the music stops. In a breakdown the moon leaves the sun, a riser slides it back, and it reaches totality on the drop.
- `scenes.js` with `shapes.js` and `nature.js`: the scenes, in plain WebGL2. The primary text belongs to each one: it stands in the lake, is cut from the valley's contour lines, is woven into the cloth, or is made of sparks. A breakdown takes it apart and the drop brings it back.
- `mandelbrot.js` and `dive.js`: an endless fall into the Mandelbrot set. `dive.js` picks a small copy of the set at random, falls to its edge, and carries on as if the copy were the whole set, which it is a likeness of, so no two dives are the same and none ever ends. The open valleys are strung with contour lines, each plucked by its own part of the sound; the finer branches and spirals are lit like a relief. A drop only speeds up the camera. A frame only works out the rings of the picture that are new.
- `mandelbulb.js` and `plunge.js`: the same idea in three dimensions, drawn without any polygons: the formula says how far each ray may go before it can touch the surface. One ray scouts ahead for every small block, a frame sends rays for a quarter of the pixels at most, and the frames before it fill in the rest, which also smooths the edges. `plunge.js` steers the camera: it falls into the shape without end, circling a little, towards an edge or an area it chooses anew at every fifth of the size, so no two falls are the same. The point it falls to is followed through the formula in double precision, and the shader starts at the round where the picture has grown large enough, so a frame costs the same at any depth. A breakdown draws the camera back, a riser brings it in again, and a drop throws it forward. The folds glow with the sound, the deepest with the bass.
- `renderer.js` and `stage.js`: one frame, and the pace they are drawn at. A slow machine draws the scenes with fewer pixels and scales them up smoothly. While no music plays and nothing is being changed, nothing is drawn at all.
- `logos.js`, `texts.js`, `logo-layer.js`, `handles.js`: sponsor logos and extra lines of text, drawn over the picture at the screen's own resolution.
- `desk.js` and `screen.js`: the controls and the projector window, which reads the controls window directly.
- `brand.js` is all that the pages know about the client. `tools/brand.mjs` reads and checks the client's folder, `build.mjs` puts the result into the pages.

The typefaces come from the `@fontsource` packages under the SIL Open Font License and are served with the pages, licences included.
