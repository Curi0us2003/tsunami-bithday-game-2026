# ECHOES OF US
### A JOURNEY THROUGH OUR UNIVERSE

*"Somewhere among the stars, every memory finds its way home."*

A cinematic 2D spaceship adventure made as a birthday gift. She plays **Luna**, a small hover-robot. Her companion **Bolt** follows her everywhere: he points out consoles, sniffs out hidden keepsakes, cheers her on and gives hints. Together they cross the ship *The Little Universe*. Every mission restores a memory with real photographs, and the last one opens the birthday surprise.

The characters, ship, art and music are all original: drawn and synthesized in code, with no third-party assets.

---

## Quick start (no coding needed, Windows)

Double-click **`Echoes of Us`** (`Echoes of Us.exe`, the one with the logo). That's it.

- **First time:** it installs what's missing (Node.js and the game's parts), builds the game and opens it. It needs internet and takes a few minutes.
- **After that:** it skips setup and opens the game in a browser tab within seconds. Keep the small black window open while playing.
- **Why an `.exe`:** it's a tiny launcher that gives the game its icon (a `.bat` file can't have one). It runs `scripts\launcher.bat`, which does the actual setup. To rebuild it, run `scripts\launcher\build.cmd`, which uses the C# compiler built into Windows.

See `HOW TO PLAY.txt` for the plain-language version.

## Quick start (developers)

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install          # once
npm run dev          # play while editing, at http://localhost:5173 (live reload)
npm run build        # production build → dist/
python app.py        # serve dist/ at http://localhost:8000   (or: npm run preview)
```

**Developer test mode:** open `?dev=1`, e.g. `http://localhost:5173/?dev=1`. This adds a Level Select to the main menu, lets **F9** solve the open mission, and exposes `window.__OF` for tests. Without it, missions can only be reached by finishing the earlier ones.

---

## Adding your photographs, messages and birthday letter

**Everything personal lives in two files**, both loaded at runtime (after building you can edit the copies in `dist/` directly):
- [`public/birthday.config.js`](public/birthday.config.js): names, date, the 13 memories, the letter.
- [`public/gallery.config.js`](public/gallery.config.js): the photo captions for the **Through My Eyes** gallery and the favourite photos in the finale.

### Photos
1. Put your images in **`public/memories/`** (after building: `dist/memories/`).
2. Write their names into the config:

```js
{ // 3 · Mission 3 · THE SILENT CODE
  title: "Our First Trip",
  mission: "",                                     // "" = use the mission's own name
  date: "",                                        // "" = hidden
  photos: ["memories/3.1.jpg", "memories/3.2.jpg"], // first = main photo, the rest form its carousel
  caption: "Our first trip together.",
  message: "",                                     // longer note; a blank line (

) starts a new paragraph
},
```

- JPG, PNG or WebP, portrait or landscape. Aspect ratios are always preserved. A memory with several photos shows a carousel (arrows, ←/→, swipe, gentle auto-advance), and every photo opens full screen.
- A missing or misspelled file never breaks anything. A holographic "PHOTO NOT FOUND" frame shows the file name so you can fix it.
- About 1600–2000 px on the long side keeps the game fast.

### The 13 memories
Missions restore them in order; some missions restore more than one:

| Mission | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|---|
| Memories | 0 | 1 | 2 | 3 | 4, 5 | 6 | 7 | 8, 9, 10 | 11, 12 |

### Through My Eyes (her gallery)
A captioned photo wall in the Memory Archive that opens once the journey is complete. Edit `her: [...]` in `gallery.config.js`. Each line is `{ image: "memories/She-0.jpg", caption: "" }`. Captions show under each photo and in the full-screen viewer. `ours: [...]` lists your favourite photos together; they float around the two robots in the finale.

### The ending
- `birthdayLine`: the line under "HAPPY BIRTHDAY, [NAME]".
- `endingLine`: the final words over the stargazing scene.
- `finalLetter: { title, message, signature, image }`: the letter behind **ONE MORE MEMORY?**

### Everything else
`herName`, `fromName`, `birthdayDate`, `gameTitle`, `gameSubtitle`, `tagline`, the robot names and colour, and optional songs (`music: { menu, explore, mission, final }`, files in `public/audio/`).

---

## The missions

