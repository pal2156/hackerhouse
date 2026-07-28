/**
 * The PixiJS side of the lounge — a single illustrated background image
 * (walls, furniture, kitchen, fireplace, everything) with avatars and the two
 * wandering corgis rendered on top of it, same approach RoomStage uses for
 * its own backdrop. Kept out of React entirely — React owns presence state
 * and pushes it in via `syncUsers`, and the render loop here never
 * re-renders a component.
 *
 * Stations (`stations.ts`) are invisible hit-zones over the matching
 * furniture in the art, used only for click-to-open-minigame and ambient
 * dwell slots — the furniture itself is baked into the image.
 */

import { Application, Assets, Container, Graphics, Sprite } from 'pixi.js';

import loungeBackgroundUrl from '../assets/lounge-background.png';
import { corgiPet, shadowSprite } from '../art/props';
import type { User } from '@hackerhouse/shared';
import { Avatar, type Facing } from './Avatar';
import { AmbientController } from './ambient';
import {
  ARRIVE_EPS,
  FLOOR_TOP,
  LOUNGE_AVATAR_SCALE,
  LOUNGE_PX_H,
  LOUNGE_PX_W,
  SCRIPT_WALK_SPEED,
  STAIRS,
  clampToFloor,
  facingFromDelta,
} from './layout';
import { STATIONS } from './stations';

/** How fast remote avatars catch up to their last broadcast position. */
const PEER_LERP = 12;

/** A corgi wanders slower and lazier than the ambient human loop. */
const PET_SPEED = 37 * 0.55;

interface Pet {
  container: Container;
  sprite: Sprite;
  pos: { x: number; y: number };
  target: { x: number; y: number } | null;
  timer: number;
  facingLeft: boolean;
}

export interface LoungeCallbacks {
  onSelfMove: (x: number, y: number, facing: Facing) => void;
  /** Clicking a station with a `minigame` opens its game overlay — see Lounge.tsx. */
  onStationClick?: (stationId: string) => void;
}

interface PeerTarget {
  x: number;
  y: number;
  facing: Facing;
  still: number;
}

export class LoungeStage {
  private app = new Application();
  private world = new Container();
  private floorLayer = new Container();
  private sortLayer = new Container();
  private avatars = new Map<string, Avatar>();
  private targets = new Map<string, PeerTarget>();
  private pets: Pet[] = [];

  private selfId = '';
  // Defaults to the stairs, not an arbitrary floor coordinate: that's the
  // door back from a room, and the only spot a freshly-created stage can be
  // sure is correct before `setSelfPosition` has had a chance to run.
  private selfPos = { ...STAIRS };
  private ambient: AmbientController | null = null;
  private ambientPaused = false;
  private script: { x: number; y: number; resolve: () => void } | null = null;
  private users: User[] = [];

  private scale = 1;
  private offset = { x: 0, y: 0 };
  private ro: ResizeObserver | null = null;

  private host: HTMLElement;
  private cb: LoungeCallbacks;

  constructor(host: HTMLElement, cb: LoungeCallbacks) {
    this.host = host;
    this.cb = cb;
  }

  async init() {
    await this.app.init({
      background: 0x0b0d12,
      antialias: true,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
      resizeTo: this.host,
    });
    this.host.appendChild(this.app.canvas);

    this.world.addChild(this.floorLayer);
    this.world.addChild(this.sortLayer);
    this.sortLayer.sortableChildren = true;
    this.app.stage.addChild(this.world);

    await this.drawBackdrop();
    this.drawStationHitZones();
    this.spawnPets();
    this.layout();

    this.ro = new ResizeObserver(() => this.layout());
    this.ro.observe(this.host);

    this.app.ticker.add((ticker) => this.tick(ticker.deltaMS / 1000));
  }

  destroy() {
    this.ro?.disconnect();
    this.script?.resolve();
    this.app.destroy(true, { children: true });
  }

  setAmbientPaused(paused: boolean) {
    this.ambientPaused = paused;
    if (paused) this.ambient?.reset();
  }

  /**
   * Take manual control and walk the local avatar to a point, resolving on
   * arrival. Used by the transitions — e.g. walking to the stairs before the
   * fade to black.
   */
  scriptedWalk(x: number, y: number): Promise<void> {
    this.setAmbientPaused(true);
    this.script?.resolve();
    return new Promise<void>((resolve) => {
      this.script = { x, y, resolve };
    });
  }

  cancelScript() {
    this.script?.resolve();
    this.script = null;
  }

