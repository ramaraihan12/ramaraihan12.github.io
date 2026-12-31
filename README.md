# ramaraihan12.github.io

Live at **https://ramaraihan.is-a.dev**

[![The start of the street: my name in neon tubes on a gate, with wet asphalt and lit shops behind it](docs/gate.webp)](https://ramaraihan.is-a.dev)

My personal site. I'm a full-stack developer building AI apps, and the site is a street in Salatiga on a rainy evening, drawn in 3D as you scroll. Every project with public code has its own place on it: a till in a small shop, a coffee bean counter, a giant letter box, an evening class. In most of them you can make something go wrong, like cutting the internet at the till or opening a pull request that makes an AI app worse, and watch what the project does about it. At the end is the pos ronda, the night-watch post, with a few words about me and how to reach me.

![warung-pos with the internet cut: three sales are waiting on the till, and the counter for the shop's books still says 0](docs/warung-pos-offline.webp)

## What's real and what isn't

- The places are small simulations. They follow the rules of the real project, but nothing on the page talks to the real one. The links on each wall go to the real project.
- The question at the pos ronda, "Who is Rama Raihan?", is answered from notes. The token IDs come from the embedding model's own tokenizer (`Qwen/Qwen3-Embedding-0.6B` on Hugging Face). Neither of my names is in its vocabulary, so both get split in two.
- The scores come from `qwen3-embedding:0.6b`, run on my laptop through Ollama. `scripts/embed_notes.py` embeds the 51 notes in `scripts/notes.json` and ranks them by cosine similarity. Each note gets a one-line header with my name before it's embedded. Without it, notes like "I deploy my own apps..." don't say whose they are, and they lose to random stack notes.
- The answer itself is not generated. I wrote it from the five notes that came back.
- The questions under "Ask me something else" were embedded ahead of time and scored against the same 51 notes. Each note is a house on the hill behind the post, and when you pick a question, the houses that match put their lights on. Nothing you pick is sent anywhere.
- Closer is a small game: one question, two of my notes, and you pick the one the model scores closer. Both scores are real. Some pairs are traps where the lower note shares a word with the question.

## How it works

- One page, exported to plain HTML, CSS and JS at build time (`output: "export"`). No server and no database. The scene fetches its files from the same site, and the full version of a place only when you get near it.
- Each project has a folder in `src/places/`. `sim.ts` holds the rules as plain logic, with no DOM and no WebGL. `view.ts` shows that state in the scene. The buttons and the text on the wall read the same `sim.ts`.
- On a wide screen the camera walks along the street and each wall comes up beside it. On a phone the pictures and the walls take turns and move with the page like any other content.
- Every wall is normal HTML underneath: headings, links, buttons and a status line that screen readers hear. With reduced motion the camera cuts instead of walking. Without WebGL everything still works over a still picture. Without JavaScript you can still read every project and follow every link, but the simulations, the question picker and the game don't run.
- The bar at the bottom has the street directory, the sound (off until you ask for it, and made in the browser, not recorded), and the main switch, which cuts the power of the whole street.
- Most words live in `src/content/`: `copy.ts` has the headings and buttons, `projects.ts` and `stack.ts` the lists, `street.ts` the line painted under each name. What a simulation says is in its `sim.ts`, and the signs inside the scene are in `scripts/world/places/`, or in `view.ts` for the few that can go dark. Counts are read from the data, so a heading can't say "eight" when there are nine.

### The engine

- `src/world/` is WebGL2 written by hand, with no 3D library. It draws the places, people, rain, wet reflections, neon tubes and wires in one canvas. `gfx.ts` talks to the graphics card, `shaders.ts` has the shaders, and `index.ts` runs the street.
- It measures its own frames. When a device can't keep up, it draws at a lower resolution. When the camera stands still and the graphics card has time to spare, it steps up toward the screen's own resolution (`sharp.ts`).
- The people have a small skeleton and move toward goals: a hand reaches for a thing, and they step closer if it's too far. That's in `rig.ts`.
- A place you haven't come near is a picture of itself on a coarse relief, and all of those share one texture. The real place loads as you get close and fades in over it.

### The assets

- There are no model files. `scripts/world/` builds every place in Python: walls, shelves and signs as geometry, people and cats from distance fields, and posters and labels with Pillow.
- Blender runs as a Python module and path-traces the light into textures, once for each group of lamps. That way a group can go out in the browser and take its light with it.
- The results are small meshes (`.geo`, gzipped) and WebP textures in `public/world/`, about 9 MB for the whole street. Phones get smaller textures.
- The Open Graph card, `public/og.png`, is a picture of the real gate, taken by `scripts/world/card.py`. The title in it doesn't follow the site by itself, so take it again when the title changes.

## Stack

- Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4
- WebGL2, no 3D library
- Overpass, through `next/font`
- Python and Blender (`bpy`) for the scene, Ollama for the scores, both only at authoring time

## Run it

Needs Node 20.9 or newer (I use 24).

```bash
npm ci
npm run dev
```

Then open http://localhost:3000. To check the real output, build it and serve the `out/` folder:

```bash
npm run build
npx serve@14 out
```

The site needs no env vars. The public URL used for the canonical link, Open Graph tags and sitemap is in `src/content/site.ts`.

## Change a place

The rules and the movement are TypeScript, so a reload is enough. The building, the lamps and the people's bodies are baked. You need Python 3.11:

```bash
pip install "bpy==4.5.*" numpy pillow scikit-image playwright
playwright install chromium
python scripts/world/bake.py warung-pos --fast   # noisy, for trying things
python scripts/world/bake.py warung-pos          # the real one
```

If a building or a lamp changed, bake `edges` and then `road` too, so the pavement and the road pick up its light. The hill, the sky and the wet asphalt have scripts of their own: `far.py`, `sky.py` and `ground.py`. Then, with `npm run dev` running, take the pictures again:

```bash
python scripts/world/distant.py http://localhost:3000   # the places seen from far away
python scripts/world/stills.py http://localhost:3000    # the opening picture
python scripts/world/card.py http://localhost:3000      # the link preview card
```

`distant.py` and `stills.py` need the dev server, or a build made with `NEXT_PUBLIC_DBG=1`, because they steer the camera through a hook that a normal build leaves out. I run all of this on Windows. `distant.py` and `card.py` ask Chromium for Direct3D 11, so that flag has to change on another system.

## Add a project

1. The write-up in `src/content/projects.ts`, and the name and line for its wall in `src/content/street.ts`.
2. Its spot in the order and its colors in `src/places/paint.ts`, and the same order in `scripts/world/layout.py`. The three marked "Start here" are in `paint.ts` too.
3. The rules in `src/places/<name>/sim.ts`, listed in `src/places/index.ts`.
4. The building in `scripts/world/places/`, and what moves in `src/places/<name>/view.ts`, listed in `src/world/views.ts`. The top of `scripts/world/bake.py` has the steps.

The build stops if a project is missing from the street. With 19 projects the street is full: the last one, an open stall, took the plot beside the watch post. A 20th needs a longer street, so all of these have to grow: `RONDA` and `END` in `scripts/world/layout.py`, `END` in `src/world/layout.ts`, the 18 houses that block light in `context()` in `scripts/world/bake.py`, `U` and `CELL` in `scripts/world/distant.py`, and the 20 (19 projects and the watch post) in `src/world/cards.ts` and in `uK[20]` in `src/world/shaders.ts`.

## Update the notes

Edit `scripts/notes.json`, then rebuild the data. You need Ollama running with the embedding model pulled:

```bash
ollama pull qwen3-embedding:0.6b
uv run scripts/embed_notes.py
uv run scripts/embed_closer.py
```

`embed_notes.py` rewrites `src/content/retrieval.json` and prints the new top five. If they change, update the answer in `src/content/story.ts` so its citations still match. `embed_closer.py` rewrites `src/content/closer.json`, which the game and the "Ask me something else" picker both use.

The hill has 51 houses, one per note. With another number of notes, change the 51 in `scripts/world/far.py` and `src/world/index.ts` too, and run `far.py`.

## Checks

```bash
npm run lint && npm run build
```

The rules of the places and of the game have checks of their own, and so does the part that decides when to draw sharper. CI runs all of it on every push to `main` and every pull request:

```bash
npx tsx src/places/sims.check.ts
npx tsx src/places/warung-pos/sim.check.ts
npx tsx src/components/closer/rounds.check.ts
npx tsx src/world/sharp.check.ts
```

## Deploy

`.github/workflows/pages.yml` builds the site and publishes `out/` to GitHub Pages on every push to `main`. In the repo settings, Pages has to be set to deploy from GitHub Actions.

## Notes

- No CMS on purpose. The content changes a few times a year, and a TypeScript file is easier to review than a dashboard.
- The project list is hand-written, not pulled from the GitHub API. Repo descriptions are often too short to explain what a project does.

## License

The code is MIT, so take whatever helps. My photo and the written content (bio, notes and project write-ups) aren't covered by it, so please don't reuse those. The font in `scripts/world/fonts` is Overpass, under the SIL Open Font License.
