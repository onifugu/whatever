# princetons coding adventure

# Meteor Parkour

A keyboard-controlled 2D space platformer with eight increasingly demanding sectors. Open **index.html** in a modern desktop browser to play. No installation or internet connection is required. Audio starts after the first interaction.

## Controls

| Key | Action |
| --- | --- |
| A / D | Move left / right |
| W / Space | Jump, hold for extra height |
| S | Fast fall |
| Esc | Pause / resume |
| R | Restart the current sector |

Green beacons save expedition progress. Blue platforms move, including vertically in later sectors. Purple platforms crumble after landing. Avoid the falling orange meteors. Orange impact markers warn where a meteor will land. Death briefly flashes the screen red. Optional upper ledges offer alternate routes through selected gaps.

Reach the center of the alien vessel's platform to begin docking. Completing an expedition unlocks the next sector. Landing and death impacts shake the scene, and settings can disable the shake and docking motion.

## Time trials

Choose **Time Trials** from the main menu to race any sector. The clock starts on the first movement or jump and stops at the docking trigger. Pausing freezes the clock. Falls and hazard hits restart the attempt from the beginning. A completed personal best saves a ghost that appears on later attempts. Meteor showers use repeatable random patterns on each attempt. Ghost visibility can be toggled in settings.

Records, unlocks and settings are saved in browser storage when available. Trial records are stored locally on the device.

## Project structure

- `index.html` and `styles.css` provide the responsive interface.
- `js/levels.js` defines courses, moving platforms and hazards.
- `js/physics.js` implements fixed-step movement and swept platform landing.
- `js/render.js` draws pixel art, hazards, ghosts and docking effects.
- `js/audio.js` synthesizes original ambient music and effects with Web Audio.
- `js/trials.js` manages personal bests and ghost recordings.
- `js/game.js` coordinates input, menus, checkpoints and progression.

Platforms are one-way surfaces. The astronaut can jump through them from below and land on their tops.

## Tests

With Node.js installed, run these commands from the project directory.

```sh
node tests/physics.test.cjs
node tests/game.test.cjs
```

The tests cover movement, collisions, hazard-aware course reachability, optional ledges, game state transitions, trial resets and ghost playback. Integration tests use a simulated DOM.
