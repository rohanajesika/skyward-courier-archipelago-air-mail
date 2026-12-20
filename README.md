# Skyward Courier — Archipelago Air Mail

A complete flight game for the make.fun best flight game bounty: six mail sorties over a
seven-island archipelago in the Kestrel K-7 mailplane. Thread target rings, drop parcels
by parachute against the wind, photograph Mount Sable, rescue a boat in a storm, fly the
night mail by lighthouse, and land on lit strips — managing throttle, fuel, hull, gear,
flaps and stall the whole way.

## Play

Serve the `game/` folder with any static server, or:

    node serve.ts

then open http://localhost:8080. No build step, no network, no libraries.

## Controls

- W/S or Shift/Ctrl or mouse wheel: throttle
- Arrow keys or mouse: bank, climb, descend (A/D also bank, Q/E rudder)
- G landing gear, F flaps, Space drop parcel, C camera (chase/cockpit/wing)
- 1–6 choose sortie, P pause, M mute, R restart

## Structure

- `game/src/config.js` — aircraft tuning, palettes, helpers
- `game/src/world.js` — archipelago heightfield, airfields, towns, weather
- `game/src/missions.js` — the six sorties and grading
- `game/src/flight-model.js` — flight physics, stall, landing judgement, parcel ballistics
- `game/src/camera.js` — chase/cockpit/wing cameras and projection
- `game/src/render-world.js` — sky, sea, terrain mesh, runways, rings, weather
- `game/src/render-aircraft.js` — the Kestrel K-7 and cockpit interior
- `game/src/render-hud.js` — compass/speed/altitude tapes, gauges, radar, menus
- `game/src/input.js`, `game/src/audio.js` — controls and procedural sound
- `main.ts` — hand-in program that writes the dossier
