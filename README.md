# School Is Cool

A static site: 172 games, 21 tools, a proxy launcher, an offline AI, a bot chatroom and settings. No build step.

Live at https://nguyenyboi.github.io/schooliscool/ once GitHub Pages is on.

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
| `js/games2.js`, `js/games3.js` | Newer games: boards, cards and puzzles, then the action ones |
| `js/human.js` | The "I'm not a robot" check before the site opens, and its puzzles |
| `js/motion.js` | Smooth movement: cards that lean and slide, covers that grow into their game |
| `js/disco.js`, `supabase/party.sql` | Disco lights on the whole site, and the owner's gifts in the 2D world |
| `js/bubble.js` | What both chat rooms share: pictures, replies, reactions, the emoji picker |
| `js/chat.js`, `js/brain.js` | The bots and their scenes, and how they understand and answer you |
| `js/people.js` | Random bot names, personalities, and what they say when they join or leave |
| `js/global.js`, `js/chat-server.js`, `supabase/schema.sql` | Chat with real people, the Supabase project it uses, and what everyone is allowed to do |
| `js/account.js`, `supabase/accounts.sql` | Signing in, and keeping the save in the account |
| `js/gate.js`, `js/powers.js`, `js/notice.js`, `supabase/owner.sql`, `supabase/powers.sql` | Kicking people off the site, and the panel for the owner and moderators |
| `js/os.js`, `css/os.css` | Test OS: the desktop, its windows and the browser |
| `js/osapps.js` | Apps that only exist in Test OS: Notepad, Paint, Task Manager, Personalize |
| `js/osdisk.js` | The C: drive of Test OS: folders, added files (IndexedDB), zip files, and the system files that break something when deleted |
| `js/osfiles.js` | Files and the viewer: right-click menus, adding files from the computer, the recycle bin |
| `js/osexe.js` | Runs Windows programs as part of Test OS: their windows, files and deletions are real there. They run in a sealed hidden frame: 32-bit (`vendor/wine/`) and 64-bit (`vendor/wine64/`) |
| `js/osterm.js`, `js/oscmds.js` | The Terminal, and what every Windows command does (from Microsoft's docs, CC BY 4.0) |
| `js/osmemz.js` | MEMZ.exe: a harmless pretend version that only draws on the Test OS desktop |
| `js/looks.js`, `supabase/tags.sql`, `supabase/looks.sql` | Chat profiles: tags and their styles, name colors, pictures, and the card you get by clicking someone |
| `js/names.js`, `supabase/names.sql` | Picking a chat name, and the list of what isn't allowed in one |
| `js/world.js`, `js/music.js`, `supabase/world.sql` | The 2D world, and music for everyone |
| `js/worldmap.js`, `js/worldart.js` | The world's map, obbies and movement, and how it's drawn |
| `supabase/runs.sql` | Recorded obby runs, and trolls for moderators and the owner |
| `js/ai.js` | Loads and runs the AI |
| `js/prefs.js`, `js/settings.js` | Saved settings, and the Settings tab |
| `model/` | The two AIs, Qwen3.5-0.8B (Smart) and SmolLM2-360M-Instruct (Fast), both Q4_K_M GGUF, split into 45 MB parts for GitHub |
| `vendor/` | wllama 4.1.0, which runs llama.cpp in the browser, and `wine/`, which runs Windows programs (see its README) |
| `img/covers/` | One cover per game, numbered by position in `G`. Add one when you add a game, and give the game a kind in `js/arcade.js`. |

## Licenses

Qwen3.5 and SmolLM2: Apache 2.0. wllama: MIT. Boxedwine: GPL 2, with Wine: LGPL 2.1 (sources in `vendor/wine/README.md`). Figtree and Cabin Sketch: OFL. Game icons: Twemoji, CC BY 4.0.

## Chat with real people

It uses a free Supabase project. `js/chat-server.js` has its address and public key; put `null` there to hide the chat. To use another project, run `supabase/schema.sql`, `supabase/accounts.sql`, `supabase/owner.sql`, `supabase/powers.sql`, `supabase/world.sql`, `supabase/names.sql`, `supabase/refresh.sql`, `supabase/replies.sql`, `supabase/tags.sql`, `supabase/looks.sql`, `supabase/runs.sql`, `supabase/party.sql` and `supabase/gears.sql`, in that order, in its SQL editor and change those two. Never add a secret or `service_role` key.

The owner has a panel (Owner powers, in Chat and in Settings) to ban, mute, kick people off the whole site, bring them back, pick moderators and see the history. It can also warn people, give out tags and new names, post an announcement on the site, pin a message, turn on slow mode, block words, clear the chat and set off effects. To set the owner, run this in the SQL editor with their chat name:

```sql
update chat.users set admin = true, owner = true where name = 'SleepyWaffle482';
```

Kicking works on people who joined the chat or have an account, and like a ban it is tied to that browser or account. The site itself is plain files, so someone who clears their data can open it again as a new person.

Six messages in 5 seconds is a timeout: 1 minute, then 5, 10, 15 and so on, starting over a day after the last one (`chat_send` in the schema). Messages are deleted after a day, every hour. A ban is tied to that browser, so someone who clears its data can come back; Pause chat stops everyone. Supabase pauses free projects that nobody uses for about a week; press Restore in its dashboard.

The owner can also teleport everyone to a 2D world (`js/world.js`) and play MP3s for the whole site (`js/music.js`). The free plan has 2 million live messages a month, 100 a second, and 5 GB of downloads a month, so keep the world open only while it's used and prefer small MP3s.

## Accounts

A username and password in Settings. Passwords can't be read back by anyone, including you: only a bcrypt hash is stored. If someone forgets theirs, set a new one in the SQL editor and tell them to change it:

```sql
update chat.accounts set pass = chat.lock('a new password'), fails = 0 where lower(name) = lower('their_username');
```
