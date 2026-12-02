import { describe, expect, it } from 'vitest';
import {
  END_INTERVAL,
  HOLE_RADIUS,
  POINTS_PER_WHACK,
  ROUND_TIME,
  START_INTERVAL,
  UP_TIME,
  createState,
  holeAt,
  popInterval,
  step,
  whack,
} from './game';

const first = () => 0;

describe('whack-a-mole', () => {
  it('starts with a full clock, a grid of empty holes and no score', () => {
    const state = createState();
    expect(state.timeLeft).toBe(ROUND_TIME);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.holes).toHaveLength(9);
    expect(state.holes.every((h) => h.up === 0)).toBe(true);
  });

  it('pops a mole up when the pop timer runs out', () => {
    const state = createState();
    step(state, START_INTERVAL - 0.01, first);
    expect(state.holes.some((h) => h.up > 0)).toBe(false);
    step(state, 0.02, first);
    expect(state.holes.filter((h) => h.up > 0)).toHaveLength(1);
    expect(state.holes[0].up).toBeCloseTo(UP_TIME);
  });

  it('pops moles only from empty holes', () => {
    const state = createState();
    state.holes[0].up = UP_TIME;
    state.nextPop = 0.01;
    step(state, 0.02, first);
    expect(state.holes[1].up).toBeCloseTo(UP_TIME);
  });

  it('drops a mole back down after a short time', () => {
    const state = createState();
    state.holes[4].up = UP_TIME;
    step(state, UP_TIME / 2, first);
    expect(state.holes[4].up).toBeGreaterThan(0);
    step(state, UP_TIME / 2, first);
    expect(state.holes[4].up).toBe(0);
  });

  it('scores a whack on a mole that is up and sends it down', () => {
    const state = createState();
    const hole = state.holes[2];
    hole.up = UP_TIME;
    expect(whack(state, hole.x + HOLE_RADIUS - 1, hole.y)).toBe(true);
    expect(state.score).toBe(POINTS_PER_WHACK);
    expect(hole.up).toBe(0);
  });

  it('scores nothing for a whack on an empty hole or between holes', () => {
    const state = createState();
    const hole = state.holes[2];
    expect(whack(state, hole.x, hole.y)).toBe(false);
    hole.up = UP_TIME;
    expect(whack(state, hole.x + HOLE_RADIUS + 10, hole.y)).toBe(false);
    expect(state.score).toBe(0);
  });

  it('cannot whack the same mole twice', () => {
    const state = createState();
    const hole = state.holes[0];
    hole.up = UP_TIME;
    whack(state, hole.x, hole.y);
    expect(whack(state, hole.x, hole.y)).toBe(false);
    expect(state.score).toBe(POINTS_PER_WHACK);
  });

  it('finds the hole under a point', () => {
    const state = createState();
    expect(holeAt(state.holes, state.holes[5].x, state.holes[5].y)).toBe(state.holes[5]);
    expect(holeAt(state.holes, 5, 5)).toBeUndefined();
  });

  it('pops moles faster as the round goes on', () => {
    expect(popInterval(0)).toBe(START_INTERVAL);
    expect(popInterval(ROUND_TIME / 2)).toBeLessThan(START_INTERVAL);
    expect(popInterval(ROUND_TIME / 2)).toBeGreaterThan(END_INTERVAL);
    expect(popInterval(ROUND_TIME)).toBe(END_INTERVAL);
  });

  it('ends the round when the time runs out and clears the holes', () => {
    const state = createState();
    step(state, ROUND_TIME - 0.5, first);
    expect(state.phase).toBe('playing');
    state.holes[0].up = UP_TIME;
    step(state, 0.5, first);
    expect(state.phase).toBe('over');
    expect(state.timeLeft).toBe(0);
    expect(state.holes.every((h) => h.up === 0)).toBe(true);
  });

  it('cannot whack once the round is over', () => {
    const state = createState();
    state.phase = 'over';
    state.holes[0].up = UP_TIME;
    expect(whack(state, state.holes[0].x, state.holes[0].y)).toBe(false);
    expect(state.score).toBe(0);
  });
});
