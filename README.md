# LANTERN LABYRINTH — 3 timed mazes · fog mapping · keys & traps · shifting gates · click-to-route

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/joyrichh/makefun-best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/joyrichh/makefun-best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

A lantern-lit maze with a living map. Explore through the fog, collect the keys, avoid snares, and reach the beacon before the walls turn.

## Play

From `entry/` (or the submission root), run `python3 -m http.server 8931`, then open `http://127.0.0.1:8931/game/index.html` in desktop Chrome. The game uses JavaScript modules, so serve it over HTTP rather than opening a `file://` URL. Move with WASD or the arrow keys. Click any revealed tile to plot a route through the charted maze. Find every key to unlock the exit; traps immediately cost eight seconds, and the bell countdown warns when the shortcut gates shift. The minimap draws charted corridor connections, gold closed gates, cyan open gates, a cyan exit ring, and a gold player dot. The clock, steps, score, key/trap counts, gate countdown, and minimap stay visible after a win or timeout, with a compact report in the sidebar. Press `R` or click the report to restart after a run.

## Screenshots

Screenshot capture order is `?shot=1` for the cover: a mostly charted mid-run with the key collected, a three-second wall-shift warning, a visible click-route to the beacon, a filled minimap, and the full HUD. `?shot=2` stages the level start with a generous revealed region and visible beacon. `?shot=3` stages the final exit reached with the normal HUD intact and a compact sidebar report. These deterministic scenes freeze the gameplay clock and reveal extra tiles only when a `shot` parameter is supplied; normal gameplay keeps its exploration fog.

[Competition page](https://make.fun/bounty/best-maze-game-20261212-1200)
