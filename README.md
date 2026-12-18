# Lantern Tide — a card duel on the night water

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/smxyxjh/lantern-tide-cards/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/smxyxjh/lantern-tide-cards/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

Entered in the make.fun bounty [Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000).

**Lantern Tide** is a complete, original card duel that runs offline in a
desktop browser from plain static files. You face the Tidekeeper across a
lantern-lit river: 30 life each, a shared 30-card deck of nineteen original
cards in five suits — Ember ▲, Tide ●, Gale ✦, Stone ■ and the rare Lantern ★,
each told apart by colour and shape, never by text alone.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No build step, no network requests, no image files — the whole look
is CSS gradients and shadows.

- **Energy** refills every turn and its cap grows 3, 4, 5 … up to 8. Spend it
  or lose it.
- **Shield** soaks damage before life does, and stacks up to 24.
- **The Tide Chain** is the golden rule: play a card whose suit matches the
  previous card you played this turn and its main number grows by **+2** — so
  the order of your hand matters as much as its contents.
- Cards deal damage (some in several hits), raise shield, heal, draw more
  cards, or refund energy. When a deck runs dry, the discard pile is
  reshuffled back in.
- The **Tidekeeper** is a greedy but readable opponent: it takes lethal on
  sight, heals harder when hurt, holds a heal at full life, and feeds its own
  chains. Its every play is announced in the river log, so you can plan
  against what it values.

**Controls:** click a card to play it, or press **1–7** to select a card
(press again, or **Enter**, to play it), **Space** to end your turn,
**Escape** to clear the selection. Enter also starts and restarts duels.

## Layout

- `game/index.html` — the page; loads `style.css` and the ES modules below.
- `game/cards.js` — the five suits, the nineteen cards, the deck recipe.
- `game/engine.js` — the rules and the Tidekeeper's mind; no DOM.
- `game/render.js` — title screen, table, win/loss screens as layered DOM.
- `game/main.js` — boot, mouse/keyboard input, AI pacing, screenshot states.
- `game/style.css` — the night river, the felt, the parchment cards.
- `main.ts` — copies `game/` and `screenshots/` to the output directory and
  writes `dossier.json` with the vendored make.fun library.
- `screenshots/` — title, table, victory and defeat, rendered by the game
  itself (`?shot=title|table|win|loss` reaches each state by real rules).

## License

MIT — see [LICENSE](LICENSE).
