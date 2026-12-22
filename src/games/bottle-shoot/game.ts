import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const SHOTS_PER_ROUND = 12;
/** Seconds to reload the cork gun between shots. */
export const RELOAD_TIME = 0.4;
/** Seconds a knocked bottle takes to fall off its shelf. */
export const FALL_TIME = 0.5;
/** How far, in pixels, the gun's sights wobble from the aim. */
export const WOBBLE = 10;
const BOTTLES_PER_ROW = 5;
/** Bottles slide off one side of the booth and back on the other. */
const MARGIN = 40;
const TRACK = WIDTH + MARGIN * 2;
const SPACING = TRACK / BOTTLES_PER_ROW;
/**
 * Back row first. `y` is the shelf the bottles stand on. Bottles further back
 * are smaller, slide faster and score more. `speed` is in pixels a second.
 */
export const ROWS = [
  { y: 150, width: 18, height: 48, speed: 140, points: 30 },
  { y: 260, width: 24, height: 64, speed: -100, points: 20 },
  { y: 370, width: 30, height: 80, speed: 70, points: 10 },
] as const;

export interface Bottle {
  /** The centre of the bottle. */
  x: number;
  /** The shelf it stands on, which is the bottom of the bottle. */
  y: number;
  width: number;
  height: number;
  speed: number;
  points: number;
  knocked: boolean;
  /** Seconds since the bottle was knocked. */
  fall: number;
}

export interface Shot {
  x: number;
  y: number;
  hit: boolean;
  age: number;
}

export interface BottleShootState {
  bottles: Bottle[];
  shots: Shot[];
  /** Shots left in the round. */
  ammo: number;
  /** Seconds until the gun can fire again. */
  reload: number;
  score: number;
  /** Seconds since the round started, which drives the wobble. */
  time: number;
  phase: 'playing' | 'over';
}

export function createState(): BottleShootState {
  const bottles = ROWS.flatMap((row, r) =>
    Array.from({ length: BOTTLES_PER_ROW }, (_, i) => ({
      // Stagger the rows so the bottles don't line up.
      x: wrap(SPACING * i + (SPACING / 3) * r),
      y: row.y,
      width: row.width,
      height: row.height,
      speed: row.speed,
      points: row.points,
      knocked: false,
      fall: 0,
    })),
  );
  return {
    bottles,
    shots: [],
    ammo: SHOTS_PER_ROUND,
    reload: 0,
    score: 0,
    time: 0,
    phase: 'playing',
  };
}

/** Keeps an x on the track, which runs from just off the left edge to just off the right. */
export function wrap(x: number): number {
  return ((((x + MARGIN) % TRACK) + TRACK) % TRACK) - MARGIN;
}

/** How far the sights have wobbled from the aim at `time`, in pixels. */
export function wobbleAt(time: number): { x: number; y: number } {
  return {
    x: Math.sin((time / 1.3) * Math.PI * 2) * WOBBLE,
    y: Math.sin((time / 0.9) * Math.PI * 2) * WOBBLE * 0.6,
  };
}

/** The standing bottle a shot at (x, y) hits, if any. */
export function bottleAt(bottles: readonly Bottle[], x: number, y: number): Bottle | undefined {
  return bottles.find(
    (b) => !b.knocked && Math.abs(x - b.x) <= b.width / 2 && y <= b.y && y >= b.y - b.height,
  );
}

/**
 * Fires one cork at the aim point, nudged by the wobble of the sights. A hit
 * knocks the bottle off its shelf. Returns false if the gun did not fire.
 */
export function shoot(state: BottleShootState, aimX: number, aimY: number): boolean {
  if (state.phase !== 'playing' || state.ammo === 0 || state.reload > 0) return false;
  const wobble = wobbleAt(state.time);
  const x = aimX + wobble.x;
  const y = aimY + wobble.y;
  const bottle = bottleAt(state.bottles, x, y);
  if (bottle) {
    bottle.knocked = true;
    bottle.fall = 0;
    state.score += bottle.points;
  }
  state.shots.push({ x, y, hit: bottle !== undefined, age: 0 });
  state.ammo -= 1;
  state.reload = RELOAD_TIME;
  return true;
}

