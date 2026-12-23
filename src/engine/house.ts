// 집 바둑: 집을 더 많이 지은 쪽이 이기는 진짜 바둑 (7줄·9줄).
//  - AI: 몬테카를로 나무 탐색. 끝까지 아무렇게나 둬 보기를 수백~수천 번 해서 좋은 자리를 고른다
//  - 계가: 같은 방법으로 죽은 돌을 가려낸 뒤, 집 + 잡은 돌(죽은 돌 포함)을 센다 (한국식)
import { BLACK, EMPTY, WHITE, allGroups, houses, other, type Cell, type Color, type Position } from './go';
import type { Level } from './ai';

type Rng = () => number;

/** 빠른 판: 한 판을 끝까지 둬 보기 위한 가벼운 계산기 */
class Fast {
  readonly n: number;
  readonly nb: number[][] = [];
  readonly diag: number[][] = [];
  c: Uint8Array;
  ko = -1;
  private stamp: Int32Array;
  private tick = 0;
  private stack: Int32Array;
  /** 마지막 group() 의 돌들과 개수 */
  readonly gs: Int32Array;
  gn = 0;
  lib = -1;

  constructor(readonly w: number, readonly h: number) {
    this.n = w * h;
    this.c = new Uint8Array(this.n);
    this.stamp = new Int32Array(this.n);
    this.stack = new Int32Array(this.n);
    this.gs = new Int32Array(this.n);
    for (let i = 0; i < this.n; i++) {
      const x = i % w;
      const y = (i - x) / w;
      const at = (dx: number, dy: number) => (x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h ? -1 : i + dx + dy * w);
      this.nb.push([at(0, -1), at(0, 1), at(-1, 0), at(1, 0)].filter((v) => v >= 0));
      this.diag.push([at(-1, -1), at(1, -1), at(-1, 1), at(1, 1)].filter((v) => v >= 0));
    }
  }

  /** i 의 무리를 gs 에 담고 숨구멍 수를 돌려준다 (max 개를 넘으면 그만 셈) */
  group(i: number, max: number): number {
    const { c, nb, stamp, stack, gs } = this;
    const t = ++this.tick;
    const col = c[i];
    let sp = 0;
    let libs = 0;
    this.gn = 0;
    stack[sp++] = i;
    stamp[i] = t;
    while (sp) {
      const s = stack[--sp];
      gs[this.gn++] = s;
      for (const k of nb[s]) {
        if (stamp[k] === t) continue;
        if (c[k] === 0) {
          stamp[k] = t;
          this.lib = k;
          if (++libs >= max) return libs;
        } else if (c[k] === col) {
          stamp[k] = t;
          stack[sp++] = k;
        }
      }
    }
    return libs;
  }

  /** 두기. 둘 수 없으면 -1, 아니면 따낸 돌 수 */
  play(i: number, col: number): number {
    const { c, nb } = this;
    if (c[i] !== 0 || i === this.ko) return -1;
    c[i] = col;
    let cap = 0;
    let last = -1;
    for (const k of nb[i]) {
      if (c[k] !== 3 - col) continue;
      if (this.group(k, 1) === 0) {
        cap += this.gn;
        last = k;
        for (let q = 0; q < this.gn; q++) c[this.gs[q]] = 0;
      }
    }
    if (cap === 0 && this.group(i, 1) === 0) {
      c[i] = 0;
      return -1;
    }
    this.ko = cap === 1 && this.group(i, 2) === 1 && this.gn === 1 ? last : -1;
    return cap;
  }

  /** 자기 눈(메우면 손해인 자리)인가 */
  isEye(i: number, col: number): boolean {
    for (const k of this.nb[i]) if (this.c[k] !== col) return false;
    let bad = 0;
    for (const k of this.diag[i]) if (this.c[k] === 3 - col) bad++;
    return bad < (this.diag[i].length < 4 ? 1 : 2);
  }

