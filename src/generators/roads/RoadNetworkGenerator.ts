import type {
  CityGeneratorConfig,
  HeightmapSampler,
  RoadNetwork,
  RoadSegment,
  RoadSlopeConfig,
  RoadType,
  RoadSupport,
} from "../../core/types";
import { SeededRandom } from "../../utils/seededRandom";

const DEFAULT_SLOPE_CONFIG: RoadSlopeConfig = {
  maxDriveableSlope: 7,
  sampleSpacing: 24,
};

const RAD_TO_DEG = 180 / Math.PI;

interface SegmentEvaluation {
  elevation: number;
  slope: number;
  support: RoadSupport;
  startElevation: number;
  endElevation: number;
}

export class RoadNetworkGenerator {
  private readonly rng: SeededRandom;
  private readonly slopeConfig: RoadSlopeConfig;

  constructor(
    private readonly config: CityGeneratorConfig,
    private readonly heightmap: HeightmapSampler,
  ) {
    this.rng = new SeededRandom(config.seed);
    this.slopeConfig = {
      ...DEFAULT_SLOPE_CONFIG,
      ...(config.roads.slope ?? {}),
    };
  }

  generate(): RoadNetwork {
    const {
      size,
      blockSize,
      downtownRadius,
      roads: {
        gridJitter,
        arterialInterval,
        diagonalCount,
        streetWidth,
        arterialWidth,
        organicChance,
      },
    } = this.config;

    const half = size / 2;
    const jitterAmount = blockSize * gridJitter;
    const xRoads: number[] = [];
    const zRoads: number[] = [];
    const segments: RoadSegment[] = [];
    let idCounter = 0;

    const createRoad = (
      type: RoadType,
      startX: number,
      startZ: number,
      endX: number,
      endZ: number,
      width: number,
    ) => {
      const evaluation = this.evaluateSegment(startX, startZ, endX, endZ);
      if (!evaluation) return;

      segments.push({
        id: `road-${idCounter++}`,
        type,
        width,
        start: { x: startX, y: evaluation.startElevation, z: startZ },
        end: { x: endX, y: evaluation.endElevation, z: endZ },
        elevation: evaluation.elevation,
        support: evaluation.support,
        slopeDegrees: evaluation.slope,
      });
    };

    for (let x = -half; x <= half; x += blockSize) {
      const isArterial =
        Math.abs(Math.round(x / blockSize)) % arterialInterval === 0 ||
        Math.abs(x) < downtownRadius;
      if (!isArterial && this.rng.chance(organicChance)) {
        continue;
      }

      const jitter = this.rng.float(-jitterAmount, jitterAmount);
      const position = clamp(x + jitter, -half, half);
      xRoads.push(position);

      createRoad(
        isArterial ? "arterial" : "local",
        position,
        -half,
        position,
        half,
        isArterial ? arterialWidth : streetWidth,
      );
    }

    for (let z = -half; z <= half; z += blockSize) {
      const isArterial =
        Math.abs(Math.round(z / blockSize)) % arterialInterval === 0 ||
        Math.abs(z) < downtownRadius;

      if (!isArterial && this.rng.chance(organicChance)) {
        continue;
      }

      const jitter = this.rng.float(-jitterAmount, jitterAmount);
      const position = clamp(z + jitter, -half, half);
      zRoads.push(position);

      createRoad(
        isArterial ? "arterial" : "local",
        -half,
        position,
        half,
        position,
        isArterial ? arterialWidth : streetWidth,
      );
    }

    for (let i = 0; i < diagonalCount; i += 1) {
      const offset = this.rng.float(-downtownRadius, downtownRadius);
      createRoad(
        "collector",
        -half,
        clamp(-half + offset, -half, half),
        half,
        clamp(half - offset, -half, half),
        streetWidth * 1.15,
      );

      createRoad(
        "collector",
        -half,
        clamp(half - offset, -half, half),
        half,
        clamp(-half + offset, -half, half),
        streetWidth * 1.15,
      );
    }

    const intersections = createIntersections(xRoads, zRoads, this.heightmap);

    return {
      segments,
      intersections,
    };
  }

  private evaluateSegment(
    startX: number,
    startZ: number,
    endX: number,
    endZ: number,
  ): SegmentEvaluation | undefined {
    const dx = endX - startX;
    const dz = endZ - startZ;
    const length = Math.sqrt(dx * dx + dz * dz);
    if (length <= 1e-3) {
      return undefined;
    }

    const steps = Math.max(
      1,
      Math.round(length / Math.max(this.slopeConfig.sampleSpacing, 1)),
    );
    const heights: number[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const x = startX + dx * t;
      const z = startZ + dz * t;
      heights.push(this.heightmap.getElevation(x, z));
    }

    if (heights.length === 0) {
      return undefined;
    }

    const segmentStep = length / steps;
    let maxSlopeDegrees = 0;
    for (let i = 1; i < heights.length; i += 1) {
      const current = heights[i]!;
      const previous = heights[i - 1]!;
      const delta = current - previous;
      if (segmentStep <= 0) continue;
      const slope = Math.atan(Math.abs(delta) / segmentStep) * RAD_TO_DEG;
      maxSlopeDegrees = Math.max(maxSlopeDegrees, slope);
    }

    const firstHeight = heights[0]!;
    const lastHeight = heights[heights.length - 1]!;
    const totalDelta = lastHeight - firstHeight;
    const totalSlope =
      length > 0
        ? Math.atan(Math.abs(totalDelta) / length) * RAD_TO_DEG
        : 0;
    maxSlopeDegrees = Math.max(maxSlopeDegrees, totalSlope);

    const support = this.resolveSupport(maxSlopeDegrees);
    if (!support) {
      return undefined;
    }

    let elevation = average(heights);
    let startElevation = firstHeight;
    let endElevation = lastHeight;

    return {
      elevation,
      slope: maxSlopeDegrees,
      support,
      startElevation,
      endElevation,
    };
  }

  private resolveSupport(slopeDegrees: number): RoadSupport | undefined {
    const { maxDriveableSlope } = this.slopeConfig;
    if (slopeDegrees <= maxDriveableSlope) return "ground";
    return undefined;
  }
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const average = (values: number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

const createIntersections = (
  xValues: number[],
  zValues: number[],
  heightmap: HeightmapSampler,
) => {
  const intersections: { x: number; y: number; z: number }[] = [];
  const seen = new Set<string>();

  for (const x of xValues) {
    for (const z of zValues) {
      const key = `${x.toFixed(2)}:${z.toFixed(2)}`;
      if (seen.has(key)) continue;
      seen.add(key);

      intersections.push({
        x,
        z,
        y: heightmap.getElevation(x, z),
      });
    }
  }

  return intersections;
};