| # | Mission | Location | Challenge |
|---|---|---|---|
| 0 | First Contact | Observation Deck | Cinematic wake-up, then the boot-diagnostics console (tutorial) |
| 1 | The Last Spark | Engineering Room | Rotate circuit tiles to route power, with a move budget and growing grids |
| 2 | Fragments of Yesterday | Memory Archive | Memory sequences with timed recall, glitch distractors, shuffles and reverse rounds |
| 3 | The Silent Code | Security Chamber | Read clue terminals and deduce the code (exactly one solution) |
| 4 | Dance Through the Stars | External Airlock | Real-time asteroid flight with hull, checkpoints and stardust |
| 5 | Lost in Transmission | Communications Room | Align frequency and phase bands through interference |
| 6 | The Ghost in the Machine | Central Spaceship | Collect evidence across the ship, discard unreliable clues, accuse a suspect |
| 7 | The Heart of Everything | Memory Core | Four stages: core circuit, final sequence, core tunnel, final transmission |
| 8 | Forever Starts Here | Final Observation Deck | Align the Memory Core's rings, then the six-scene ending |

**Every mission has:**
- a cinematic title card (name, location, briefing, objectives)
- real gameplay
- results with an S–C rating and bonus objectives
- a celebration, then the glowing fragment that becomes the photograph
- the memory card, after which the memory is saved to the archive

**The ending:**
1. **The Reboot:** the camera visits the core as the ship lights up room by room.
2. **The Reunion:** the two robots meet at the window.
3. **The Memories:** every photo orbits them as a hologram.
4. **The Birthday Surprise:** the photos fold into a heart around the birthday message.
5. **The Final Letter:** the envelope "ONE MORE MEMORY?" opens into the letter.
6. **The Ending:** the two of them watching the stars, with *Revisit our memories / Explore again / Main menu*.

**The Memory Archive** opens from the main menu, the HUD (💗 or **Tab**), or the terminal inside the Memory Archive room. Floating holographic photos, mysterious silhouettes for locked memories, every photo gallery, ratings, achievements, and the birthday letter once she has earned it.

**Difficulty** is fixed at **Hard** (there is no difficulty choice). The game still contains Normal and Insane tunings, which change real mechanics:
- puzzle size and rules, timers, attempts, distractors
- drones: on Normal they only patrol; on Hard and Insane they spot her and hunt
- how far she can see in the dark
- hints, which are off on Insane

Puzzles are generated and checked by solvers, so they are hard but never luck-based.

**Controls:**

| Action | Key |
|---|---|
| Move | **WASD** / arrows |
| Interact | **E** |
| Map | **M** |
| Hint | **H** |
| Memory Archive | **Tab** |
| Pause | **Esc** |

On phones there is a virtual joystick (drag on the left side) and **USE / MAP / ? / ❚❚** buttons. Progress, memories, keepsakes, achievements and settings save in the browser (localStorage).

---

## Her birthday (every year)

The game knows the date from `birthdayDate` in the config ("27th December") and uses the device's own clock.

- **On the eve:** a countdown appears during the last hour before midnight ("Tsunami's birthday begins in 59:59"). For the last 10 seconds it shows big numbers in the middle of the screen.
- **At 12:00 AM:** whatever she's doing pauses and the celebration starts. It has fireworks, the robots dancing in party hats, "Happy Birthday" playing, a cake with candles she taps (or presses Space) to blow out, a wish, a confetti burst, and your `birthdayLine` from you. Then everything carries on where she left off.
- **If the game wasn't open at midnight,** the celebration plays the first time she opens it that day. It plays once per year.
- **All day on 27 December:**
  - a birthday ribbon on screen and the title tagline turns into "🎂 Happy Birthday, Tsunami! 🎂"
  - fireworks outside the windows of both ships, confetti, and party hats on Luna and Bolt
  - Bolt gets extra birthday lines
  - a cake in the Carefree Ship's Grand Atrium replays the candles
