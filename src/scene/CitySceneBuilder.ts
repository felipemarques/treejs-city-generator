import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  type MeshStandardMaterialParameters,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  Vector3,
} from "three";
import type { CityModel, RoadSupport, RoadType } from "../core/types";

export interface CitySceneBuilderOptions {
  terrainColor?: string;
  roadColors?: Partial<Record<RoadType, string>>;
  parkColor?: string;
  terrainResolutionDivisor?: number;
  includeVegetation?: boolean;
}

export class CitySceneBuilder {
  constructor(private readonly options: CitySceneBuilderOptions = {}) {}

  build(city: CityModel): Group {
    const root = new Group();
    root.name = "CityScene";

    root.add(this.createTerrain(city));
    root.add(this.createRoads(city));
    root.add(this.createBuildings(city));
    root.add(this.createParks(city));

    return root;
  }

  private createTerrain(city: CityModel): Mesh {
    const baseResolution = Math.max(1, city.heightmap.resolution - 1);
    const divisor = this.options.terrainResolutionDivisor ?? 1;
    const resolution = Math.max(1, Math.floor(baseResolution / divisor));
    const geometry = new PlaneGeometry(
      city.heightmap.size,
      city.heightmap.size,
      resolution,
      resolution,
    );

    geometry.rotateX(-Math.PI / 2);
    const position = geometry.attributes.position as BufferAttribute | undefined;

    if (!position) {
      throw new Error("Terrain geometry missing position attribute");
    }

    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i);
      const z = position.getZ(i);
      const elevation = city.heightmap.getElevation(x, z);
      position.setY(i, elevation);
    }

    position.needsUpdate = true;
    geometry.computeVertexNormals();

    return new Mesh(
      geometry,
      new MeshStandardMaterial({
        color: new Color(this.options.terrainColor ?? "#5a6044"),
        roughness: 0.95,
        metalness: 0.05,
      }),
    );
  }

  private createRoads(city: CityModel): Group {
    const group = new Group();
    group.name = "RoadNetwork";
    const colors: Record<RoadType, string> = {
      arterial: this.options.roadColors?.arterial ?? "#2b2b2b",
      collector: this.options.roadColors?.collector ?? "#32363c",
      local: this.options.roadColors?.local ?? "#3d3f45",
    };
    const supportColorFactor: Record<RoadSupport, number> = {
      ground: 1,
      bridge: 1.1,
      tunnel: 0.7,
    };
    const supportYOffset: Record<RoadSupport, number> = {
      ground: 0.05,
      bridge: 0.4,
      tunnel: -0.2,
    };

    for (const segment of city.roads.segments) {
      const direction = new Vector3(
        segment.end.x - segment.start.x,
        segment.end.y - segment.start.y,
        segment.end.z - segment.start.z,
      );
      const length = direction.length();

      if (length <= 0.01) continue;
      const color = new Color(colors[segment.type]).multiplyScalar(
        supportColorFactor[segment.support],
      );

      if (segment.support === "ground") {
        group.add(this.createGroundRoadMesh(segment, color, city));
        continue;
      }

      const geometry = new BoxGeometry(length, 0.2, segment.width);
      const mesh = new Mesh(
        geometry,
        new MeshStandardMaterial({
          color,
          roughness: 0.75,
          metalness: 0.1,
        }),
      );

      const midpoint = new Vector3()
        .copy(segment.start)
        .add(segment.end)
        .multiplyScalar(0.5);
      mesh.position.set(
        midpoint.x,
        midpoint.y + supportYOffset[segment.support],
        midpoint.z,
      );
      const quaternion = new Quaternion().setFromUnitVectors(
        new Vector3(1, 0, 0),
        direction.clone().normalize(),
      );
      mesh.quaternion.copy(quaternion);
      group.add(mesh);
    }

    return group;
  }

  private createBuildings(city: CityModel): Group {
    const group = new Group();
    group.name = "Buildings";

    const baseGeometry = new BoxGeometry(1, 1, 1);
    baseGeometry.translate(0, 0.5, 0);

    const batches = new Map<
      string,
      {
        data: typeof city.buildings;
        material: MeshStandardMaterial;
      }
    >();

    const getMaterial = (key: string, building: (typeof city.buildings)[number]) => {
      const existing = batches.get(key)?.material;
      if (existing) return existing;

      const materialProps: MeshStandardMaterialParameters = {
        color: new Color(building.color),
        roughness: 0.6,
        metalness: building.type === "commercial" ? 0.2 : 0.05,
      };
      if (building.type === "commercial") {
        materialProps.emissive = new Color("#1f2b38").multiplyScalar(0.15);
      }

      return new MeshStandardMaterial(materialProps);
    };

    const entries = new Map<string, typeof city.buildings>();
    for (const building of city.buildings) {
      const key = `${building.type}:${building.color}`;
      let list = entries.get(key);
      if (!list) {
        list = [];
        entries.set(key, list);
      }
      list.push(building);
    }

    const position = new Vector3();
    const scale = new Vector3();
    const quaternion = new Quaternion();
    const matrix = new Matrix4();

    for (const [key, list] of entries) {
      const material = getMaterial(key, list[0]!);
      const mesh = new InstancedMesh(baseGeometry, material, list.length);
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      list.forEach((building, index) => {
        position.set(building.position.x, building.position.y, building.position.z);
        scale.set(
          building.size.width,
          building.size.height,
          building.size.depth,
        );
        quaternion.setFromAxisAngle(new Vector3(0, 1, 0), building.rotation);
        matrix.compose(position, quaternion, scale);
        mesh.setMatrixAt(index, matrix);
      });

      mesh.instanceMatrix.needsUpdate = true;
      group.add(mesh);
    }

    return group;
  }

  private createParks(city: CityModel): Group {
    const group = new Group();
    group.name = "Parks";
    if (this.options.includeVegetation === false) {
      return group;
    }
    const grassColor = new Color(this.options.parkColor ?? "#2d5c1f");
    const grassMaterial = new MeshStandardMaterial({
      color: grassColor,
      roughness: 1,
      metalness: 0,
    });
    const pathMaterial = new MeshStandardMaterial({
      color: new Color("#d3c6a2"),
      roughness: 0.9,
      metalness: 0,
    });
    const trunkMaterial = new MeshStandardMaterial({
      color: new Color("#4e3c2b"),
      roughness: 0.9,
      metalness: 0.05,
    });
    const crownMaterial = new MeshStandardMaterial({
      color: new Color("#2e6a2d"),
      roughness: 0.7,
      metalness: 0.05,
    });
    const trunkGeometry = new CylinderGeometry(0.5, 0.5, 1, 6);
    const crownGeometry = new ConeGeometry(1, 1.4, 8);

    trunkGeometry.translate(0, 0.5, 0);
    crownGeometry.translate(0, 0.5, 0);

    for (const park of city.parks) {
      const grassGeometry = new CircleGeometry(park.radius, 32);
      grassGeometry.rotateX(-Math.PI / 2);
      this.drapeGeometryOnTerrain(grassGeometry, park.center, city);
      const grassMesh = new Mesh(grassGeometry, grassMaterial);
      grassMesh.position.set(park.center.x, park.center.y, park.center.z);
      group.add(grassMesh);

      if (park.pathWidth > 0.5) {
        const innerRadius = Math.max(0, park.pathRadius);
        const outerRadius = Math.min(park.radius, park.pathRadius + park.pathWidth);
        const width = outerRadius - innerRadius;
        if (width > 0.25) {
          const pathGeometry = new RingGeometry(innerRadius, outerRadius, 32);
          pathGeometry.rotateX(-Math.PI / 2);
          this.drapeGeometryOnTerrain(pathGeometry, park.center, city, 0.02);
          const pathMesh = new Mesh(pathGeometry, pathMaterial);
          pathMesh.position.set(park.center.x, park.center.y, park.center.z);
          group.add(pathMesh);
        }
      }

      const trees = this.createTreeInstances(
        park,
        trunkGeometry,
        crownGeometry,
        trunkMaterial,
        crownMaterial,
      );
      if (trees) {
        group.add(trees);
      }
    }

    return group;
  }

  private createTreeInstances(
    park: CityModel["parks"][number],
    trunkGeometry: CylinderGeometry,
    crownGeometry: ConeGeometry,
    trunkMaterial: MeshStandardMaterial,
    crownMaterial: MeshStandardMaterial,
  ): Group | undefined {
    if (!park.trees.length) {
      return undefined;
    }

    const treeGroup = new Group();
    const trunkMesh = new InstancedMesh(trunkGeometry, trunkMaterial, park.trees.length);
    const crownMesh = new InstancedMesh(crownGeometry, crownMaterial, park.trees.length);
    const matrix = new Matrix4();
    const position = new Vector3();
    const scale = new Vector3();
    const quaternion = new Quaternion();
    quaternion.identity();

    park.trees.forEach((tree, index) => {
      const trunkRadius = Math.max(0.2, tree.crownRadius * 0.18);
      scale.set(trunkRadius, tree.trunkHeight, trunkRadius);
      position.set(
        tree.position.x,
        tree.position.y,
        tree.position.z,
      );
      matrix.compose(position, quaternion, scale);
      trunkMesh.setMatrixAt(index, matrix);

      const crownHeight = tree.crownRadius * 1.6;
      scale.set(tree.crownRadius, crownHeight, tree.crownRadius);
      position.set(
        tree.position.x,
        tree.position.y + tree.trunkHeight,
        tree.position.z,
      );
      matrix.compose(position, quaternion, scale);
      crownMesh.setMatrixAt(index, matrix);
    });

    trunkMesh.instanceMatrix.needsUpdate = true;
    crownMesh.instanceMatrix.needsUpdate = true;
    trunkMesh.castShadow = true;
    crownMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    crownMesh.receiveShadow = true;

    treeGroup.add(trunkMesh);
    treeGroup.add(crownMesh);
    return treeGroup;
  }

  private createGroundRoadMesh(
    segment: CityModel["roads"]["segments"][number],
    color: Color,
    city: CityModel,
  ): Mesh {
    const start = new Vector3(segment.start.x, segment.start.y, segment.start.z);
    const end = new Vector3(segment.end.x, segment.end.y, segment.end.z);
    const length = start.distanceTo(end);
    const subdivisions = Math.max(2, Math.ceil(length / 12));
    const vertexCount = subdivisions * 2;
    const positions = new Float32Array(vertexCount * 3);
    const uvs = new Float32Array(vertexCount * 2);
    const indices: number[] = [];
    const tangent = end.clone().sub(start);
    const planar = new Vector3(tangent.x, 0, tangent.z);
    if (planar.lengthSq() < 1e-6) {
      planar.set(1, 0, 0);
    }
    planar.normalize();
    const lateral = new Vector3(-planar.z, 0, planar.x).normalize();
    const halfWidth = segment.width / 2;

    for (let i = 0; i < subdivisions; i += 1) {
      const t = i / (subdivisions - 1);
      const base = start.clone().lerp(end, t);
      const left = base.clone().addScaledVector(lateral, -halfWidth);
      const right = base.clone().addScaledVector(lateral, halfWidth);
      left.y = city.heightmap.getElevation(left.x, left.z) + 0.05;
      right.y = city.heightmap.getElevation(right.x, right.z) + 0.05;

      const leftIdx = i * 6;
      const rightIdx = i * 6 + 3;
      positions[leftIdx] = left.x;
      positions[leftIdx + 1] = left.y;
      positions[leftIdx + 2] = left.z;
      positions[rightIdx] = right.x;
      positions[rightIdx + 1] = right.y;
      positions[rightIdx + 2] = right.z;

      const uvBase = i * 4;
      uvs[uvBase] = 0;
      uvs[uvBase + 1] = t;
      uvs[uvBase + 2] = 1;
      uvs[uvBase + 3] = t;

      if (i < subdivisions - 1) {
        const current = i * 2;
        const next = current + 2;
        indices.push(current, current + 1, next + 1);
        indices.push(current, next + 1, next);
      }
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    return new Mesh(
      geometry,
      new MeshStandardMaterial({
        color,
        roughness: 0.78,
        metalness: 0.08,
      }),
    );
  }

  private drapeGeometryOnTerrain(
    geometry: BufferGeometry,
    center: { x: number; y: number; z: number },
    city: CityModel,
    offset = 0,
  ): void {
    const position = geometry.getAttribute("position") as BufferAttribute | undefined;
    if (!position) return;

    for (let i = 0; i < position.count; i += 1) {
      const localX = position.getX(i);
      const localZ = position.getZ(i);
      const worldX = center.x + localX;
      const worldZ = center.z + localZ;
      const elevation = city.heightmap.getElevation(worldX, worldZ);
      const relativeY = elevation - center.y + offset;
      position.setY(i, relativeY);
    }

    position.needsUpdate = true;
    geometry.computeVertexNormals();
  }
}
