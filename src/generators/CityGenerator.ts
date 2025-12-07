import type {
  CityGeneratorConfig,
  CityModel,
  HeightmapSampler,
} from "../core/types";
import { BuildingGenerator } from "./buildings/BuildingGenerator";
import { GreeneryGenerator } from "./GreeneryGenerator";
import { ProceduralHeightmap } from "./heightmap/ProceduralHeightmap";
import { RoadNetworkGenerator } from "./roads/RoadNetworkGenerator";

export class CityGenerator {
  private readonly heightmap: HeightmapSampler;
  private readonly roadGenerator: RoadNetworkGenerator;
  private readonly buildingGenerator: BuildingGenerator;
  private readonly greeneryGenerator: GreeneryGenerator;

  constructor(private readonly config: CityGeneratorConfig) {
    this.heightmap = new ProceduralHeightmap(
      config.heightmap,
      config.size,
      config.seed,
    );

    this.roadGenerator = new RoadNetworkGenerator(config, this.heightmap);
    this.buildingGenerator = new BuildingGenerator(config, this.heightmap);
    this.greeneryGenerator = new GreeneryGenerator(config, this.heightmap);
  }

  generateCity(): CityModel {
    const roads = this.roadGenerator.generate();
    const buildingResult = this.buildingGenerator.generate();
    const parks = this.greeneryGenerator.fromEmptySlots(
      buildingResult.emptySlots,
      roads.segments,
    );

    return {
      heightmap: this.heightmap,
      roads,
      buildings: buildingResult.buildings,
      parks,
    };
  }
}
