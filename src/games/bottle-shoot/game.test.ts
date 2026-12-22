import { describe, expect, it } from 'vitest';
import {
  FALL_TIME,
  RELOAD_TIME,
  ROWS,
  SHOTS_PER_ROUND,
  WOBBLE,
  bottleAt,
  createState,
  shoot,
  step,
  wobbleAt,
  wrap,
} from './game';

/** A point in the middle of a bottle's body. */
const middleOf = (bottle: { x: number; y: number; height: number }) => ({
  x: bottle.x,
  y: bottle.y - bottle.height / 3,
});

describe('bottle shoot', () => {
  it('starts with a full gun, three rows of standing bottles and no score', () => {
    const state = createState();
    expect(state.ammo).toBe(SHOTS_PER_ROUND);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.bottles).toHaveLength(15);
    expect(state.bottles.every((b) => !b.knocked)).toBe(true);
  });

  it('knocks a bottle it hits and scores its points', () => {
    const state = createState();
    const bottle = state.bottles[0];
    const { x, y } = middleOf(bottle);
    expect(shoot(state, x, y)).toBe(true);
    expect(bottle.knocked).toBe(true);
    expect(state.score).toBe(bottle.points);
    expect(state.ammo).toBe(SHOTS_PER_ROUND - 1);
  });

  it('uses a cork and scores nothing for a miss', () => {
    const state = createState();
    expect(shoot(state, 400, 480)).toBe(true);
    expect(state.score).toBe(0);
    expect(state.ammo).toBe(SHOTS_PER_ROUND - 1);
    expect(state.shots[0].hit).toBe(false);
  });

  it('cannot fire again until the gun has reloaded', () => {
    const state = createState();
    shoot(state, 400, 480);
    expect(shoot(state, 400, 480)).toBe(false);
    step(state, RELOAD_TIME);
    expect(shoot(state, 400, 480)).toBe(true);
    expect(state.ammo).toBe(SHOTS_PER_ROUND - 2);
  });

  it('cannot fire once the corks run out', () => {
    const state = createState();
    state.ammo = 0;
    expect(shoot(state, 400, 480)).toBe(false);
  });

  it('cannot knock the same bottle twice', () => {
    const state = createState();
    const bottle = state.bottles[0];
    const { x, y } = middleOf(bottle);
    shoot(state, x, y);
    state.reload = 0;
    shoot(state, x, y);
    expect(state.score).toBe(bottle.points);
  });

  it('nudges the shot by the wobble of the sights', () => {
    const state = createState();
    state.time = 0.3;
    shoot(state, 400, 480);
    const wobble = wobbleAt(0.3);
    expect(state.shots[0].x).toBeCloseTo(400 + wobble.x);
    expect(state.shots[0].y).toBeCloseTo(480 + wobble.y);
    expect(Math.abs(wobble.x)).toBeLessThanOrEqual(WOBBLE);
    expect(Math.abs(wobble.y)).toBeLessThanOrEqual(WOBBLE);
  });

  it('only hits a standing bottle inside its outline', () => {
    const state = createState();
    const bottle = state.bottles[0];
    expect(bottleAt(state.bottles, bottle.x + bottle.width / 2 - 1, bottle.y - 1)).toBe(bottle);
    expect(bottleAt(state.bottles, bottle.x, bottle.y + 5)).toBeUndefined();
    expect(bottleAt(state.bottles, bottle.x, bottle.y - bottle.height - 5)).toBeUndefined();
    bottle.knocked = true;
    expect(bottleAt(state.bottles, bottle.x, bottle.y - 1)).toBeUndefined();
  });

  it('slides each row along its shelf and wraps it round the booth', () => {
    const state = createState();
    const bottle = state.bottles[0];
    const before = bottle.x;
    step(state, 0.1);
    expect(bottle.x).toBeCloseTo(wrap(before + ROWS[0].speed * 0.1));
    expect(wrap(900)).toBeLessThan(900);
    expect(wrap(-100)).toBeGreaterThan(-100);
  });

  it('scores the smaller bottles further back higher', () => {
    expect(ROWS.map((r) => r.points)).toEqual([30, 20, 10]);
    expect(ROWS[0].width).toBeLessThan(ROWS[2].width);
  });

  it('stands every bottle back up once they have all fallen', () => {
    const state = createState();
    for (const bottle of state.bottles) bottle.knocked = true;
    step(state, FALL_TIME / 2);
    expect(state.bottles.every((b) => b.knocked)).toBe(true);
    step(state, FALL_TIME);
    expect(state.bottles.every((b) => !b.knocked)).toBe(true);
  });

  it('ends the round once the last cork is fired and the gun has reloaded', () => {
    const state = createState();
    state.ammo = 1;
    shoot(state, 400, 480);
    step(state, RELOAD_TIME / 2);
    expect(state.phase).toBe('playing');
    step(state, RELOAD_TIME);
    expect(state.phase).toBe('over');
  });
});