  setSelfPosition(x: number, y: number) {
    this.selfPos = { x, y };
  }

  syncUsers(users: User[], selfId: string) {
    this.users = users;
    if (selfId !== this.selfId) {
      this.selfId = selfId;
      this.ambient = new AmbientController(selfId);
    }

    const seen = new Set<string>();
    for (const u of users) {
      if (u.state !== 'lounge') continue;
      seen.add(u.userId);

      let av = this.avatars.get(u.userId);
      if (!av) {
        // Not clickable — visiting a room only happens via the sidebar
        // roster now, so avatars are purely decorative in the lounge scene.
        av = new Avatar(u.userId, u.name);
        av.scale.set(LOUNGE_AVATAR_SCALE);
        this.avatars.set(u.userId, av);
        this.sortLayer.addChild(av);

        if (u.userId === this.selfId) {
          // Spawn at whatever the transition already staged via
          // setSelfPosition (defaults to the stairs) — never the server's
          // possibly-stale `u.x/u.y`, which is only meaningful for peers.
          av.position.set(this.selfPos.x, this.selfPos.y);
        } else {
          av.position.set(u.x, u.y);
          this.targets.set(u.userId, { x: u.x, y: u.y, facing: u.facing, still: 0 });
        }
      }
      av.setName(u.name);

      if (u.userId === this.selfId) continue; // authoritative for ourselves
      const t = this.targets.get(u.userId)!;
      t.x = u.x;
      t.y = u.y;
      t.facing = u.facing;
    }

    for (const [id, av] of this.avatars) {
      if (seen.has(id)) continue;
      av.destroy();
      this.avatars.delete(id);
      this.targets.delete(id);
    }
  }

  // --- Frame -----------------------------------------------------------------

  private tick(dt: number) {
    this.updateSelf(dt);
    this.updatePeers(dt);
    this.updatePets(dt);

    for (const av of this.avatars.values()) av.zIndex = av.y;
  }

  private updateSelf(dt: number) {
    const av = this.avatars.get(this.selfId);
    if (!av || !this.ambient) return;

    // A scripted walk (transition) outranks the ambient loop.
    if (this.script) {
      const { x, y } = this.script;
      const dx = x - this.selfPos.x;
      const dy = y - this.selfPos.y;
      const d = Math.hypot(dx, dy);

      if (d < Math.max(ARRIVE_EPS, SCRIPT_WALK_SPEED * dt)) {
        this.selfPos = { x, y };
        const done = this.script.resolve;
        this.script = null;
        av.setWalking(false);
        done();
      } else {
        const step = (SCRIPT_WALK_SPEED * dt) / d;
        this.selfPos = { x: this.selfPos.x + dx * step, y: this.selfPos.y + dy * step };
        av.setFacing(facingFromDelta(dx, dy));
        av.setWalking(true);
        this.cb.onSelfMove(this.selfPos.x, this.selfPos.y, facingFromDelta(dx, dy));
      }
      av.position.set(this.selfPos.x, this.selfPos.y);
      av.setActivity(null);
      av.update(dt);
      return;
    }

    if (this.ambientPaused) {
      av.position.set(this.selfPos.x, this.selfPos.y);
      av.update(dt);
      return;
    }

    const peers = this.users.filter((u) => u.state === 'lounge' && u.userId !== this.selfId);
    const before = { ...this.selfPos };
    const out = this.ambient.tick(dt, this.selfPos, peers);
    this.selfPos = { x: out.x, y: out.y };

    const moved = Math.hypot(out.x - before.x, out.y - before.y) > 0.01;
    av.position.set(out.x, out.y);
    av.setFacing(out.facing);
    av.setWalking(moved);
    av.setActivity(out.activity);
    av.update(dt);

    this.cb.onSelfMove(out.x, out.y, out.facing);
  }

  private updatePeers(dt: number) {
    for (const [id, av] of this.avatars) {
      if (id === this.selfId) continue;
      const t = this.targets.get(id);
      if (!t) continue;

      const k = Math.min(1, PEER_LERP * dt);
      const nx = av.x + (t.x - av.x) * k;
      const ny = av.y + (t.y - av.y) * k;
      const step = Math.hypot(nx - av.x, ny - av.y);

      av.position.set(nx, ny);

      // `facing` comes over the wire on presence:update (A threaded it through
      // after spotting the handler was dropping it), so we render the peer's
      // real direction rather than guessing it from interpolated motion.
      av.setFacing(t.facing);

      if (step > 0.06) {
        t.still = 0;
        av.setWalking(true);
      } else {
        t.still += dt;
        if (t.still > 0.15) av.setWalking(false);
      }
      av.update(dt);
    }
  }