  /** 끝까지 둬 보기. 끝나면 판의 각 자리 주인을 own 에 더하고(흑 +1, 백 -1) 흑 기준 점수 차를 돌려준다 */
  playout(turn: number, rng: Rng, own?: Float64Array): number {
    const { c, n } = this;
    const empty: number[] = [];
    for (let i = 0; i < n; i++) if (!c[i]) empty.push(i);
    let passes = 0;
    let prev = -1;
    for (let t = 0; t < n * 3 && passes < 2; t++) {
      let moved = false;
      // 방금 둔 돌 옆에서 단수가 났으면 먼저 처리 (잡기·살리기)
      if (prev >= 0 && rng() < 0.9) {
        const m = this.urgent(prev, turn);
        if (m >= 0 && this.play(m, turn) >= 0) {
          prev = m;
          moved = true;
        }
      }
      if (!moved) {
        // 빈칸을 무작위 순서로
        let len = empty.length;
        while (len > 0) {
          const r = Math.floor(rng() * len);
          const m = empty[r];
          empty[r] = empty[len - 1];
          empty[len - 1] = m;
          len--;
          if (c[m] !== 0 || this.isEye(m, turn)) continue;
          if (this.play(m, turn) >= 0) {
            prev = m;
            moved = true;
            break;
          }
        }
      }
      if (moved) {
        passes = 0;
        // 따낸 자리가 다시 빈칸이 될 수 있으므로 가끔 목록을 새로
        if (t % 8 === 7) {
          empty.length = 0;
          for (let i = 0; i < n; i++) if (!c[i]) empty.push(i);
        }
      } else {
        this.ko = -1;
        passes++;
        empty.length = 0;
        for (let i = 0; i < n; i++) if (!c[i]) empty.push(i);
      }
      turn = 3 - turn;
    }
    let diff = 0;
    for (let i = 0; i < n; i++) {
      let o = c[i];
      if (o === 0) {
        let b = 0;
        let w = 0;
        for (const k of this.nb[i]) {
          if (c[k] === 1) b++;
          else if (c[k] === 2) w++;
        }
        o = b && !w ? 1 : w && !b ? 2 : 0;
      }
      const v = o === 1 ? 1 : o === 2 ? -1 : 0;
      diff += v;
      if (own) own[i] += v;
    }
    return diff;
  }

  /** 방금 둔 돌(prev) 때문에 급한 자리: 단수인 상대 잡기, 단수인 내 돌 살리기 */
  private urgent(prev: number, turn: number): number {
    if (this.c[prev] === 3 - turn && this.group(prev, 2) === 1) return this.lib;
    for (const k of this.nb[prev]) {
      if (this.c[k] !== turn || this.group(k, 2) !== 1) continue;
      const lib = this.lib;
      // 나가서 숨구멍이 2개 이상이 될 때만
      let room = 0;
      for (const q of this.nb[lib]) if (this.c[q] === 0) room++;
      if (room >= 2) return lib;
    }
    return -1;
  }
}

const fastOf = (pos: Position) => {
  const f = new Fast(pos.w, pos.h);
  f.c.set(pos.cells);
  f.ko = pos.ko ?? -1;
  return f;
};

// ---------------- 집으로 정해진 곳 ----------------

/**
 * 더 둘 필요가 없는 빈 곳: 한 색 돌로만 둘러싸인 작은 집.
 * (큰 빈 곳은 아직 쳐들어갈 수 있으므로 정해진 것으로 보지 않는다)
 */
export function settledPoints(pos: Position): Map<number, Color> {
  const out = new Map<number, Color>();
  const max = Math.floor((pos.w * pos.h) / 5);
  for (const col of [BLACK, WHITE] as Color[]) {
    for (const r of houses(pos, col)) if (r.length <= max) r.forEach((i) => out.set(i, col));
  }
  return out;
}

// ---------------- 계가 ----------------

export interface HouseScore {
  /** 죽은 돌 (판에서 들어내는 돌) */
  dead: number[];
  /** 각 색의 집 자리 */
  territory: Record<Color, number[]>;
  /** 잡은 돌 + 죽은 돌 */
  prisoners: Record<Color, number>;
  /** 집 + 잡은 돌 */
  total: Record<Color, number>;
  winner: Color | null;
}

