# School Is Cool

A static site: 152 games, 10 tools, a proxy launcher, an offline AI, a bot chatroom and settings. No build step.

Live at https://thathackerroblox.github.io/schooliscool/ once GitHub Pages is on.

## Run locally

    python3 -m http.server

Then open http://localhost:8000. Opening `index.html` directly from disk won't work, because browsers block modules there.

## Version number

Shown next to the site name. Change it in `index.html` (`id="version"`) with each update: the last number for fixes, the middle one for new features. Bump `?v=` there and the cache name in `sw.js` too.

## Where things are

| Path | What it does |
| --- | --- |
| `js/links.js` | Proxy links, by group. Edit this to add or remove some. |
| `js/games.js`, `js/arcade.js` | The games (from neon-arcade), and the browser and player around them |
| `js/search.js` | Search everything (Ctrl+K) |
| `js/level.js` | Levels, daily challenges, streaks and achievements |
| `js/graph.js` | Graphing calculator |
| `js/safety.js` | Restrictions for the AI and chat: the word lists and rules |
| `js/tools2.js` | Flashcards, to-do list, focus timer and more tools |
| `manifest.webmanifest` | Lets people install the site as an app |
| `js/season.js`, `js/scenery.js`, `js/ice.js` | The Main tab: how the seasonal scene moves, the drawings and messages for each season, and the cracking ice |
| `js/logos.js` | Device logos shown next to the version number |
| `js/background.js` | The 13 animated backgrounds |
| `js/lines.js` | 1,100+ extra lines for the bots, in plain text so more are easy to add |
| `js/math.js` | Works out math asked in normal words, with steps, without the AI |
| `js/chat.js`, `js/brain.js` | The bots and their scenes, and how they understand and answer you |
| `js/people.js` | Random bot names, personalities, and what they say when they join or leave |
| `js/ai.js` | Loads and runs the AI |
| `js/prefs.js`, `js/settings.js` | Saved settings, and the Settings tab |
| `model/` | SmolLM2-360M-Instruct (Q4_K_M GGUF), split into 45 MB parts for GitHub |
| `vendor/` | wllama 4.1.0, which runs llama.cpp in the browser |
| `img/covers/` | One cover per game, numbered by position in `games.js`. Add one when you add a game. |

## Licenses

SmolLM2: Apache 2.0. wllama: MIT. Figtree and Cabin Sketch: OFL. Game icons: Twemoji, CC BY 4.0.
