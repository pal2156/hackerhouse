/**
 * Furniture sprites, authored at native pixel resolution.
 *
 * Each prop is drawn in an oblique top-down view — you see the top surface AND
 * a sliver of the front face — which is what makes an overhead scene read as
 * having depth. Light is top-left throughout (see palette.ts).
 *
 * Props do not bake their own drop shadows; the stage lays a shared shadow
 * sprite underneath so shadows sit on the floor rather than on the object.
 */

import { Px } from './PixelCanvas';
import { METAL, OUTLINE, SCREEN, WOOD, shade } from './palette';

export function shadowSprite(w: number, h: number): Px {
  const p = new Px(w, h);
  // Dithered ellipse — a soft shadow without alpha blending.
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = (x - w / 2) / (w / 2);
      const ny = (y - h / 2) / (h / 2);
      const d = nx * nx + ny * ny;
      if (d < 0.55) p.set(x, y, '#1a1522');
      else if (d < 1 && (x + y) % 2 === 0) p.set(x, y, '#1a1522');
    }
  }
  return p;
}

/**
 * The desk is split into two sprites so a seated avatar can sit BETWEEN them:
 * the monitor sorts behind the character, the tabletop sorts in front, and the
 * character's head and shoulders show in the gap. Drawing the desk as one
 * sprite would either bury the character or float them on top of the desk.
 */
export function deskMonitor(): Px {
  const p = new Px(40, 26);

  // Screen.
  p.rect(0, 0, 40, 20, METAL.dark);
  p.rect(2, 2, 36, 16, SCREEN.base);
  p.rect(2, 2, 36, 1, SCREEN.dark);
  for (let i = 0; i < 5; i++) {
    p.hline(4, 4 + i * 3, 8 + ((i * 7) % 18), SCREEN.glow);
  }

  // Stand.
  p.rect(16, 20, 8, 4, METAL.dark);
  p.rect(12, 23, 16, 3, METAL.base);
  p.rect(12, 23, 16, 1, METAL.light);

  p.outline(OUTLINE);
  return p;
}

/**
 * The big monitor the room is built around. Draws only the bezel, stand and
 * glow — the interior is left transparent because the real xterm terminal is
 * positioned over it in the DOM. `screen` must match MONITOR_SCREEN in
 * layout.ts, or the bezel and the terminal will disagree.
 */
export function monitorFrame(
  w: number,
  h: number,
  screen: { x: number; y: number; w: number; h: number },
): Px {
  const p = new Px(w, h + 22);

  // Bezel.
  p.rect(0, 0, w, h, METAL.dark);
  p.rect(0, 0, w, 2, METAL.light);
  p.rect(0, 0, 2, h, shade(METAL.dark, 0.12));
  p.rect(w - 2, 0, 2, h, shade(METAL.dark, -0.25));
  p.rect(0, h - 3, w, 3, shade(METAL.dark, -0.3));

  // Inner lip around the glass, then punch the glass out.
  p.rect(screen.x - 2, screen.y - 2, screen.w + 4, screen.h + 4, '#0a0d12');
  for (let y = 0; y < screen.h; y++) {
    for (let x = 0; x < screen.w; x++) p.set(screen.x + x, screen.y + y, null);
  }

  // Power LED + brand nub on the chin.
  p.rect(w / 2 - 8, h - 8, 16, 2, shade(METAL.dark, 0.2));
  p.rect(w - 14, h - 8, 3, 3, '#5fd6a0');

  // Stand.
  p.rect(w / 2 - 10, h, 20, 12, METAL.base);
  p.rect(w / 2 - 10, h, 3, 12, METAL.light);
  p.rect(w / 2 - 30, h + 12, 60, 6, METAL.base);
  p.rect(w / 2 - 30, h + 12, 60, 2, METAL.light);
  p.rect(w / 2 - 30, h + 18, 60, 2, shade(METAL.dark, -0.2));

  p.outline(OUTLINE);
  return p;
}

/** Wide desk slab for the room. */
export function deskSlab(w: number, h: number): Px {
  const p = new Px(w, h + 18);

  // Legs.
  p.rect(6, h - 2, 6, 20, shade(WOOD.dark, -0.35));
  p.rect(w - 12, h - 2, 6, 20, shade(WOOD.dark, -0.35));

  // Top surface + front edge.
  p.rect(0, 0, w, h - 8, WOOD.base);
  p.rect(0, 0, w, 3, WOOD.light);
  p.rect(0, h - 8, w, 8, shade(WOOD.dark, -0.1));
  p.hline(0, h - 8, w, shade(WOOD.dark, -0.3));

  // Grain.
  for (let i = 1; i < 5; i++) p.hline(10, 5 + i * 4, w - 20, shade(WOOD.base, -0.05));

  // Clutter: keyboard, mouse, mug, notebook.
  p.rect(w / 2 - 34, h - 22, 68, 11, shade(METAL.base, -0.15));
  p.rect(w / 2 - 34, h - 22, 68, 2, METAL.light);
  p.dither(w / 2 - 31, h - 19, 62, 6, METAL.light, 0);
  p.rect(w / 2 + 42, h - 20, 9, 7, shade(METAL.base, -0.05));
  p.rect(w / 2 - 60, h - 22, 9, 10, '#d64a3f');
  p.rect(w / 2 - 59, h - 23, 7, 1, shade('#d64a3f', 0.3));
  p.rect(w / 2 + 58, h - 21, 16, 10, '#e8e4dc');
  p.hline(w / 2 + 60, h - 18, 12, '#7a869c');
  p.hline(w / 2 + 60, h - 15, 9, '#7a869c');

  p.outline(OUTLINE);
  return p;
}