/** Advances the game by `dt` seconds. */
export function step(state: BottleShootState, dt: number): void {
  state.time += dt;
  state.reload = Math.max(0, state.reload - dt);

  for (const bottle of state.bottles) {
    bottle.x = wrap(bottle.x + bottle.speed * dt);
    if (bottle.knocked) bottle.fall += dt;
  }

  // Once every bottle is down and has fallen, the attendant stands them all back up.
  if (state.bottles.every((b) => b.knocked && b.fall >= FALL_TIME)) {
    for (const bottle of state.bottles) {
      bottle.knocked = false;
      bottle.fall = 0;
    }
  }

  for (const shot of state.shots) shot.age += dt;
  state.shots = state.shots.filter((s) => s.age < 0.5);

  if (state.ammo === 0 && state.reload === 0) state.phase = 'over';
}

function drawBottle(ctx: CanvasRenderingContext2D, bottle: Bottle) {
  const { colors } = theme;
  const { width: w, height: h } = bottle;
  const t = Math.min(bottle.fall / FALL_TIME, 1);
  if (bottle.knocked && t >= 1) return;

  ctx.save();
  // A knocked bottle tips over backwards and drops behind its shelf.
  ctx.translate(bottle.x, bottle.y + t * h);
  ctx.rotate(t * Math.PI * 0.6);
  ctx.globalAlpha = 1 - t;
  ctx.fillStyle = colors.water;
  ctx.fillRect(-w / 2, -h * 0.6, w, h * 0.6);
  ctx.fillRect(-w / 6, -h, w / 3, h * 0.45);
  ctx.fillStyle = colors.stripeA;
  ctx.fillRect(-w / 2, -h * 0.4, w, h * 0.15);
  ctx.fillStyle = colors.surface;
  ctx.fillRect(-w / 6, -h - 3, w / 3, 4);
  ctx.restore();
}

function draw(
  ctx: CanvasRenderingContext2D,
  state: BottleShootState,
  aim: { x: number; y: number },
) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  // Bottles on their sliding shelves, back row first.
  for (const row of ROWS) {
    for (const bottle of state.bottles) {
      if (bottle.y === row.y) drawBottle(ctx, bottle);
    }
    ctx.fillStyle = colors.wood;
    ctx.fillRect(0, row.y, WIDTH, 10);
  }

  for (const shot of state.shots) {
    ctx.globalAlpha = 1 - shot.age / 0.5;
    ctx.strokeStyle = shot.hit ? colors.accent : colors.muted;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(shot.x, shot.y, 4 + shot.age * 30, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // The sights wobble around the aim and show where a shot fired now would land.
  if (state.phase === 'playing') {
    const wobble = wobbleAt(state.time);
    const x = aim.x + wobble.x;
    const y = aim.y + wobble.y;
    ctx.strokeStyle = state.reload > 0 ? colors.muted : colors.danger;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.moveTo(x - 18, y);
    ctx.lineTo(x + 18, y);
    ctx.moveTo(x, y - 18);
    ctx.lineTo(x, y + 18);
    ctx.stroke();
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Corks ${state.ammo}/${SHOTS_PER_ROUND}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of corks! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const bottleShoot: CarnivalGame = {
  id: 'bottle-shoot',
  name: 'Bottle Shoot',
  description:
    'Knock the bottles off the sliding shelves with your cork gun. Smaller bottles score more.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const aim = { x: WIDTH / 2, y: HEIGHT / 2 };

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => Object.assign(aim, toCanvas(event));
    const onDown = (event: PointerEvent) => {
      Object.assign(aim, toCanvas(event));
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        shoot(state, aim.x, aim.y);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(bottleShoot.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aim);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default bottleShoot;
