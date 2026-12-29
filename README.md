# princetons coding adventure

## Meteor Parkour

A self-contained, keyboard-controlled 2D space platformer. Open **index.html** in a modern desktop browser to play. No installation or internet connection is required. Audio starts after the first interaction.

### Controls

| Key | Action |
| --- | --- |
| A / D | Move left / right |
| W / Space | Jump, hold for extra height |
| S | Fast fall |
| Esc | Pause / resume |
| R | Restart the current sector |

Green beacons save a respawn point. Blue platforms move and purple platforms disappear briefly after landing. Reach the center of the alien vessel’s platform to complete a sector. Completing sectors unlocks the next one in the sector chart. Unlocks and audio preferences are saved in browser storage when available.

### Project structure

- index.html and styles.css provide the responsive interface.
- js/levels.js defines the three courses.
- js/physics.js implements fixed-step movement and swept platform landing.
- js/render.js draws the procedural pixel art, scenery and characters.
- js/audio.js synthesizes original ambient music and effects with Web Audio.
- js/game.js coordinates input, menus, checkpoints and progression.

Platforms are one-way surfaces. The astronaut can jump through them from below and land on their tops.

### Tests

With Node.js installed, run from the repository root.

```sh
node tests/physics.test.cjs
node tests/game.test.cjs
```

The tests cover movement, jump height, buffering, coyote time, collisions, moving platforms, course reachability, rendering smoke checks and game state transitions through all three sectors. Integration tests use a simulated DOM and do not replace a visual browser playtest.