  /** Contain-fit the whole illustrated lounge within whatever viewport we're given, centered. */
  private layout() {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;

    this.scale = Math.min(w / LOUNGE_PX_W, h / LOUNGE_PX_H);
    this.offset = {
      x: Math.round((w - LOUNGE_PX_W * this.scale) / 2),
      y: Math.round((h - LOUNGE_PX_H * this.scale) / 2),
    };

    this.world.scale.set(this.scale);
    this.world.position.set(this.offset.x, this.offset.y);
  }

  // --- Static scenery --------------------------------------------------------

  /**
   * The whole lounge is a single pre-rendered image — walls, furniture,
   * kitchen, fireplace, everything lives in the art file, stretched to fill
   * the LOUNGE_PX_W x LOUNGE_PX_H footprint. Avatars and pets render on
   * `sortLayer`, on top of it.
   */
  private async drawBackdrop() {
    const tex = await Assets.load(loungeBackgroundUrl);
    const sprite = new Sprite(tex);
    sprite.width = LOUNGE_PX_W;
    sprite.height = LOUNGE_PX_H;
    this.floorLayer.addChild(sprite);
  }

  /** Invisible click zones over each station's furniture, for opening minigames. */
  private drawStationHitZones() {
    if (!this.cb.onStationClick) return;

    for (const s of STATIONS) {
      if (!s.minigame) continue; // only the minigame stations need to be clickable

      const zone = new Graphics();
      zone.rect(0, 0, s.w, s.h);
      zone.fill({ color: 0xffffff, alpha: 0 });
      zone.position.set(s.x, s.y);
      zone.eventMode = 'static';
      zone.cursor = 'pointer';
      // Firing on pointerdown rather than pointertap: static furniture, not
      // draggable, so there's no reason to require matching pointerup target.
      zone.on('pointerdown', (e) => {
        if (e.button === 0) this.cb.onStationClick?.(s.id);
      });
      this.floorLayer.addChild(zone);
    }
  }

  /** A couple of corgis that wander the floor on their own, same as the ambient humans. */
  private spawnPets() {
    const shadowTex = shadowSprite(20, 8).toTexture();
    const starts = [
      { x: 280, y: 600 },
      { x: 480, y: 590 },
    ];

    for (const pos of starts) {
      const container = new Container();
      const sh = new Sprite(shadowTex);
      sh.anchor.set(0.5, 0.5);
      sh.alpha = 0.3;
      sh.position.set(11, 17);
      container.addChild(sh);

      const sprite = new Sprite(corgiPet(false).toTexture());
      container.addChild(sprite);
      container.scale.set(LOUNGE_AVATAR_SCALE / 2);
      container.position.set(pos.x, pos.y);
      this.sortLayer.addChild(container);

      this.pets.push({
        container,
        sprite,
        pos: { ...pos },
        target: null,
        timer: 500 + Math.random() * 2000,
        facingLeft: false,
      });
    }
  }

  private updatePets(dt: number) {
    for (const pet of this.pets) {
      if (!pet.target) {
        pet.timer -= dt * 1000;
        if (pet.timer <= 0) {
          const p = clampToFloor(
            LOUNGE_PX_W * 0.15 + Math.random() * LOUNGE_PX_W * 0.7,
            FLOOR_TOP + 40 + Math.random() * (LOUNGE_PX_H - FLOOR_TOP - 60),
          );
          pet.target = p;
        }
      } else {
        const dx = pet.target.x - pet.pos.x;
        const dy = pet.target.y - pet.pos.y;
        const d = Math.hypot(dx, dy);

        if (d < PET_SPEED * dt) {
          pet.pos = { ...pet.target };
          pet.target = null;
          pet.timer = 1500 + Math.random() * 3500;
        } else {
          const step = (PET_SPEED * dt) / d;
          pet.pos = { x: pet.pos.x + dx * step, y: pet.pos.y + dy * step };
          if (Math.abs(dx) > 1) {
            const facingLeft = dx < 0;
            if (facingLeft !== pet.facingLeft) {
              pet.facingLeft = facingLeft;
              pet.sprite.texture = corgiPet(facingLeft).toTexture();
            }
          }
        }
      }

      pet.container.position.set(pet.pos.x, pet.pos.y);
      pet.container.zIndex = pet.pos.y;
    }
  }
}