/** Desk chair, drawn from behind — the avatar sits in front of it. */
export function deskChair(): Px {
  const p = new Px(40, 46);
  p.rect(6, 0, 28, 26, '#3a4152');
  p.rect(6, 0, 28, 3, '#4c556b');
  p.rect(8, 4, 24, 3, shade('#3a4152', -0.2));
  p.rect(8, 12, 24, 3, shade('#3a4152', -0.2));
  p.rect(16, 26, 8, 8, METAL.dark);
  p.rect(4, 34, 32, 5, METAL.base);
  p.rect(4, 34, 32, 2, METAL.light);
  p.circle(7, 42, 3, METAL.dark);
  p.circle(33, 42, 3, METAL.dark);
  p.outline(OUTLINE);
  return p;
}

export function deskTable(): Px {
  const p = new Px(76, 28);

  // Legs.
  p.rect(6, 10, 5, 17, shade(WOOD.dark, -0.3));
  p.rect(65, 10, 5, 17, shade(WOOD.dark, -0.3));

  // Tabletop.
  p.rect(0, 0, 76, 12, WOOD.base);
  p.rect(0, 0, 76, 2, WOOD.light);
  p.rect(0, 10, 76, 2, shade(WOOD.dark, -0.15));

  // Keyboard + mug sitting on it.
  p.rect(26, 2, 24, 6, shade(METAL.base, -0.1));
  p.dither(27, 3, 22, 4, METAL.light, 0);
  p.rect(56, 1, 6, 6, '#d64a3f');
  p.rect(57, 0, 4, 1, shade('#d64a3f', 0.3));

  p.outline(OUTLINE);
  return p;
}

/**
 * Landscape, not portrait — a tall boxed rectangle with a full dark border
 * reads as a door/wardrobe front from an oblique top-down view. A wide, low
 * bed with a headboard post on one short edge and feet peeking out from
 * under the frame is what actually sells "furniture resting on the floor."
 */
export function bed(): Px {
  const p = new Px(96, 56);

  // Headboard + footboard posts, not a full enclosing frame.
  p.rect(0, 4, 9, 48, WOOD.dark);
  p.rect(0, 4, 3, 48, shade(WOOD.dark, 0.18));
  p.rect(87, 8, 9, 40, WOOD.dark);

  // Duvet.
  p.rect(9, 6, 78, 46, '#4a6fa8');
  p.rect(9, 6, 78, 2, shade('#4a6fa8', 0.25));
  p.dither(11, 24, 74, 26, shade('#4a6fa8', -0.12), 0);

  // Pillow spans the bed's full width (top-to-bottom edge to edge), sitting
  // near the headboard rather than stretched lengthwise down the mattress.
  p.rect(9, 6, 26, 46, '#e8e4dc');
  p.rect(9, 6, 26, 2, '#ffffff');
  p.vline(22, 6, 46, shade('#e8e4dc', -0.15)); // seam, two pillows side by side

  // Feet poking out below the frame — the "sitting on the floor" tell.
  p.rect(3, 50, 4, 5, shade(WOOD.dark, -0.3));
  p.rect(89, 42, 4, 5, shade(WOOD.dark, -0.3));

  p.outline(OUTLINE);
  return p;
}

export function corgiPet(facingLeft = false): Px {
  const p = new Px(22, 16);
  const c = { light: '#e0a05f', base: '#c9723f', dark: '#9c552c' };
  const cream = '#f2e0bc';

  // Low, long body — the corgi silhouette lives or dies on this being wide
  // and squat, with almost no neck between it and the head. Rounded via
  // `blob`, and the base-to-dark transition is dithered rather than a hard
  // edge, to match the softer, painted shading used on the backdrop art.
  p.blob(3, 8, 14, 5, c.base);
  p.rect(4, 7, 12, 1, c.light);
  p.dither(4, 10, 10, 2, shade(c.base, -0.12), 0);
  p.blob(2, 9, 3, 4, c.dark); // haunch
  // Head sits directly on the shoulders, only 2px proud of the body top.
  p.blob(13, 5, 6, 6, c.base);
  p.rect(14, 5, 4, 1, c.light);
  p.rect(18, 7, 2, 2, cream); // snout
  p.dither(16, 8, 2, 2, shade(c.base, -0.1), 1); // soft muzzle shadow
  p.set(20, 8, OUTLINE); // nose
  // Small, close-set triangular ears.
  p.rect(13, 2, 2, 3, c.dark);
  p.rect(17, 2, 2, 3, c.dark);
  p.set(13, 2, c.base);
  p.set(17, 2, c.base);
  // Cream chest blaze.
  p.blob(5, 10, 5, 3, cream);
  // Short leg stubs.
  p.rect(6, 13, 2, 3, c.dark);
  p.rect(12, 13, 2, 3, c.dark);
  // Curled tail.
  p.rect(1, 6, 2, 3, c.light);

  p.outline(OUTLINE);
  return facingLeft ? p.flipX() : p;
}
