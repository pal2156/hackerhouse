/**
 * World geometry. Builder B owns this.
 *
 * IMPORTANT: every coordinate in this codebase is in NATIVE PIXELS — the
 * resolution the art is authored at, where a tile is 16px and a character is
 * 16x24. The whole world is then scaled up by an integer factor at render time
 * (see `WORLD_SCALE`). Never mix screen pixels into these numbers; if something
 * looks half-size, it's because a screen-space value leaked in here.
 *
 * The server (Builder A) is authoritative for *who* is where — it stores raw
 * x/y floats and knows nothing about tiles or furniture. All spatial meaning
 * lives here on the client.
 *
 * Nobody drives their avatar directly: movement is either an ambient loop
 * (`ambient.ts`) or a scripted walk during a transition. No keyboard input, and
 * no collision map — because we author every destination, avatars only walk
 * routes we already know are clear.
 */

/** Integer upscale, used by the character name label to counter the world's own zoom. */
export const WORLD_SCALE = 3;

/**
 * The lounge is a single illustrated background image (see
 * LoungeStage.drawBackdrop), same as the room. Source art is 1280x832; scaled
 * down 0.8x to keep native-pixel coordinates in a similar range to the rest
 * of the app — matches the room's ROOM_PX_W/H convention below.
 */
export const LOUNGE_PX_W = 1024;
export const LOUNGE_PX_H = 640;

/** Avatars are scaled up in the lounge for the same reason as the room — see ROOM_AVATAR_SCALE. */
export const LOUNGE_AVATAR_SCALE = 4;

/** Top of the walkable floor, native px — wall-mounted decor (whiteboard, window, shelves) sits above this line. */
export const FLOOR_TOP = 150;

/** The single portal between lounge and rooms — base of the staircase in the art. */
export const STAIRS = { x: 512, y: 184 };

/** Ambient walk speed, native px/sec (≈2.3 tiles a second). */
export const WALK_SPEED = 37;

/**
 * Scripted walks during a transition move faster than the ambient stroll.
 * Crossing the lounge at ambient speed takes ~4s, which is dead time the user
 * is just watching — the transition should feel deliberate, not slow.
 */
export const SCRIPT_WALK_SPEED = 95;

/** How close (native px) counts as "arrived" for a scripted walk. */
export const ARRIVE_EPS = 1;

/** Click radius around an avatar, in native px. */
export const AVATAR_HIT_RADIUS = 12;

export function clampToFloor(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.max(12, Math.min(LOUNGE_PX_W - 12, x)),
    y: Math.max(FLOOR_TOP + 14, Math.min(LOUNGE_PX_H - 8, y)),
  };
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

