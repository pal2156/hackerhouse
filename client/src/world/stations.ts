/**
 * Lounge furniture, as first-class interactive objects rather than scenery.
 *
 * A station owns a footprint, a set of anchor slots where avatars stand, and
 * the activity performed while parked there. The ambient loop in
 * `ambient.ts` picks stations and claims slots. The furniture itself is
 * baked into the lounge backdrop image (see LoungeStage.drawBackdrop) — a
 * station is just an invisible hit-zone over the matching art, positioned by
 * eye against `lounge-background.png`. Re-measure `x`/`y`/`w`/`h` if that art
 * file ever changes.
 *
 * `minigame` is the seam for the 1v1 games: the ping pong table and arcade
 * cabinet each know their own position and slots, and clicking them opens the
 * matching game overlay — see Lounge.tsx.
 *
 * All coordinates are native pixels (see layout.ts).
 */

export type Activity = 'pool' | 'pingpong' | 'sit' | 'stand' | 'coffee' | 'write';

export interface Slot {
  x: number;
  y: number;
  facing: 'up' | 'down' | 'left' | 'right';
}

export interface Station {
  id: string;
  label: string;
  /** Click/tap hit-zone, native px — matches the furniture's footprint in the backdrop art. */
  x: number;
  y: number;
  w: number;
  h: number;
  activity: Activity;
  slots: Slot[];
  /** ms range an avatar lingers here before wandering off. */
  dwell: [number, number];
  /** Which minigame this station opens, if any. */
  minigame?: 'pong' | 'pool' | 'snake';
}

export const STATIONS: Station[] = [
  {
    id: 'worktable',
    label: 'Work table',
    x: 394,
    y: 282,
    w: 236,
    h: 156,
    activity: 'write',
    slots: [
      { x: 452, y: 368, facing: 'up' },
      { x: 512, y: 384, facing: 'up' },
      { x: 572, y: 368, facing: 'up' },
      { x: 400, y: 328, facing: 'right' },
    ],
    dwell: [9000, 18000],
  },
  {
    id: 'pool',
    label: 'Pool',
    x: 126,
    y: 290,
    w: 160,
    h: 82,
    activity: 'pool',
    slots: [
      { x: 110, y: 330, facing: 'right' },
      { x: 300, y: 330, facing: 'left' },
      { x: 205, y: 390, facing: 'up' },
    ],
    dwell: [6000, 12000],
    minigame: 'pool',
  },
  {
    id: 'pingpong',
    label: 'Ping pong',
    x: 158,
    y: 172,
    w: 172,
    h: 96,
    activity: 'pingpong',
    slots: [
      { x: 148, y: 210, facing: 'right' },
      { x: 340, y: 210, facing: 'left' },
    ],
    dwell: [7000, 14000],
    minigame: 'pong',
  },
  {
    id: 'arcade',
    label: 'Arcade',
    x: 0,
    y: 150,
    w: 95,
    h: 120,
    activity: 'stand',
    slots: [{ x: 60, y: 280, facing: 'up' }],
    dwell: [6000, 14000],
    minigame: 'snake',
  },
  {
    id: 'couch',
    label: 'Couch',
    x: 902,
    y: 442,
    w: 122,
    h: 184,
    activity: 'sit',
    slots: [
      { x: 940, y: 610, facing: 'up' },
      { x: 990, y: 610, facing: 'up' },
    ],
    dwell: [8000, 16000],
  },
  {
    id: 'armchair',
    label: 'Armchair',
    x: 660,
    y: 442,
    w: 90,
    h: 132,
    activity: 'sit',
    slots: [{ x: 700, y: 590, facing: 'up' }],
    dwell: [8000, 15000],
  },
  {
    id: 'coffee',
    label: 'Coffee',
    x: 594,
    y: 110,
    w: 304,
    h: 156,
    activity: 'coffee',
    slots: [
      { x: 610, y: 260, facing: 'up' },
      { x: 650, y: 260, facing: 'up' },
    ],
    dwell: [3000, 6000],
  },
  {
    id: 'whiteboard',
    label: 'Whiteboard',
    x: 110,
    y: 110,
    w: 146,
    h: 30,
    activity: 'write',
    slots: [
      { x: 150, y: 150, facing: 'up' },
      { x: 200, y: 150, facing: 'up' },
    ],
    dwell: [4000, 9000],
  },
  {
    id: 'beanbags',
    label: 'Beanbags',
    x: 694,
    y: 402,
    w: 80,
    h: 80,
    activity: 'sit',
    slots: [
      { x: 732, y: 460, facing: 'up' },
      { x: 940, y: 460, facing: 'up' },
    ],
    dwell: [8000, 15000],
  },
  {
    id: 'maker',
    label: 'Maker desk',
    x: 0,
    y: 400,
    w: 250,
    h: 240,
    activity: 'stand',
    slots: [{ x: 130, y: 618, facing: 'up' }],
    dwell: [6000, 13000],
  },
];
