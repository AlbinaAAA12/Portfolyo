export type AlbinaMotionState = 'idle' | 'walk' | 'turn' | 'settle' | 'held' | 'fall' | 'land';

export interface AlbinaMotion {
  notice(): void;
  leave(): void;
  miss(): void;
  take(px: number, py: number, id: number, touch: boolean): void;
  move(px: number, py: number): void;
  letGo(): void;
  reset(): void;
  advance(seconds: number): void;
  example(): void;
  readonly state: AlbinaMotionState;
  readonly j: number;
  readonly x: number;
  readonly h: number;
  readonly facing: number;
  readonly soft: number;
  readonly angle: number;
  readonly high: number;
  readonly pointer: number | null;
  readonly active: boolean;
}

type Cue = { id: number; ms: number; at: number; side: number };
type Grab = { id: number; px: number; py: number; x0: number; h0: number; drag: boolean; touch: boolean };

const ticks = [5, 3, 5, 3, 5, 3, 5, 3];
const stride = [0, 86, 119, 214, 261, 350, 386, 488];
const POCKET = 31;
const clamp = (n: number, a: number, b: number): number => Math.max(a, Math.min(n, b));

export function createAlbinaMotion(width: number, limit: number, homeX = width / 2): AlbinaMotion {
  const home = (): number => homeX;
  const bound = (n: number): number => clamp(n, Math.min(homeX, 188), width - 188);
  let state: AlbinaMotionState = 'idle';
  let j = POCKET;
  let x = home();
  let h = 0;
  let vx = 0;
  let vy = 0;
  let goalX = x;
  let goalH = 0;
  let age = 0;
  let phase = 0;
  let dir = 1;
  let facing = 1;
  let grab: Grab | null = null;
  let impact = 0;
  let queue: Cue[] = [];
  let after: (() => void) | null = null;
  let over = false;
  let gesture = -1;
  let soft = 0;
  let touchTime = 0;
  let missTime = 0;
  let demo = 0;
  let nextSide = 1;

  const clearFace = (): void => {
    over = false;
    gesture = -1;
    soft = 0;
    touchTime = 0;
    missTime = 0;
  };
  const enter = (next: AlbinaMotionState): void => { state = next; age = 0; phase = 0; };
  const cue = (id: number, ms: number, at = x, side = dir): Cue => ({ id, ms, at, side });
  const place = (): void => {
    const item = queue[0];
    if (!item) return;
    j = item.id;
    x = item.at;
    facing = item.side;
  };
  const sequence = (next: AlbinaMotionState, list: Cue[], done: () => void): void => {
    enter(next); queue = list; after = done; place();
  };
  const rest = (): void => {
    clearFace(); enter('idle'); j = POCKET; dir = facing = 1; h = vx = vy = 0;
    x = goalX = home(); goalH = impact = 0; queue = []; after = null;
  };
  const settle = (): void => {
    const p = home();
    sequence('settle', [cue(13, 86), cue(24, 93), cue(28, 100, p, 1), cue(29, 114, p, 1), cue(30, 105, p, 1), cue(POCKET, 90, p, 1)], rest);
  };
  let walk!: () => void;
  const turn = (): void => {
    const p = x;
    const d = Math.sign(home() - x);
    if (Math.abs(p - home()) < 15) { dir = facing; settle(); return; }
    dir = d;
    if (dir === facing) { walk(); return; }
    sequence('turn', [cue(13, 81, p, facing), cue(24, 82, p, facing), cue(25, 94, p, 1), cue(26, 90, p, d), cue(27, 90, p, -d), cue(11, 84, p, d)], walk);
  };
  walk = (): void => {
    const p = x, d = dir, edge = home(), room = Math.abs(edge - p);
    if (room < 135) {
      sequence('walk', [cue(10, 110, p), cue(9, 115, p + 0.35 * d * room), cue(10, 102, p + 0.8 * d * room), cue(11, 103, edge)], settle);
      return;
    }
    const list = [cue(10, 90, p), cue(9, 96, p + 14 * d)];
    if (room > 215) {
      const run = room - 68, lead = 29;
      const half = Math.max(0, Math.round((run - lead - 142) / 261.5));
      const end = 4 + half * 4;
      const dist = (k: number): number => Math.floor(k / 8) * 523 + stride[k % 8]! - stride[2]!;
      const scale = (run - lead) / dist(end);
      for (let k = 2; k < end; k++) {
        const at = p + d * (lead + dist(k) * scale), id = k % 8;
        list.push(cue(id, ticks[id]! * 1000 / 30 * clamp(scale, 0.85, 1.15), at));
      }
    } else list.push(cue(2, 122, p + (room - 68) * 0.48 * d));
    list.push(cue(8, 117, edge - 68 * d), cue(9, 106, edge - 9 * d), cue(10, 103, edge - 3 * d), cue(11, 110, edge));
    sequence('walk', list, settle);
  };
  const notice = (): void => {
    if (state !== 'idle') return;
    missTime = 0;
    if (!over) { over = true; gesture = 0; }
  };
  const leave = (): void => { over = false; touchTime = 0; missTime = 0; };
  const reaction = (dt: number): void => {
    if (gesture < 0) return;
    if (missTime > 0 && (missTime += dt) > 0.12) leave();
    if (touchTime > 0 && (touchTime -= dt) <= 0) leave();
    gesture += dt;
    soft = clamp(soft + (over ? dt / 0.115 : -dt / 0.145), 0, 1);
    const id = soft <= 0 ? POCKET : gesture < 0.19 || !over && soft < 0.7 ? 33 : gesture < 0.36 ? 34 : gesture < 0.55 ? 35 : 34;
    j = id;
    if (!over && soft === 0) clearFace();
  };
  const take = (px: number, py: number, id: number, touch: boolean): void => {
    if (id !== -1) demo = 0;
    grab = { id, px, py, x0: x, h0: h, drag: false, touch };
    goalX = x; goalH = h;
    if (h > 0) { grab.drag = true; enter('held'); j = 17; vx = vy = 0; }
  };
  const move = (px: number, py: number): void => {
    if (!grab) return;
    const dx = px - grab.px, dy = grab.py - py;
    if (!grab.drag && Math.hypot(dx, dy) > 7) { grab.drag = true; enter('held'); j = 16; vx = vy = 0; }
    if (!grab.drag) return;
    goalX = bound(grab.x0 + dx);
    goalH = clamp(Math.max(grab.h0 + dy, Math.min(78, Math.abs(dx) * 0.4)), 0, limit);
    if (Math.abs(goalX - home()) > 28) facing = Math.sign(goalX - home());
  };
  const letGo = (): void => {
    if (!grab) return;
    const g = grab; grab = null;
    if (!g.drag) { if (state === 'idle' && g.touch) { notice(); touchTime = 1.35; } return; }
    vx = clamp(vx * 0.46 + 6 * (goalX - x), -1130, 1130);
    vy = clamp(vy * 0.52 + 5 * (goalH - h), -820, 660);
    x = bound(x + (goalX - x) * 0.55); h = clamp(h + (goalH - h) * 0.56, 0, limit);
    if (h < 9 && vy < 100) { impact = 0; enter('land'); j = 23; h = 0; return; }
    enter('fall'); j = 19;
  };
  const speed = (dt: number): void => {
    if (state === 'held') {
      const k = 30;
      vx += (k * k * (goalX - x) - 2 * k * vx) * dt;
      vy += (k * k * (goalH - h) - 2 * k * vy) * dt;
      x = bound(x + vx * dt); h = clamp(h + vy * dt, 0, limit);
      j = age < 0.115 ? 16 : (vx * facing > 250 || Math.abs(vx) < 180 && Math.sin((age - 0.18) * 4.7) > 0.49) ? 18 : 17;
    } else if (state === 'fall') {
      vy -= 3140 * dt; vx *= Math.exp(-1.35 * dt); h += vy * dt; x = bound(x + vx * dt);
      if (h > limit) { h = limit; vy = Math.min(0, vy); }
      if (h <= 0) { impact = -vy; h = 0; vy = 0; vx *= 0.34; enter('land'); j = 20; }
    } else if (state === 'land') {
      vx *= Math.exp(-20 * dt); x = bound(x + vx * dt);
      if (impact < 380) j = 23;
      else if (impact < 1040) j = age < 0.16 ? 20 : 23;
      else j = age < 0.078 ? 20 : age < 0.268 ? 21 : age < 0.425 ? 22 : age < 0.53 ? 20 : 23;
      if (age > (impact < 380 ? 0.13 : impact < 1040 ? 0.36 : 0.68)) { vx = 0; turn(); }
    }
  };
  const example = (): void => {
    clearFace();
    if (homeX < width / 2) demo = 1;
    else { demo = nextSide; nextSide = -nextSide; }
    take(home(), 700, -1, false); move(home() + demo * 9, 688); facing = demo;
  };
  const step = (dt: number): void => {
    if (grab && !grab.drag) return;
    age += dt; phase += dt;
    if (grab?.id === -1) {
      const u = Math.min(1, age / 0.56), reach = Math.min(495, (width - home() - 188) * 0.67);
      move(home() + demo * (9 + reach * u * u), 688 - (demo > 0 ? 272 : 140) * Math.sin(1.76 * u));
      if (u >= 1) letGo();
    }
    if (state === 'held' || state === 'fall' || state === 'land') { speed(dt); return; }
    if (state === 'idle') { reaction(dt); return; }
    if (queue.length && phase * 1000 >= queue[0]!.ms) {
      phase -= queue.shift()!.ms / 1000;
      if (queue.length) place(); else after?.();
    }
  };

  // Match the source's initial rest state without requiring a first advance.
  rest();
  return {
    notice,
    leave,
    miss: () => { if (state === 'idle' && over && !missTime) missTime = 0.001; },
    take,
    move,
    letGo,
    reset: () => { grab = null; demo = 0; nextSide = 1; rest(); },
    advance: (seconds: number) => {
      let dt = Math.max(0, seconds);
      while (dt > 0.000001) { const d = Math.min(dt, 1 / 120); step(d); dt -= d; }
    },
    example,
    get state() { return state; },
    get j() { return j; },
    get x() { return x; },
    get h() { return h; },
    get facing() { return facing; },
    get soft() { return soft; },
    get angle() { return state === 'held' && age > 0.115 ? clamp(vx / 7000, -0.112, 0.112) + 0.029 * Math.sin((age - 0.18) * 4.7) : 0; },
    get high() { return state === 'held' && age > 0.115 ? Math.min(limit, h + Math.min(1, h / 40) * (2.5 + 2.5 * Math.sin(age * 5.2))) : h; },
    get pointer() { return grab?.id ?? null; },
    get active() {
      if (state !== 'idle' || grab) return true;
      if (gesture < 0) return false;
      return touchTime > 0 || missTime > 0 || over && (soft < 1 || gesture < 0.55) || !over && soft > 0;
    },
  };
}
