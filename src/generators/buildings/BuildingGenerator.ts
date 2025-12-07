import type {
  BuildingInstance,
  CityGeneratorConfig,
  HeightmapSampler,
  LotSubdivisionConfig,
  Vec3,
} from "../../core/types";
import { SeededRandom } from "../../utils/seededRandom";

export interface BuildingGenerationResult {
  buildings: BuildingInstance[];
  emptySlots: Vec3[];
}

interface LotFootprint {
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
}

const DEFAULT_LOT_CONFIG: LotSubdivisionConfig = {
  minColumns: 1,
  maxColumns: 3,
  minRows: 1,
  maxRows: 3,
  padding: 8,
};

export class BuildingGenerator {
  private readonly rng: SeededRandom;
  private readonly lotConfig: LotSubdivisionConfig;

  constructor(
    private readonly config: CityGeneratorConfig,
    private readonly heightmap: HeightmapSampler,
  ) {
    this.rng = new SeededRandom(config.seed);
    this.lotConfig = {
      ...DEFAULT_LOT_CONFIG,
      ...(config.buildings.lotSubdivision ?? {}),
    };
  }

  generate(): BuildingGenerationResult {
    const {
      size,
      blockSize,
      buildings: buildingConfig,
    } = this.config;

    const half = size / 2;
    const spacing = blockSize;
    const offset = spacing / 2;

    const buildings: BuildingInstance[] = [];
    const emptySlots: Vec3[] = [];
    let buildingId = 0;

    for (let blockX = -half + offset; blockX <= half - offset; blockX += spacing) {
      for (
        let blockZ = -half + offset;
        blockZ <= half - offset;
        blockZ += spacing
      ) {
        const lots = this.createLotsForBlock(blockX, blockZ, spacing);
        for (const lot of lots) {
          const density = this.computeDensity(lot.centerX, lot.centerZ);
          const elevation = this.heightmap.getElevation(lot.centerX, lot.centerZ);

          if (this.rng.next() > buildingConfig.coverage) {
            emptySlots.push({
              x: lot.centerX,
              y: elevation,
              z: lot.centerZ,
            });
            continue;
          }

          const type = this.selectBuildingType(density);
          const palette =
            buildingConfig.colorPalettes[type] ??
            ["#d6d6d6", "#9b9b9b", "#f2f2f2"];

          const width =
            lot.width *
            this.rng.float(type === "commercial" ? 0.65 : 0.5, 0.95);
          const depth =
            lot.depth * this.rng.float(type === "industrial" ? 0.7 : 0.55, 0.95);
          const height =
            buildingConfig.minHeight +
            Math.pow(density, 1.35) *
              (buildingConfig.maxHeight - buildingConfig.minHeight) +
            this.rng.float(0, buildingConfig.podiumHeight);

          const jitterX = lot.width * 0.15 * this.rng.float(-1, 1);
          const jitterZ = lot.depth * 0.15 * this.rng.float(-1, 1);
          const centerX = lot.centerX + jitterX;
          const centerZ = lot.centerZ + jitterZ;
          const rotation = this.rng.chance(0.6)
            ? 0
            : Math.round(this.rng.float(0, 3)) * (Math.PI / 2);
          const adjustedElevation = this.heightmap.getElevation(centerX, centerZ);

          buildings.push({
            id: `building-${buildingId++}`,
            position: { x: centerX, y: adjustedElevation, z: centerZ },
            size: {
              width,
              depth,
              height,
            },
            rotation,
            color: this.rng.pick(palette),
            type,
          });
        }
      }
    }

    return { buildings, emptySlots };
  }

  private createLotsForBlock(
    centerX: number,
    centerZ: number,
    spacing: number,
  ): LotFootprint[] {
    const lots: LotFootprint[] = [];
    const padding = Math.min(this.lotConfig.padding, spacing * 0.45);
    const interiorSize = Math.max(spacing - padding * 2, spacing * 0.2);

    const density = this.computeDensity(centerX, centerZ);
    const { columns, rows } = this.pickSubdivisions(density);
    const lotWidth = interiorSize / columns;
    const lotDepth = interiorSize / rows;

    const startX = centerX - interiorSize / 2 + lotWidth / 2;
    const startZ = centerZ - interiorSize / 2 + lotDepth / 2;

    for (let col = 0; col < columns; col += 1) {
      for (let row = 0; row < rows; row += 1) {
        lots.push({
          centerX: startX + col * lotWidth,
          centerZ: startZ + row * lotDepth,
          width: lotWidth,
          depth: lotDepth,
        });
      }
    }

    return lots;
  }

  private computeDensity(x: number, z: number): number {
    const distance = Math.sqrt(x * x + z * z);
    return 1 - Math.min(distance / this.config.downtownRadius, 1);
  }

  private pickSubdivisions(density: number) {
    const t = Math.pow(clamp01(density), 0.7);
    const columns = clampInt(
      Math.round(lerp(this.lotConfig.minColumns, this.lotConfig.maxColumns, t)),
      this.lotConfig.minColumns,
      this.lotConfig.maxColumns,
    );
    const rows = clampInt(
      Math.round(lerp(this.lotConfig.minRows, this.lotConfig.maxRows, t)),
      this.lotConfig.minRows,
      this.lotConfig.maxRows,
    );
    return { columns: Math.max(1, columns), rows: Math.max(1, rows) };
  }

  private selectBuildingType(density: number): BuildingInstance["type"] {
    if (density > 0.7) return "commercial";
    if (density > 0.4) return "residential";
    return "industrial";
  }
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clampInt = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