- **To try it any day:** add `?bday=1` to the address (it's her birthday now) or `?bday=soon` (midnight in 15 seconds). For example, use `http://localhost:8000/?bday=soon`.

## The Carefree Ship

A second, bigger ship on the main menu (**The Carefree Ship 🔒**) with no missions and no failing. It's for wandering around together.

**Getting in (every visit):** there is one lock, a **4×4 photo puzzle** made from a random photo in `ours` (`gallery.config.js`). She taps two pieces to swap them, and can use **Peek** or **Reshuffle**. Inside, every door is open.

The date question is still in `carefree` in `birthday.config.js` (question, hint, answer as `DD/MM/YYYY`) but is switched off. Set `askDate: true` to ask it before the puzzle.

**On board:**
- **14 rooms.** About 30% wider and almost twice as tall as the story ship (about 2.5× the area). The new bottom row has the **Hamster Habitat** (Rio & Riri), the **Hall of Fame** and the **Holo Cinema**.
- **Five arcade games, with one in each corner:**
  - Star Catcher (Pixel Arcade)
  - Photo Match with her photos (Starlight Lounge)
  - Whack-a-Glitch (Bubble Bay)
  - Bolt Says (Music Deck)
  - Memory Quiz, which asks which memory a photo is from (Pixel Arcade)

  High scores are saved.
- **The Hall of Fame room.** It has one framed board per memory with **every one of its photos**, 13 boards in all. Pressing **E** opens the memory full screen, with Bolt explaining it and the memory's message.
- **Photo walls in the corridors and the atrium.** Each has 1–3 random photos (memories, her gallery and your favourites), reshuffled every visit. Bolt comments on them as she walks past.
- **Random feel-good events, about once a minute:**
  - a reactor "meltdown": give the reactor a pat, or it makes popcorn
  - a gravity glitch
  - a disco malfunction
  - a meteor shower
  - a bubble leak
  - a power nap with Bolt's flashlight
  - a stowaway space kitten
- **Things to do (about 30):**
  - feed and pet Rio & Riri
  - watch "our movie", a slideshow of every photo, in the Holo Cinema, and grab popcorn
  - take a photo-booth polaroid of Luna & Bolt, which she can save
  - toss a coin in the wishing fountain
  - play hide & seek with Bolt, with warmer and colder hints
  - find constellations through the telescope
  - cook a (silly) dish, or open a fortune cookie
  - have a pillow fight
  - write pages in a shared diary, which are saved
  - blow bubbles
  - plant seeds; the flowers stay and the garden grows over visits
  - dance on the light floor
  - sit together on the sofa
  - win plushies from the claw machine, which builds a collection
  - water the plants, nap, get snacks, read books, play the piano, start the jukebox

  **M** or the atrium directory shows the map.
- **Click Luna or Bolt** on the title page or on either ship, or say hi to Bolt, for a reaction. There are 14 of them, including:
  - kisses (he faints from happiness)
  - a swoon where he catches her
  - hugs, dances, sneezes, flips, boops, high fives, naps and a heart
- **Luna and Bolt chat.** There are 36 little conversations, some with winks at well-known cartoons and anime. They play on both ships, and also when she says hi to Bolt.

## Deploying

`npm run build` creates a static `dist/` folder with relative paths that works on any host:

- **Netlify:** drag `dist/` onto <https://app.netlify.com/drop>.
- **Vercel:** `npx vercel` (build command `npm run build`, output `dist`).
- **GitHub Pages:** publish `dist/` (e.g. a `gh-pages` branch).

Anyone with the link can see the photos, so don't publish anything you want to keep private.

## Tests

```bash
npm test                              # 123 unit tests: puzzle generators + solvers, maps, scoring, config, Carefree Ship, birthday clock
npm run build && npm run test:e2e     # full browser playthrough (installed Edge; --channel chrome for Chrome)
node tests/e2e/carefree.mjs           # the Carefree Ship + click reactions: gate, doors, games, Hall of Fame, activities, events, phone
node tests/e2e/birthday.mjs           # birthday mode: countdown, midnight celebration, candles, party mode on both ships
```

The end-to-end run plays the production build from the title screen to the final scene on desktop, plus a phone pass. It covers 66 checks and saves screenshots to `test-results/e2e/`. `/lab.html?puzzle=<id>&diff=hard` (dev server) opens a single mission in isolation.

## Project structure

```
public/birthday.config.js     ← your content: names, memories, letter
public/gallery.config.js      ← photo captions (Through My Eyes gallery, finale favourites)
public/icon.svg               ← the game's logo (tab icon, home-screen icon); `node scripts/make-icons.mjs` re-renders the PNG/ICO versions
public/memories/, public/audio/
src/
  main.js, game.js            game flow: missions, rewards, ending, saving
  levels.js, achievements.js, banter.js (Luna + Bolt conversations)
  carefree/  the Carefree Ship: layout, world, photo lock, arcade games, activities, events
  core/      audio, input, save, difficulty, rng, config
  world/     ship map, collision, map renderer, World (movement, companion, drones, lighting)
  entities/  sprites.js (Luna, Bolt, drones)
  missions/  missionPanel + CONTRACT.md, puzzles/<id>.js + .logic.js
  ui/        HUD, dialogue, menus/title, mission cards, photos + viewer, memory reveal + archive, finale
  styles/    tokens, base, ui, memories, carefree
tests/unit, tests/e2e
lab.html, src/lab.js          dev-only mission lab (not part of the build)
_archive/                     the first version of the game, kept for reference only
```

## Known limitations
- Fonts load from Google Fonts. Offline, the game falls back to system fonts.
- Sound starts after the first key press or tap, as browsers require.
- Saves are per browser and device.
