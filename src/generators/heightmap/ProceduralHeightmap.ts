import { createNoise2D, type NoiseFunction2D } from "simplex-noise";
import type {
  HeightmapConfig,
  HeightmapProfileConfig,
  HeightmapSampler,
} from "../../core/types";
import { SeededRandom } from "../../utils/seededRandom";

const DEFAULT_PROFILE: HeightmapProfileConfig = {
  coastRadius: 0.82,
  coastFalloff: 0.7,
  plateauRadius: 0.25,
  plateauBoost: 0.35,
  mountainRingRadius: 0.58,
  mountainRingWidth: 0.25,
  mountainStrength: 0.65,
};

export class ProceduralHeightmap implements HeightmapSampler {
  private readonly simplex: NoiseFunction2D;
  private readonly warp: NoiseFunction2D;
  private readonly ridge: NoiseFunction2D;
  private readonly mountainMask: NoiseFunction2D;
  private readonly profile: HeightmapProfileConfig;

  constructor(
    private readonly config: HeightmapConfig,
    public readonly size: number,
    seed?: string,
  ) {
    const rng = new SeededRandom(seed);
    this.simplex = createNoise2D(() => rng.next());
    this.warp = createNoise2D(() => rng.next());
    this.ridge = createNoise2D(() => rng.next());
    this.mountainMask = createNoise2D(() => rng.next());
    this.profile = { ...DEFAULT_PROFILE, ...(config.profile ?? {}) };
    this.resolution = config.resolution;
  }

  public readonly resolution: number;

  sampleNormalized(x: number, z: number): number {
    const distance = this.distanceFromCenter(x, z);
    const coastalFalloff = smoothstep(this.profile.coastRadius, 1, distance);
    const plateau = 1 - smoothstep(
      this.profile.plateauRadius,
      this.profile.plateauRadius + 0.18,
      distance,
    );
    const mountainRing = bandMask(
      distance,
      this.profile.mountainRingRadius,
      this.profile.mountainRingWidth,
    );

    const baseLayer = this.sampleBaseLayer(x, z);
    const mountainLayer = this.sampleMountainLayer(x, z);
    const blended =
      lerp(baseLayer, mountainLayer, this.profile.mountainStrength * mountainRing) +
      plateau * this.profile.plateauBoost -
      coastalFalloff * this.profile.coastFalloff;

    return clamp(blended, -1, 1);
  }

  getElevation(x: number, z: number): number {
    const normalized = this.sampleNormalized(
      (x + this.size / 2) / this.size,
      (z + this.size / 2) / this.size,
    );
    return ((normalized + 1) / 2) * this.config.elevation;
  }

  toGrid(resolution = this.config.resolution): number[][] {
    const grid: number[][] = [];
    for (let x = 0; x < resolution; x += 1) {
      const row: number[] = [];
      for (let z = 0; z < resolution; z += 1) {
        const worldX = (x / (resolution - 1)) * this.size - this.size / 2;
        const worldZ = (z / (resolution - 1)) * this.size - this.size / 2;
        row.push(this.getElevation(worldX, worldZ));
      }
      grid.push(row);
    }
    return grid;
  }

  private sampleBaseLayer(x: number, z: number): number {
    const { frequency, octaves, persistence, lacunarity, warpStrength } =
      this.config;

    let amplitude = 1;
    let currentFrequency = frequency;
    let height = 0;
    let maxAmplitude = 0;

    for (let i = 0; i < octaves; i += 1) {
      const warpOffset =
        this.warp(x * currentFrequency, z * currentFrequency) * warpStrength;
      const sample = this.simplex(
        x * currentFrequency + warpOffset,
        z * currentFrequency - warpOffset,
      );

      height += sample * amplitude;
      maxAmplitude += amplitude;
      amplitude *= persistence;
      currentFrequency *= lacunarity;
    }

    return height / maxAmplitude;
  }

  private sampleMountainLayer(x: number, z: number): number {
    const { frequency, octaves, persistence, lacunarity } = this.config;

    let amplitude = 1;
    let currentFrequency = frequency * 1.75;
    let height = 0;
    let maxAmplitude = 0;

    for (let i = 0; i < octaves + 1; i += 1) {
      const noiseValue = this.ridge(x * currentFrequency, z * currentFrequency);
      const ridged = 1 - Math.abs(noiseValue);
      height += ridged * amplitude;
      maxAmplitude += amplitude;
      amplitude *= persistence * 0.85;
      currentFrequency *= lacunarity * 1.1;
    }

    const normalized = (height / maxAmplitude) * 2 - 1;
    const mask =
      this.mountainMask(x * 0.5, z * 0.5) * 0.5 +
      this.mountainMask(z * 0.75, x * 0.75) * 0.25 +
      0.25;
    return normalized * clamp(mask, 0, 1);
  }

  private distanceFromCenter(x: number, z: number): number {
    const dx = (x - 0.5) * 2;
    const dz = (z - 0.5) * 2;
    return Math.min(Math.sqrt(dx * dx + dz * dz) / Math.SQRT2, 1);
  }
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const smoothstep = (edge0: number, edge1: number, value: number) => {
  if (edge0 === edge1) {
    return value < edge0 ? 0 : 1;
  }
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

const bandMask = (distance: number, radius: number, width: number) => {
  const inner = smoothstep(radius - width * 0.5, radius, distance);
  const outer = 1 - smoothstep(radius, radius + width * 0.5, distance);
  return clamp(inner * outer, 0, 1);
};
