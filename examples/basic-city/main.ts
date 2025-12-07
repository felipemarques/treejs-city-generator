import type { CityGeneratorConfig } from "@sdk";
import { runCityLab } from "../common/cityLab";

const config: CityGeneratorConfig = {
  size: 1200,
  blockSize: 80,
  downtownRadius: 320,
  seed: "treejs-demo",
  heightmap: {
    elevation: 60,
    resolution: 96,
    frequency: 0.8,
    octaves: 4,
    persistence: 0.55,
    lacunarity: 1.9,
    warpStrength: 0.7,
    profile: {
      coastRadius: 0.8,
      coastFalloff: 0.6,
      plateauRadius: 0.22,
      plateauBoost: 0.42,
      mountainRingRadius: 0.58,
      mountainRingWidth: 0.28,
      mountainStrength: 0.7,
    },
  },
  roads: {
    gridJitter: 0.08,
    arterialInterval: 3,
    diagonalCount: 2,
    streetWidth: 16,
    arterialWidth: 26,
    organicChance: 0.2,
    slope: {
      maxDriveableSlope: 8,
      sampleSpacing: 24,
    },
  },
  buildings: {
    minHeight: 18,
    maxHeight: 240,
    podiumHeight: 12,
    coverage: 0.85,
    lotSubdivision: {
      minColumns: 1,
      maxColumns: 3,
      minRows: 1,
      maxRows: 3,
      padding: 10,
    },
    colorPalettes: {
      commercial: ["#d7dbdf", "#9fa8b3", "#c2cad6"],
      residential: ["#f0d7bd", "#f6cda4", "#f5b494", "#f6d0c5"],
      industrial: ["#a4a4a4", "#828282", "#696969"],
    },
  },
  greenery: {
    patchCount: 16,
    minRadius: 12,
    maxRadius: 45,
    treeDensity: 0.004,
    treeHeightRange: [8, 18],
    treeCrownRadiusRange: [2, 4.5],
    pathWidthRatio: [0.08, 0.16],
    minRoadDistance: 30,
  },
};

runCityLab({ config, guiTitle: "TreeJS City Controls" });
