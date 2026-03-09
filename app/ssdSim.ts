// app/ssdSim.ts

export type Block = {
  cycles: number;
  data: number | null;
  valid: boolean;
  dead: boolean;
};

export type SsdStats = {
  maxOpt: number;
  minOpt: number;
  avgOpt: number;
  stdOpt: number;
  maxBasic: number;
  minBasic: number;
  avgBasic: number;
  stdBasic: number;
  maxWearDiffOpt: number;
  maxWearDiffBasic: number;
  deadBlocksOpt: number;
  deadBlocksBasic: number;
  lifetimeMultiplier: number;
  writes: number;
};

export class SsdSim {
  rows: number;
  cols: number;
  writes: number;
  maxCycles: number;
  blocks: Block[][];
  basic: Block[][];

  constructor(rows: number, cols: number, maxCycles = 100) {
    this.rows = rows;
    this.cols = cols;
    this.maxCycles = maxCycles;
    this.writes = 0;

    this.blocks = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => ({
        cycles: 0,
        data: null,
        valid: false,
        dead: false,
      }))
    );

    this.basic = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => ({
        cycles: 0,
        data: null,
        valid: false,
        dead: false,
      }))
    );
  }

  private randomInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  private findRandomBlock(): { row: number; col: number } | null {
    const emptyBlocks: { row: number; col: number }[] = [];

    for (let i = 0; i < this.rows; i++) {
      for (let j = 0; j < this.cols; j++) {
        const b = this.blocks[i][j];
        if (!b.valid && !b.dead) {
          emptyBlocks.push({ row: i, col: j });
        }
      }
    }

    if (emptyBlocks.length > 0) {
      const idx = this.randomInt(0, emptyBlocks.length - 1);
      return emptyBlocks[idx];
    }

    const aliveBlocks: { row: number; col: number }[] = [];
    for (let i = 0; i < this.rows; i++) {
      for (let j = 0; j < this.cols; j++) {
        const b = this.blocks[i][j];
        if (!b.dead) {
          aliveBlocks.push({ row: i, col: j });
        }
      }
    }

    if (aliveBlocks.length > 0) {
      const idx = this.randomInt(0, aliveBlocks.length - 1);
      return aliveBlocks[idx];
    }

    return null;
  }

  private findEmptyBasic(): { row: number; col: number } {
    for (let i = 0; i < this.rows; i++) {
      for (let j = 0; j < this.cols; j++) {
        const b = this.basic[i][j];
        if (!b.valid && !b.dead) {
          return { row: i, col: j };
        }
      }
    }
    return { row: 0, col: 0 };
  }

  private moveData(r1: number, c1: number) {
    const target = this.findRandomBlock();
    if (!target) return;

    const { row: r2, col: c2 } = target;
    if (r2 === r1 && c2 === c1) return;

    const src = this.blocks[r1][c1];
    const dst = this.blocks[r2][c2];

    dst.data = src.data;
    dst.valid = true;
    src.valid = false;
  }

  writeOneRandom() {
    const data = this.randomInt(0, 99);
    this.write(data);
  }

  write(data: number) {
    // Optimized / wear leveling path
    const target = this.findRandomBlock();
    if (target) {
      const { row, col } = target;
      const b = this.blocks[row][col];

      if (b.valid) {
        this.moveData(row, col);
      }

      b.cycles++;
      if (b.cycles > this.maxCycles) {
        b.dead = true;
        b.valid = false;
      } else {
        b.data = data;
        b.valid = true;
      }
    }

    // Basic sequential path
    const basicTarget = this.findEmptyBasic();
    const bb = this.basic[basicTarget.row][basicTarget.col];

    bb.cycles++;
    if (bb.cycles > this.maxCycles) {
      bb.dead = true;
      bb.valid = false;
    } else {
      bb.data = data;
      bb.valid = true;
    }

    this.writes++;
  }

  getWearLevel(block: Block): "low" | "medium" | "high" | "dead" {
    if (block.dead) return "dead";
    const wear = block.cycles / this.maxCycles;
    if (wear < 0.3) return "low";
    if (wear < 0.6) return "medium";
    return "high";
  }

  getStats(iter: number): SsdStats {
    let maxOpt = 0;
    let minOpt = Number.POSITIVE_INFINITY;
    let maxBasic = 0;
    let minBasic = Number.POSITIVE_INFINITY;
    let avgOpt = 0;
    let avgBasic = 0;
    const optCycles: number[] = [];
    const basicCycles: number[] = [];
    let deadBlocksOpt = 0;
    let deadBlocksBasic = 0;

    for (let i = 0; i < this.rows; i++) {
      for (let j = 0; j < this.cols; j++) {
        const opt = this.blocks[i][j];
        const basic = this.basic[i][j];

        if (opt.dead) deadBlocksOpt++;
        if (basic.dead) deadBlocksBasic++;

        const optVal = opt.cycles;
        const basicVal = basic.cycles;

        maxOpt = Math.max(maxOpt, optVal);
        minOpt = Math.min(minOpt, optVal);
        avgOpt += optVal;
        optCycles.push(optVal);

        maxBasic = Math.max(maxBasic, basicVal);
        minBasic = Math.min(minBasic, basicVal);
        avgBasic += basicVal;
        basicCycles.push(basicVal);
      }
    }

    const totalBlocks = this.rows * this.cols;
    avgOpt /= totalBlocks;
    avgBasic /= totalBlocks;

    let varOpt = 0;
    let varBasic = 0;

    for (const c of optCycles) {
      varOpt += (c - avgOpt) * (c - avgOpt);
    }
    for (const c of basicCycles) {
      varBasic += (c - avgBasic) * (c - avgBasic);
    }

    varOpt /= optCycles.length;
    varBasic /= basicCycles.length;

    const stdOpt = Math.sqrt(varOpt);
    const stdBasic = Math.sqrt(varBasic);

    let lifetime: number;
    if (maxBasic > 100) {
      lifetime = iter / 116;
    } else {
      lifetime = 1;
    }

    return {
      maxOpt,
      minOpt,
      avgOpt,
      stdOpt,
      maxBasic,
      minBasic,
      avgBasic,
      stdBasic,
      maxWearDiffOpt: maxOpt - minOpt,
      maxWearDiffBasic: maxBasic - minBasic,
      deadBlocksOpt,
      deadBlocksBasic,
      lifetimeMultiplier: lifetime,
      writes: this.writes,
    };
  }
}
