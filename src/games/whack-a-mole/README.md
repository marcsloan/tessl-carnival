# Whack-a-Mole

Whack the moles as they pop up from the holes, before they duck back down.

## How to play

- Moles pop up one at a time from a grid of nine holes, and each stays up for
  0.9 seconds before it drops back down.
- Click a mole while it's up to whack it. Clicking an empty hole does nothing.
- Moles pop up faster as the round goes on: one every second at the start,
  speeding up steadily to one every 0.35 seconds at the end.
- The round lasts 30 seconds.
- Click again on the game over screen to play another round.

## Scoring

Every mole you whack scores 10 points. There is no penalty for a miss.

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `whack`, `step`, `holeAt`,
  `popInterval`) and the `whackAMole` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