/** 끝까지 둬 보기를 여러 번 해서 각 자리가 누구 것이 되는지 (흑 1 ~ 백 -1) */
export function ownership(pos: Position, rng: Rng = Math.random, playouts = 400): Float64Array {
  const f = fastOf(pos);
  const base = Uint8Array.from(f.c);
  const own = new Float64Array(f.n);
  for (let k = 0; k < playouts; k++) {
    f.c.set(base);
    f.ko = -1;
    f.playout(k % 2 ? 1 : 2, rng, own);
  }
  return own.map((v) => v / playouts);
}

export function scoreHouse(pos: Position, rng: Rng = Math.random): HouseScore {
  const own = ownership(pos, rng);
  const dead: number[] = [];
  const cells: Cell[] = pos.cells.slice();
  const prisoners: Record<Color, number> = { [BLACK]: pos.captures[BLACK], [WHITE]: pos.captures[WHITE] } as Record<Color, number>;
  for (const col of [BLACK, WHITE] as Color[]) {
    const sign = col === BLACK ? 1 : -1;
    for (const g of allGroups(pos, col)) {
      const avg = (g.stones.reduce((a, s) => a + own[s], 0) / g.stones.length) * sign;
      // 기준 0: 센 AI 끼리 끝까지 마저 둔 결과와 비교해 99.6% 일치 (2026-12, 돌 4.9만 개)
      if (avg > 0) continue;
      dead.push(...g.stones);
      prisoners[other(col)] += g.stones.length;
      g.stones.forEach((s) => (cells[s] = EMPTY));
    }
  }
  const after: Position = { ...pos, cells };
  const territory = { [BLACK]: houses(after, BLACK).flat(), [WHITE]: houses(after, WHITE).flat() } as Record<Color, number[]>;
  const total = {
    [BLACK]: territory[BLACK].length + prisoners[BLACK],
    [WHITE]: territory[WHITE].length + prisoners[WHITE],
  } as Record<Color, number>;
  const winner = total[BLACK] === total[WHITE] ? null : total[BLACK] > total[WHITE] ? BLACK : WHITE;
  return { dead, territory, prisoners, total, winner };
}

// ---------------- AI ----------------

interface Node {
  move: number; // -1 = 쉬기
  visits: number;
  /** 이 수를 둔 쪽이 이긴 비율 합 */
  value: number;
  kids: Node[] | null;
  prior: number;
}

export interface Think {
  playouts: number;
  /** 이 비율로 탐색 없이 돌 근처 아무 데나 */
  slip: number;
}
export const HOUSE_LEVELS: Record<Level, Think> = {
  turtle: { playouts: 12, slip: 0.5 },
  squirrel: { playouts: 40, slip: 0.25 },
  rabbit: { playouts: 200, slip: 0.08 },
  tiger: { playouts: 1500, slip: 0 },
};

/** 봐주기: 깜빡하는 비율을 늘림 */
export const thinkOf = (level: Level, easy: boolean): Think => {
  const t = HOUSE_LEVELS[level];
  return easy ? { ...t, slip: Math.min(0.9, t.slip + 0.3) } : t;
};

/** 한 번에 오래 멈추지 않게 조금씩 생각한다. step(ms) 이 true 면 끝 */
export class HouseThinker {
  private readonly f: Fast;
  private readonly base: Uint8Array;
  private readonly root: Node = { move: -1, visits: 0, value: 0, kids: null, prior: 0 };
  private readonly settled: Set<number>;
  private done = 0;
  private slipMove: number | null | undefined;

  constructor(
    private readonly pos: Position,
    private readonly color: Color,
    private readonly think: Think,
    private readonly rng: Rng = Math.random,
  ) {
    this.f = fastOf(pos);
    this.base = Uint8Array.from(this.f.c);
    this.settled = new Set(settledPoints(pos).keys());
    if (rng() < think.slip) this.slipMove = this.pickSlip();
  }

  /** 아무 데나 두기 (정해진 집은 메우지 않음) */
  private pickSlip(): number | null | undefined {
    const ms = this.moves(this.color, true).filter((m) => m.move >= 0);
    return ms.length ? ms[Math.floor(this.rng() * ms.length)].move : undefined;
  }

