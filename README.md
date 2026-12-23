# Saltwater Kings

An open-world crime game for the phone browser, drawn as pixel art over a real 3D island. This is stage 1, the street test: one island, Pelican Key, by day, sunset and night. You walk, take cars, drive, drift, fight and switch between two heroes, Irfan and Khalisa, among a big crowd and traffic that obeys the lights.

Stories, missions, police stars, weapons, shops and homes come in later stages.

## Play

| | On foot | In a car |
|---|---|---|
| Touch | Drag on the left side to walk, further to run. Buttons on the right. | Drag to point the car. Brake, Drift, Get out, Horn. |
| Keyboard | WASD, Shift to run, F to take a car, J to punch, Space to jump | WASD, Space to drift, X to brake, H for the horn, F to get out |
| Controller | Left stick, B to run, Y to take a car, X to punch, A to jump | Left stick, R2 gas, L2 brake, A to drift, Y to get out |

Tab, LB or the picture on the right switches hero. Esc, Start or the pause button opens the menu, with settings and a smoothness test.

## Work on it

```
npm install
npm run dev        # http://localhost:5173
npm test           # the simulation, without a browser
npm run build
```

Everything on screen is made by code: there are no picture, model or sound files. See `AGENTS.md` for how the parts fit together.
