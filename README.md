# Charlie’s Wonderland

A website for young children with two parts, the zoo and the science museum. `welcome/` is the front page. `npm run site` builds both parts and puts the whole website together in `site/` (`tools/site.js`): the front page, `zoo/` and `museum/`. `npm run deploy` puts it online at https://charlies-wonderland.netlify.app, the one address of the website (the older GitHub address only forwards there). Each Netlify upload uses some of the account's credits, so gather changes first.

## The zoo

An interactive 3D world. Part one is the zoo, and a zebra, a giraffe, a lion, an elephant, a hippo, a rhino, a gazelle, a flamingo, an ostrich, a warthog, a meerkat, a crocodile, an orca, a white whale, a dolphin, a reef shark, a hammerhead, a sea turtle, an octopus, a manta ray and a sea lion live in four homes joined by a path (a savanna, a wetland, Lion Rocks and an aquarium), each with a baby that follows it (add `#giraffe`, `#lion` and so on to the address to start with just one).

- `npm run dev`: work on it at http://localhost:5173
- `npm run build`: makes `dist/index.html`, which opens with a double-click, and `dist/animals/`, the ready-made animals. Keep the two together

`src/homes.js` is the plan of the zoo: the savanna, the wetland, Lion Rocks and the aquarium (place, size, waterhole, and the corners some animals keep to: lookout, burrow, mud, beach), and the path between them. An animal's `lives` in `src/animals/index.js` says which home is its own. `src/rocks.js` builds the lions' rocks, the papyrus and the signs.

`src/toys.js` is playtime: the ball, tyre, barrel, boxes, leaf ball, scratching posts, logs, shiny discs, mirror, mud wallow, meerkat burrow and flower wreath, and how each animal plays with its own (`step` in each game says what to do from moment to moment).

`src/keeper.js` is being the zoo keeper: choosing the right food, playtime, bath time, pictures, wishes and the zoo book (kept in this browser only). `tools/ready-animals.js` sculpts the animals while building (only the first time, or when an animal has changed; about half a minute), `src/pack.js` packs them small, and `src/sculptor.js` brings them in when the zoo opens. If a file is missing it sculpts that animal on the spot, which is slower.

To keep the picture smooth, every animal also has a light version (`src/lib/lighter.js`), used when it is far away and for its shadow; still scenery is joined into single pieces (`src/lib/fuse.js`); and on the map, shadows are redrawn every third picture and things smaller than a dot are left out.

The aquarium is one huge round tank: `src/aquarium.js` (glass, reef, kelp, fish, bubbles), `src/sea.js` (how water colours what is in it), `src/animals/swimmer.js` (how sea animals swim), `src/animals/strokes.js` (flippers, wings and arms), `src/animals/loft.js` (how they are sculpted) and `src/animals/tricks.js` (how each one eats and plays). The animals' buttons come in two kinds, on land and in water: those whose `lives` is the aquarium are in the second, all the others in the first.

`src/world.js` is the grounds, `src/peek.js` melts away fences and plants that would hide the chosen animal, `src/pond.js` the waterholes, `src/trees.js` the trees giraffes eat from, `src/animals/meals.js` how each animal eats, `src/animals/` holds one file per animal on a shared engine, `quadruped.js`, with `birds.js` for necks and wings (the rules are in `index.js`),
and `src/main.js` connects the camera, taps and buttons.

## Science museum

A separate page with its own look: http://localhost:5173/museum.html, built to `dist/museum.html`. Forty-eight things to try, for about age four, in eight rooms of six:
*Move* (ramp, magnets, balance, gears, bounce, wind), *Splash* (sink or float, ice, colors, fizzy volcano, bubbles, growing a seed), *Look* (shadows, mirror, light bulb, day and night, singing bars, growing up), *Explore* (dinosaur dig, Moon jump, rain, heartbeat, paper bridge, clay boat), *Nature* (bird beaks, ocean dive, hiding animals, bees, footprints, what rots), *Our Earth* (seasons, cleaning water, earthquake, roots and rain, wind and sun power, recycling), *Wonders* (rainbow, planets, bat, tide pool, beaver dam, snowflakes) and *Discover* (spider web, penguin huddle, flying seeds, ant trail, river, look closer). The first room is built at once, the others while the hall stands idle, or when first opened. The physics is simulated, not scripted.

`src/museum/index.js` explains how to add an exhibit; each one is a single file. House rules, from research on young children:
ask rather than tell, show gestures with a moving hand and say them aloud, let a tap do everything, no scores, nothing on screen that is not part of the science.

Every game also has a *Story* (told aloud, acted out by the objects, about a minute), a *Why?* button, name tags, one glowing button for what to try next, and a *The science* text under Grown-ups. `picture.js` does the lighting and soft shading (and drops it on slow machines), `voice.js` plays recorded speech, or the most natural voice the browser has for anything not recorded, and `things.js` holds the shared materials and objects.

The recorded voice is *Heart* (`af_heart`) from [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0), run on this computer. Each sentence is a small file in `public/voice/`, named after its own words, and `src/museum/recorded.json` lists the ones there are. **Change a sentence and its recording no longer fits:** it is then said by the browser's voice until it is recorded again (see `tools/voice/`). To take the built museum elsewhere, copy `dist/museum.html` together with `dist/voice/`.
