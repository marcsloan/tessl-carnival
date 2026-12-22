# Bottle Shoot

Knock the bottles off the sliding shelves with your cork gun, like a fairground
shooting gallery.

## How to play

- Move the mouse to aim, and click to fire a cork. The sights wobble a little,
  up to 10 px either way, so time the shot.
- The gun takes 0.4 seconds to reload between shots. The sights turn grey while
  it reloads.
- Bottles stand on three shelves that slide sideways and wrap round the booth.
  The back shelf slides fastest.
- A cork that hits a standing bottle knocks it off its shelf. When every bottle
  is down, they all stand back up.
- You have 12 corks. The round ends once the last cork is fired.
- Click again on the game over screen to play another round.

## Scoring

Bottles further back are smaller, move faster and score more:

| Shelf  | Points |
| ------ | ------ |
| Back   | 30     |
| Middle | 20     |
| Front  | 10     |

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `shoot`, `step`, `bottleAt`,
  `wobbleAt`, `wrap`) and the `bottleShoot` entry, the default export the
  midway finds.
- `game.test.ts`: tests for the game logic.