/** Facing derived from a movement vector, for picking the walk-cycle row. */
export function facingFromDelta(dx: number, dy: number): 'up' | 'down' | 'left' | 'right' {
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

/**
 * Rough floor-blocking footprint of the furniture baked into the lounge
 * backdrop image, in native px. Hand-eyeballed against the art (not derived
 * from any layout data — the backdrop is a single flat image, so there's no
 * other source of truth for where things are). Deliberately coarse: one box
 * per cluster, not a per-object hitbox.
 */
export interface Obstacle {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const LOUNGE_OBSTACLES: Obstacle[] = [
  { x: 0, y: 150, w: 95, h: 120 }, // arcade cabinet
  { x: 158, y: 172, w: 172, h: 96 }, // ping pong table
  { x: 126, y: 290, w: 160, h: 82 }, // pool table
  { x: 352, y: 85, w: 92, h: 108 }, // bookshelf
  { x: 110, y: 110, w: 146, h: 30 }, // whiteboard (base clearance)
  { x: 394, y: 282, w: 236, h: 156 }, // centre co-working table + rug
  { x: 594, y: 110, w: 304, h: 156 }, // kitchen counter + coffee bar
  { x: 896, y: 70, w: 82, h: 196 }, // fridge
  { x: 770, y: 238, w: 128, h: 212 }, // fireplace
  { x: 694, y: 402, w: 80, h: 80 }, // beanbag (left)
  { x: 902, y: 402, w: 80, h: 80 }, // beanbag (right)
  { x: 660, y: 442, w: 90, h: 132 }, // armchair
  { x: 902, y: 442, w: 122, h: 184 }, // sectional + side tables
  { x: 0, y: 400, w: 250, h: 240 }, // maker desk — workbench/printer/bins
];

/** Roughly an avatar's half-width — keeps feet off the furniture edge, not just its footprint. */
const OBSTACLE_PAD = 6;

/**
 * If (x, y) sits inside a padded obstacle, push it out to the nearest edge.
 * Deliberately simple — first hit wins, no sliding along multiple edges —
 * which is fine since the obstacle boxes above don't overlap.
 */
export function resolveObstacles(
  x: number,
  y: number,
  pad = OBSTACLE_PAD,
): { x: number; y: number; blocked: boolean } {
  for (const o of LOUNGE_OBSTACLES) {
    const left = o.x - pad;
    const right = o.x + o.w + pad;
    const top = o.y - pad;
    const bottom = o.y + o.h + pad;
    if (x <= left || x >= right || y <= top || y >= bottom) continue;

    const distLeft = x - left;
    const distRight = right - x;
    const distTop = y - top;
    const distBottom = bottom - y;
    const min = Math.min(distLeft, distRight, distTop, distBottom);

    if (min === distLeft) x = left;
    else if (min === distRight) x = right;
    else if (min === distTop) y = top;
    else y = bottom;

    return { x, y, blocked: true };
  }
  return { x, y, blocked: false };
}

// --- Room scene geometry -----------------------------------------------------

/**
 * The room is a single illustrated background image now (see
 * RoomStage.drawBackdrop) — walls, desk, monitor, bed, bookshelf, everything
 * lives in the art file. It's stretched to fill this footprint and shown in
 * full (contain-fit, letterboxed if the viewport's aspect ratio doesn't
 * match), not cropped/zoomed the way the old tile-drawn room was — the whole
 * thing is a composed illustration meant to be seen as a whole.
 *
 * Source art is 1280x832; this is scaled down 0.8x to keep native-pixel
 * coordinates in a similar range to the rest of the app.
 */
export const ROOM_PX_W = 1024;
export const ROOM_PX_H = 640;

/**
 * Monitor glass, in the same ROOM_PX_W x ROOM_PX_H space — the terminal is
 * overlaid here in CSS pixels. Measured programmatically: scanned the source
 * art file pixel-by-pixel for the dark terminal-background rectangle plus
 * the lighter blue profile-icon panel beside it (both part of the same
 * screen glass, not separate decor) versus the warm wood/bezel tones around
 * them. True glass edges land at source x=403-876, y=130-388 (of 1280x832,
 * scaled by 0.8/0.7692) — this rect is inset a few px inside that on every
 * edge so the canvas blackout never bleeds onto the bezel. Re-measure the
 * same way if the art file ever changes.
 */
export const MONITOR_SCREEN = { x: 334, y: 108, w: 347, h: 176 };

/** Where the room owner sits — in the chair, facing the monitor. */
export const DESK = { x: 508, y: 445 };

/** Where an arriving avatar starts, roughly at the door in the art. */
export const ROOM_DOOR = { x: 64, y: 462 };

/**
 * Where visiting avatars stand — well clear to the left of the owner's
 * chair, not crowding the desk.
 */
export const VISITOR_SLOTS = [
  { x: 130, y: 505 },
  { x: 850, y: 505 },
  { x: 170, y: 475 },
  { x: 810, y: 475 },
];

/**
 * The character sprite's native 20x30 size was tuned for the old tile-drawn
 * room (1 tile = 16px, character ≈ 1 tile). Against this illustration's much
 * larger, more detailed furniture, that sprite reads as a tiny doll in a big
 * chair. Scale avatars up so a seated character looks proportionate to the
 * chair it's sitting in — see LOUNGE_AVATAR_SCALE above for the lounge's
 * identical case (same source art, same 0.8 scale-down).
 */
export const ROOM_AVATAR_SCALE = 4;
