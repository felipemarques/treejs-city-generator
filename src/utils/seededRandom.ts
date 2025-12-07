import Alea from "alea";

type AleaGenerator = ReturnType<typeof Alea>;

export class SeededRandom {
  private readonly rand: AleaGenerator;

  constructor(seed: string | undefined) {
    this.rand = Alea(seed ?? Date.now().toString());
  }

  next(): number {
    return this.rand();
  }

  float(min = 0, max = 1): number {
    return min + (max - min) * this.next();
  }

  int(min: number, max: number): number {
    return Math.floor(this.float(min, max + 1));
  }

  chance(probability: number): boolean {
    return this.next() < probability;
  }

  pick<T>(values: readonly T[]): T {
    if (!values.length) {
      throw new Error("Cannot pick from an empty collection");
    }
    return values[this.int(0, values.length - 1)]!;
  }
}
