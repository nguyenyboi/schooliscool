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
| `js/global.js`, `js/firebase-config.js`, `firebase/database.rules.json` | Chat with real people, the Firebase project it uses, and what everyone is allowed to do |
| `js/ai.js` | Loads and runs the AI |
| `js/prefs.js`, `js/settings.js` | Saved settings, and the Settings tab |
| `model/` | SmolLM2-360M-Instruct (Q4_K_M GGUF), split into 45 MB parts for GitHub |
| `vendor/` | wllama 4.1.0, which runs llama.cpp in the browser |
| `img/covers/` | One cover per game, numbered by position in `games.js`. Add one when you add a game. |

## Licenses

SmolLM2: Apache 2.0. wllama: MIT. Figtree and Cabin Sketch: OFL. Game icons: Twemoji, CC BY 4.0.

## Chat with real people

It uses Firebase's free plan and stays hidden until `js/firebase-config.js` has a project in it.

1. Go to console.firebase.google.com and make a project (Analytics can be off).
2. Build > Authentication > Get started > Anonymous > Enable.
3. Build > Realtime Database > Create database > start in **locked mode**. Open its **Rules** tab, replace everything with `firebase/database.rules.json`, and press Publish.
4. Project settings (the gear) > Your apps > the `</>` icon > register the app. Copy the `firebaseConfig` part into `js/firebase-config.js` as `export default { ... };`. It must include `databaseURL`. This part is public; a service account or private key is not, so never add one.
5. To be the moderator: open the chat, click your name to copy your ID, then in Realtime Database > Data add `admins` > your ID > `true` (a boolean). You get Reports, Pause chat, Delete and Ban. Clearing the browser's data gives you a new ID.

Six messages in 5 seconds is a timeout: 1 minute, then 5, 10, 15 and so on, starting over a day after the last one. The numbers are in `js/global.js` and in the rules; change both.

A ban is tied to that ID, so someone who clears their browser data can come back. Pause chat stops everyone.
