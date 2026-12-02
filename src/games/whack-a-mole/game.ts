import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

/** Seconds in one round. */
export const ROUND_TIME = 30;
export const POINTS_PER_WHACK = 10;
/** Seconds a mole stays up before it drops back down. */
export const UP_TIME = 0.9;
/** Seconds between pops at the start of the round, and at the very end. */
export const START_INTERVAL = 1.0;
export const END_INTERVAL = 0.35;
export const HOLE_RADIUS = 48;
const COLUMNS = 3;
const ROWS = 3;
const COLUMN_SPACING = 200;
const ROW_SPACING = 120;
const TOP_ROW_Y = 140;

export interface Hole {
  x: number;
  y: number;
  /** Seconds left before the mole drops; 0 when the hole is empty. */
  up: number;
}

export interface Bonk {
  x: number;
  y: number;
  age: number;
}

export interface WhackAMoleState {
  holes: Hole[];
  bonks: Bonk[];
  score: number;
  /** Seconds left in the round. */
  timeLeft: number;
  /** Seconds until the next mole pops up. */
  nextPop: number;
  phase: 'playing' | 'over';
}

export function createState(): WhackAMoleState {
  const left = WIDTH / 2 - (COLUMN_SPACING * (COLUMNS - 1)) / 2;
  const holes = Array.from({ length: ROWS * COLUMNS }, (_, i) => ({
    x: left + COLUMN_SPACING * (i % COLUMNS),
    y: TOP_ROW_Y + ROW_SPACING * Math.floor(i / COLUMNS),
    up: 0,
  }));
  return {
    holes,
    bonks: [],
    score: 0,
    timeLeft: ROUND_TIME,
    nextPop: START_INTERVAL,
    phase: 'playing',
  };
}

/** Seconds between pops once `elapsed` seconds of the round have gone. */
export function popInterval(elapsed: number): number {
  const t = Math.min(Math.max(elapsed / ROUND_TIME, 0), 1);
  return START_INTERVAL + (END_INTERVAL - START_INTERVAL) * t;
}

/** The hole under (x, y), if any. */
export function holeAt(holes: readonly Hole[], x: number, y: number): Hole | undefined {
  return holes.find((h) => Math.hypot(x - h.x, y - h.y) <= HOLE_RADIUS);
}

/** Whacks at (x, y). Returns true if a mole was up there and got whacked. */
export function whack(state: WhackAMoleState, x: number, y: number): boolean {
  if (state.phase !== 'playing') return false;
  const hole = holeAt(state.holes, x, y);
  if (!hole || hole.up <= 0) return false;
  hole.up = 0;
  state.score += POINTS_PER_WHACK;
  state.bonks.push({ x: hole.x, y: hole.y, age: 0 });
  return true;
}

/**
 * Advances the game by `dt` seconds. `random` returns a number in [0, 1) and
 * picks which empty hole the next mole pops up from.
 */
export function step(state: WhackAMoleState, dt: number, random: () => number = Math.random) {
  for (const bonk of state.bonks) bonk.age += dt;
  state.bonks = state.bonks.filter((b) => b.age < 0.3);

  if (state.phase !== 'playing') return;

  state.timeLeft = Math.max(state.timeLeft - dt, 0);
  for (const hole of state.holes) hole.up = Math.max(hole.up - dt, 0);

  if (state.timeLeft === 0) {
    for (const hole of state.holes) hole.up = 0;
    state.phase = 'over';
    return;
  }

  state.nextPop -= dt;
  if (state.nextPop <= 0) {
    const empty = state.holes.filter((h) => h.up === 0);
    if (empty.length > 0) {
      empty[Math.floor(random() * empty.length)].up = UP_TIME;
    }
    state.nextPop += popInterval(ROUND_TIME - state.timeLeft);
  }
}

function draw(ctx: CanvasRenderingContext2D, state: WhackAMoleState) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  for (const hole of state.holes) {
    // The mole rises out of the hole and sinks back as its time runs out.
    if (hole.up > 0) {
      const rise = Math.min(hole.up, UP_TIME - hole.up, 0.15) / 0.15;
      const top = hole.y - 10 - rise * 40;
      ctx.save();
      ctx.beginPath();
      ctx.rect(hole.x - HOLE_RADIUS, top - 40, HOLE_RADIUS * 2, hole.y - top + 40);
      ctx.clip();
      ctx.fillStyle = colors.wood;
      ctx.beginPath();
      ctx.ellipse(hole.x, top + 30, 30, 40, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colors.text;
      ctx.beginPath();
      ctx.arc(hole.x - 10, top + 15, 5, 0, Math.PI * 2);
      ctx.arc(hole.x + 10, top + 15, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colors.stripeA;
      ctx.beginPath();
      ctx.arc(hole.x, top + 27, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = colors.surface;
    ctx.beginPath();
    ctx.ellipse(hole.x, hole.y, HOLE_RADIUS, HOLE_RADIUS * 0.35, 0, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = colors.muted;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(hole.x, hole.y, HOLE_RADIUS, HOLE_RADIUS * 0.35, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = colors.accent;
  ctx.lineWidth = 4;
  for (const bonk of state.bonks) {
    ctx.globalAlpha = 1 - bonk.age / 0.3;
    ctx.beginPath();
    ctx.arc(bonk.x, bonk.y - 30, 15 + bonk.age * 100, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Time ${Math.ceil(state.timeLeft)}s`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Time's up! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const whackAMole: CarnivalGame = {
  id: 'whack-a-mole',
  name: 'Whack-a-Mole',
  description: 'Whack the moles before they duck back down. They pop up faster as time runs out.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;

    const onDown = (event: PointerEvent) => {
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
        return;
      }
      const rect = canvas.getBoundingClientRect();
      whack(
        state,
        ((event.clientX - rect.left) / rect.width) * WIDTH,
        ((event.clientY - rect.top) / rect.height) * HEIGHT,
      );
    };
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(whackAMole.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default whackAMole;
