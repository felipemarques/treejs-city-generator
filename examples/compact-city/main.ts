import type { CityGeneratorConfig } from "@sdk";
import { runCityLab } from "../common/cityLab";

const config: CityGeneratorConfig = {
  size: 720,
  blockSize: 48,
  downtownRadius: 180,
  seed: "compact-hub",
  heightmap: {
    elevation: 35,
    resolution: 72,
    frequency: 0.55,
    octaves: 3,
    persistence: 0.6,
    lacunarity: 1.8,
    warpStrength: 0.35,
    profile: {
      coastRadius: 0.92,
      coastFalloff: 0.45,
      plateauRadius: 0.35,
      plateauBoost: 0.28,
      mountainRingRadius: 0.65,
      mountainRingWidth: 0.15,
      mountainStrength: 0.4,
    },
  },
  roads: {
    gridJitter: 0.05,
    arterialInterval: 2,
    diagonalCount: 1,
    streetWidth: 12,
    arterialWidth: 20,
    organicChance: 0.1,
    slope: {
      maxDriveableSlope: 9,
      sampleSpacing: 18,
    },
  },
  buildings: {
    minHeight: 12,
    maxHeight: 160,
    podiumHeight: 8,
    coverage: 0.92,
    lotSubdivision: {
      minColumns: 2,
      maxColumns: 4,
      minRows: 2,
      maxRows: 4,
      padding: 6,
    },
    colorPalettes: {
      commercial: ["#d0d6dd", "#a0acb8", "#c8d2e2"],
      residential: ["#f7cfb6", "#f7b8a4", "#f6a58f"],
      industrial: ["#b0b0b0", "#8a8a8a", "#6b6b6b"],
    },
  },
  greenery: {
    patchCount: 10,
    minRadius: 8,
    maxRadius: 30,
    treeDensity: 0.006,
    treeHeightRange: [6, 14],
    treeCrownRadiusRange: [1.8, 3.5],
    pathWidthRatio: [0.06, 0.14],
    minRoadDistance: 22,
  },
};

runCityLab({
  config,
  guiTitle: "Compact City Controls",
});
