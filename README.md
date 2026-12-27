# WebLab Flappy

Flying game for the WebLab Arcade. TypeScript and Canvas, no runtime dependencies, 53 KB compressed.

To play it now, open `dist/weblab-flappy/index.html` with a double-click.

## Run it locally

Needs Node.js 22.18 or newer.

```bash
npm install
npm run dev            # development server; open the address it prints
```

## Production build

```bash
npm run build          # type check, then dist/weblab-flappy/
```

| File in `dist/weblab-flappy/` | Use | Size | Compressed |
|---|---|---|---|
| `weblab-flappy.js` | The game as a module, for A or any other page | 104 KB | 53 KB |
| `weblab-flappy.d.ts` | Types for the module | 2 KB | |
| `index.html` | Complete stand-alone page, for B | 164 KB | 97 KB |

Code, styles and mascots are inside these files. There is nothing else to upload.

## Put it on weblab.al

Choose one. Do not combine them: both use the address `/games/weblab-flappy`.

### A. In the website's Games section (recommended)

The Games section comes with WebLab Run (`WebLab Run/integration`). Install that first, if it is not there yet. Then, in the website project (`Desktop\Web\WebLab`):

1. Copy everything in `integration/new-files/` into the project folder. It only adds `src/games/weblab-flappy/`.
2. In `src/data/games.ts`, add this line below the other cover import:

   ```ts
   import weblabFlappyCover from '../games/weblab-flappy/cover.webp'
   ```

   and this entry at the end of the `games` list:

   ```ts
   {
     slug: 'weblab-flappy',
     title: 'WebLab Flappy',
     cover: weblabFlappyCover,
     text: {
       sq: 'Fluturo me maskotën e WebLab mes pengesave dhe thyej rekordin tënd.',
       en: 'Fly the WebLab mascot through the gaps and beat your own record.',
     },
     seoTitle: { sq: 'WebLab Flappy: lojë falas online | WebLab', en: 'WebLab Flappy: Free Online Game | WebLab' },
     load: () => import('../games/weblab-flappy/weblab-flappy.js'),
   },
   ```
3. `npm run build`, then `npm run preview` to look at it.
4. Commit and push. **A push to `main` publishes the website automatically.**

The page, the menu, SEO and the sitemap follow from that entry. The game's code is downloaded only when someone opens its page.

### B. Only the game, as one file

Upload `dist/weblab-flappy/index.html` so that it is served at `/games/weblab-flappy` (in the website project: `public/games/weblab-flappy/index.html`). Its "Games" button leads to `/games`, so that page should exist.

## Use it in any page

```js
import { createGame } from './weblab-flappy.js'            // initialize

const game = createGame(document.querySelector('#game'), {
  locale: 'sq',                                            // or 'en'
  gamesUrl: '/games',                                      // or onExit: () => …
  onGameOver: ({ score, best, isRecord }) => {},
})
game.start()
game.pause()
game.resume()                                              // after a 3-2-1 countdown
game.setMuted(true)
game.destroy()                                             // removes everything: listeners, sound, canvas
```

The game fills its container, so give the container a height. Its styles live in a shadow root: they cannot affect the site, and site styles cannot affect the game. It sets no global variables. Do not use an iframe: the site forbids framing (`X-Frame-Options: DENY`). All options are described in `src/arcade/types.ts`; they are the same as in WebLab Run.

It pauses by itself when the tab is hidden, the window loses focus, the game is scrolled away or the phone is turned. While paused or out of sight it draws nothing.

## How it plays

- One point per pair of obstacles. The best score is kept in the browser (`weblab-arcade:weblab-flappy:best`).
- Speed rises and gaps shrink with the score. From the 15th pair on, some openings glide up and down.
- Two friends sometimes float by in a bubble: **green** protects from one collision, **blue** makes the next four gaps wider.
- The air is equally high on every screen, so a phone and a desktop are equally hard.

To change the balance, edit `src/weblab-flappy/config.ts` and run `npm test`: it tells whether every course can still be beaten.

## Code

```
src/arcade/         loop, audio, storage and the game contract: unchanged copies from WebLab Run; tapInput.ts is new
src/weblab-flappy/  this game
  config.ts         balance: gravity, flap, speed, gaps
  world.ts          physics, spawning, difficulty, score (no drawing, no DOM)
  obstacles.ts      shapes and collision detection
  render/           mascots, obstacles, background, particles, asset loading (sprites.ts)
  ui.ts  style.css  i18n.ts  sounds.ts
  index.ts          game states: start, pause, resume, destroy
  assets/           the official mascots, cut from the two original pictures (same file as in WebLab Run)
```

## Tests

```bash
npm test               # simulated runs: always beatable, fair, exact hitboxes, same speed at any frame rate
npm run test:browser   # real browser: controls, touch, pause, sound, records, 11 screen sizes, embedding (build first)
BROWSER=chrome npm run test:browser    # default is Edge; also firefox, webkit
```
