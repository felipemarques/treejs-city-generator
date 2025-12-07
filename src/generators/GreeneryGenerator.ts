import type {
  CityGeneratorConfig,
  GreeneryConfig,
  HeightmapSampler,
  ParkPatch,
  RoadSegment,
  TreeInstance,
  Vec3,
} from "../core/types";
import { SeededRandom } from "../utils/seededRandom";

const DEFAULT_TREE_DENSITY = 0.0045;
const DEFAULT_TREE_HEIGHT: [number, number] = [8, 18];
const DEFAULT_TREE_CROWN: [number, number] = [2, 5];
const DEFAULT_PATH_WIDTH_RATIO: [number, number] = [0.08, 0.18];

export class GreeneryGenerator {
  private readonly rng: SeededRandom;

  constructor(
    private readonly config: CityGeneratorConfig,
    private readonly heightmap: HeightmapSampler,
  ) {
    this.rng = new SeededRandom(`${config.seed ?? ""}-greenery`);
  }

  fromEmptySlots(emptySlots: Vec3[], roads: RoadSegment[]): ParkPatch[] {
    const parks: ParkPatch[] = [];
    const greeneryConfig = this.config.greenery ?? this.defaultConfig();
    const pool = emptySlots.filter((slot) =>
      this.isFarFromRoads(slot, roads, greeneryConfig),
    );
    const target = Math.min(greeneryConfig.patchCount, pool.length);

    for (let i = 0; i < target; i += 1) {
      if (!pool.length) break;
      const index = this.rng.int(0, pool.length - 1);
      const slot = pool.splice(index, 1)[0]!;
      const radius = this.rng.float(
        greeneryConfig.minRadius,
        greeneryConfig.maxRadius,
      );
      const centerHeight = this.heightmap.getElevation(slot.x, slot.z);
      const center = { ...slot, y: centerHeight };

      const pathRadius = radius * this.rng.float(0.35, 0.65);
      const pathWidth = this.computePathWidth(radius, greeneryConfig);
      const trees = this.generateTrees(center, radius, pathRadius, pathWidth, greeneryConfig);

      parks.push({
        id: `park-${i}`,
        center,
        radius,
        pathRadius,
        pathWidth,
        trees,
      });
    }

    return parks;
  }

  private isFarFromRoads(
    slot: Vec3,
    roads: RoadSegment[],
    config: GreeneryConfig,
  ): boolean {
    const minDistance =
      config.minRoadDistance ?? this.config.blockSize * 0.35;
    for (const road of roads) {
      const distance = distancePointToSegment2D(slot, road.start, road.end);
      if (distance < minDistance) {
        return false;
      }
    }
    return true;
  }

  private generateTrees(
    center: Vec3,
    radius: number,
    pathRadius: number,
    pathWidth: number,
    config: GreeneryConfig,
  ): TreeInstance[] {
    const density = config.treeDensity ?? DEFAULT_TREE_DENSITY;
    const [minHeight, maxHeight] =
      config.treeHeightRange ?? DEFAULT_TREE_HEIGHT;
    const [minCrown, maxCrown] =
      config.treeCrownRadiusRange ?? DEFAULT_TREE_CROWN;

    const area = Math.PI * radius * radius;
    const target = Math.max(3, Math.floor(area * density));
    const trees: TreeInstance[] = [];
    let attempts = target * 4;

    while (trees.length < target && attempts > 0) {
      attempts -= 1;
      const angle = this.rng.float(0, Math.PI * 2);
      const dist = Math.sqrt(this.rng.next()) * radius;
      const walkwayInner = pathRadius;
      const walkwayOuter = Math.min(radius, pathRadius + pathWidth);
      if (dist > walkwayInner - 1 && dist < walkwayOuter + 1) {
        continue;
      }

      const x = center.x + Math.cos(angle) * dist;
      const z = center.z + Math.sin(angle) * dist;
      const ground = this.heightmap.getElevation(x, z);

      trees.push({
        position: {
          x,
          y: ground,
          z,
        },
        trunkHeight: this.rng.float(minHeight, maxHeight),
        crownRadius: this.rng.float(minCrown, maxCrown),
      });
    }

    return trees;
  }

  private computePathWidth(radius: number, config: GreeneryConfig): number {
    const [minRatio, maxRatio] =
      config.pathWidthRatio ?? DEFAULT_PATH_WIDTH_RATIO;
    const width = radius * this.rng.float(minRatio, maxRatio);
    return clamp(width, radius * 0.05, radius * 0.35);
  }

  private defaultConfig(): GreeneryConfig {
    return {
      patchCount: 8,
      minRadius: this.config.blockSize * 0.25,
      maxRadius: this.config.blockSize * 0.5,
      treeDensity: DEFAULT_TREE_DENSITY,
      treeHeightRange: DEFAULT_TREE_HEIGHT,
      treeCrownRadiusRange: DEFAULT_TREE_CROWN,
      pathWidthRatio: DEFAULT_PATH_WIDTH_RATIO,
      minRoadDistance: this.config.blockSize * 0.35,
    };
  }
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const distancePointToSegment2D = (point: Vec3, start: Vec3, end: Vec3) => {
  const px = point.x;
  const pz = point.z;
  const ax = start.x;
  const az = start.z;
  const bx = end.x;
  const bz = end.z;

  const abx = bx - ax;
  const abz = bz - az;
  const apx = px - ax;
  const apz = pz - az;
  const abLenSq = abx * abx + abz * abz;
  if (abLenSq === 0) {
    return Math.hypot(apx, apz);
  }
  const t = clamp((apx * abx + apz * abz) / abLenSq, 0, 1);
  const closestX = ax + abx * t;
  const closestZ = az + abz * t;
  return Math.hypot(px - closestX, pz - closestZ);
};
