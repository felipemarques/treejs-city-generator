export type RoadType = "arterial" | "collector" | "local";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface HeightmapProfileConfig {
  coastRadius: number;
  coastFalloff: number;
  plateauRadius: number;
  plateauBoost: number;
  mountainRingRadius: number;
  mountainRingWidth: number;
  mountainStrength: number;
}

export interface HeightmapConfig {
  elevation: number;
  resolution: number;
  frequency: number;
  octaves: number;
  persistence: number;
  lacunarity: number;
  warpStrength: number;
  profile?: Partial<HeightmapProfileConfig>;
}

export interface RoadSlopeConfig {
  maxDriveableSlope: number;
  sampleSpacing: number;
}

export interface RoadNetworkConfig {
  gridJitter: number;
  arterialInterval: number;
  diagonalCount: number;
  streetWidth: number;
  arterialWidth: number;
  organicChance: number;
  slope?: Partial<RoadSlopeConfig>;
}

export interface BuildingConfig {
  minHeight: number;
  maxHeight: number;
  podiumHeight: number;
  coverage: number;
  colorPalettes: Record<string, string[]>;
  lotSubdivision?: Partial<LotSubdivisionConfig>;
}

export interface LotSubdivisionConfig {
  minColumns: number;
  maxColumns: number;
  minRows: number;
  maxRows: number;
  padding: number;
}

export interface GreeneryConfig {
  patchCount: number;
  minRadius: number;
  maxRadius: number;
  treeDensity?: number;
  treeHeightRange?: [number, number];
  treeCrownRadiusRange?: [number, number];
  pathWidthRatio?: [number, number];
  minRoadDistance?: number;
}

export interface CityGeneratorConfig {
  size: number;
  blockSize: number;
  downtownRadius: number;
  seed?: string;
  heightmap: HeightmapConfig;
  roads: RoadNetworkConfig;
  buildings: BuildingConfig;
  greenery?: GreeneryConfig;
}

export interface HeightmapSampler {
  readonly size: number;
  readonly resolution: number;
  sampleNormalized(x: number, z: number): number;
  getElevation(x: number, z: number): number;
  toGrid(resolution?: number): number[][];
}

export type RoadSupport = "ground" | "bridge" | "tunnel";

export interface RoadSegment {
  id: string;
  type: RoadType;
  width: number;
  start: Vec3;
  end: Vec3;
  elevation: number;
  support: RoadSupport;
  slopeDegrees: number;
}

export interface RoadNetwork {
  segments: RoadSegment[];
  intersections: Vec3[];
}

export interface BuildingInstance {
  id: string;
  position: Vec3;
  size: {
    width: number;
    depth: number;
    height: number;
  };
  rotation: number;
  color: string;
  type: "residential" | "commercial" | "industrial";
}

export interface ParkPatch {
  id: string;
  center: Vec3;
  radius: number;
  pathRadius: number;
  pathWidth: number;
  trees: TreeInstance[];
}

export interface TreeInstance {
  position: Vec3;
  trunkHeight: number;
  crownRadius: number;
}

export interface CityModel {
  heightmap: HeightmapSampler;
  roads: RoadNetwork;
  buildings: BuildingInstance[];
  parks: ParkPatch[];
}