  /** 지금 fast 판에서 둘 만한 수들 */
  private moves(turn: number, root: boolean): Node[] {
    const { f } = this;
    const saved = Uint8Array.from(f.c);
    const ko = f.ko;
    const out: Node[] = [];
    let stones = 0;
    for (let i = 0; i < f.n; i++) if (saved[i]) stones++;
    for (let i = 0; i < f.n; i++) {
      if (saved[i] || f.isEye(i, turn) || (root && this.settled.has(i))) continue;
      const cap = f.play(i, turn);
      if (cap < 0) continue;
      const libs = f.group(i, 3);
      f.c.set(saved);
      f.ko = ko;
      let prior = 0.5;
      if (cap) prior += 0.25 + Math.min(cap, 4) * 0.05;
      else if (libs === 1) prior -= 0.35;
      const x = i % f.w;
      const y = (i - x) / f.w;
      const edge = Math.min(x, y, f.w - 1 - x, f.h - 1 - y);
      if (stones < f.n / 4) prior += edge === 0 ? -0.2 : edge >= 2 ? 0.08 : 0;
      out.push({ move: i, visits: 0, value: 0, kids: null, prior });
    }
    out.push({ move: -1, visits: 0, value: 0, kids: null, prior: 0.25 });
    return out;
  }

  private once() {
    const { f, rng } = this;
    f.c.set(this.base);
    f.ko = this.pos.ko ?? -1;
    let turn: number = this.color;
    const path = [this.root];
    let node = this.root;
    let passes = 0;
    while (node.kids || node.visits >= 2 || node === this.root) {
      if (!node.kids) node.kids = this.moves(turn, node === this.root);
      const logN = Math.log(node.visits + 1);
      let best: Node | null = null;
      let bestU = -Infinity;
      for (const k of node.kids) {
        // 처음 몇 번은 어림값(prior)을 섞는다
        const q = (k.value + k.prior * 6) / (k.visits + 6);
        const u = q + 0.45 * Math.sqrt(logN / (k.visits + 1)) + rng() * 1e-4;
        if (u > bestU) {
          bestU = u;
          best = k;
        }
      }
      node = best!;
      path.push(node);
      if (node.move < 0) {
        f.ko = -1;
        passes++;
      } else {
        passes = 0;
        if (f.play(node.move, turn) < 0) break; // 드문 경우(패): 여기서 멈춤
      }
      turn = 3 - turn;
      if (passes >= 2 || path.length > 40) break;
    }
    const diff = f.playout(turn, rng);
    // 이겼는지 + 크게 이길수록 조금 더 (집을 넓히려고)
    const black = (diff > 0 ? 1 : diff < 0 ? 0 : 0.5) * 0.85 + (0.5 + Math.max(-0.5, Math.min(0.5, diff / f.n))) * 0.15;
    let mover: number = 3 - this.color; // root 는 상대가 둔 결과
    for (const k of path) {
      k.visits++;
      k.value += mover === BLACK ? black : 1 - black;
      mover = 3 - mover;
    }
    this.done++;
  }

  step(ms: number): boolean {
    if (this.slipMove !== undefined) return true;
    const end = performance.now() + ms;
    while (this.done < this.think.playouts) {
      this.once();
      if (performance.now() > end) break;
    }
    return this.done >= this.think.playouts;
  }

  /** 고른 수. null = 쉬기(더 둘 곳이 없음) */
  best(): number | null {
    if (this.slipMove !== undefined) return this.slipMove;
    const kids = this.root.kids ?? this.moves(this.color, true);
    const real = kids.filter((k) => k.move >= 0);
    if (!real.length) return null;
    const pass = kids.find((k) => k.move < 0)!;
    const top = real.reduce((a, b) => (b.visits > a.visits || (b.visits === a.visits && b.prior > a.prior) ? b : a));
    // 쉬는 것과 다를 게 없으면 쉰다 (집을 스스로 메우지 않게)
    const q = (k: Node) => (k.visits ? k.value / k.visits : 0);
    if (pass.visits >= 20 && q(pass) >= q(top) - 0.005) return null;
    return top.move;
  }
}

/** 한 번에 끝까지 생각하기 (시험·짧은 생각용) */
export function chooseHouseMove(pos: Position, color: Color, think: Think, rng: Rng = Math.random): number | null {
  const t = new HouseThinker(pos, color, think, rng);
  while (!t.step(1000));
  return t.best();
}
