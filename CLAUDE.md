# How this project is put together

Plain JavaScript modules, three.js for WebGL, Vite. Pushing to `main` deploys to production on Vercel.

- `src/map.js` plans the island from a seed: streets, lanes, pavements, shops, lamps, places for people. No drawing.
- `src/sim.js` is everything that moves (heroes, cars, traffic, crowd, knocked things). No DOM and no three.js, so it runs in `node --test`. It reports what happened through `sim.ev`.
- `src/pace.js` picks which of the screen's refreshes are drawn (the frame limit) and evens out the clock; `src/gauge.js` times the graphics chip.
- `src/guide.js` is the driving help: it turns a rough thumb direction into following the street, taking turns and passing cars.
- `src/geo.js`, `props.js`, `buildings.js`, `cars.js`, `people.js` build all shapes. Everything is real 3D; never use flat pictures.
- `src/world.js` sorts the still things into squares; `src/show.js` draws what the simulation holds.
- `src/gfx.js` draws small (about 360 pixels tall) in steps, then enlarges: shadows, colour, lamps, light and outlines, glow. All shaders are here.
- `src/main.js` ties it together: camera, events to effects and sounds, title, pause, smoothness test. `src/hud.js` + `style.css` are the screen display and menus. `src/input.js` covers touch, keys and controllers.
- Units are metres; x is east, z is south, yaw 0 looks south and a bigger yaw turns left.

Checks: `npm test`; `node scripts/play.mjs` plays with touch, keys and a pretend controller; `node scripts/shots.mjs phone "name=code"` takes pictures of the real game (`scripts/scenes.sh`, `action.sh` and `wide.sh` are ready-made sets); `node scripts/traffic.mjs 11` reports on traffic; `sh scripts/thumbs.sh 40 1` drives eight routes with a shaky pretend thumb and counts crashes (second number 0 turns the help off); `node scripts/sound.mjs` records the game and fails on any steady high tone; `sh scripts/phone.sh` takes the phone screens; `node scripts/rate.mjs` plays 60, 90 and 120 Hz screens and the Steam Deck's limiter against the real game and fails on uneven pictures.

Raise `version` in `package.json` for every release: a running game compares itself with `/version.json` and offers the update.

The game is original. No names, characters, maps, logos or music from other games, and no reference pictures in this repository.
