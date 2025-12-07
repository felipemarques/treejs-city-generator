import GUI from "lil-gui";
import Stats from "stats.js";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  CityGenerator,
  CitySceneBuilder,
  type CityGeneratorConfig,
  type CityModel,
  type HeightmapSampler,
} from "@sdk";

export interface CityLabOptions {
  config: CityGeneratorConfig;
  guiTitle?: string;
  canvasId?: string;
}

export function runCityLab(options: CityLabOptions) {
  const config = cloneConfig(options.config);
  const canvasId = options.canvasId ?? "app";
  const canvas = document.getElementById(canvasId) as HTMLCanvasElement | null;
  if (!canvas) {
    throw new Error(`Canvas element #${canvasId} not found`);
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0b1320");
  scene.fog = new THREE.Fog("#0b1320", 400, 2500);
  const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    4000,
  );
  camera.position.set(-250, 280, 250);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI / 2.1;

  scene.add(new THREE.AmbientLight("#dfe9ff", 0.45));
  const sun = new THREE.DirectionalLight("#fdf9f0", 0.85);
  sun.position.set(-350, 600, 150);
  sun.castShadow = true;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 1500;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);

  const stats = new Stats();
  stats.showPanel(0);
  stats.dom.style.cssText = "position:fixed;top:8px;left:8px;z-index:1000;";
  document.body.appendChild(stats.dom);

  const qualitySettings = {
    terrainDivisor: 1,
    vegetation: true,
    shadows: true,
  };

  let builderOptions = () => ({
    includeVegetation: qualitySettings.vegetation,
    terrainResolutionDivisor: qualitySettings.terrainDivisor,
  });

  let generator = createGenerator();
  let cityGroup: THREE.Group | undefined;
  let currentCity: CityModel | undefined;

  const player = createVoxelWalker();
  player.castShadow = true;
  scene.add(player);
  const pressedKeys = new Set<string>();
  const movementKeys = new Set([
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "ShiftLeft",
    "ShiftRight",
  ]);
  const clock = new THREE.Clock();
  const walkSettings = { walkMode: false, speed: 70 };
  let isWalkMode = false;
  const defaultThirdPersonOffset = new THREE.Vector3(0, 24, 48);
  const detailHelper = new TerrainDetailHelper(scene);
  detailHelper.setEnabled(false);

  const savedCameraState = {
    position: camera.position.clone(),
    target: controls.target.clone(),
  };
  const lastPlayerPosition = new THREE.Vector3();

  function createGenerator() {
    return new CityGenerator(cloneConfig(config));
  }

  const rebuildCity = () => {
    generator = createGenerator();
    const city = generator.generateCity();
    currentCity = city;
    sun.castShadow = qualitySettings.shadows;
    if (cityGroup) {
      scene.remove(cityGroup);
    }
    const builder = new CitySceneBuilder(builderOptions());
    cityGroup = builder.build(city);
    scene.add(cityGroup);
    centerPlayerOnCity();
    detailHelper.rebuild(city.heightmap);
    detailHelper.setEnabled(isWalkMode);
  };

  rebuildCity();

  const gui = new GUI();
  gui.title(options.guiTitle ?? "TreeJS City Controls");
  gui.add(config, "seed").onFinishChange(rebuildCity);
  gui.add(config, "size", 400, 2000, 20).onFinishChange(rebuildCity);
  gui
    .add(config, "blockSize", 30, 140, 1)
    .onFinishChange(() => {
      config.downtownRadius = Math.max(config.blockSize * 2, config.downtownRadius);
      rebuildCity();
    });
  gui
    .add(config, "downtownRadius", 150, 600, 10)
    .onFinishChange(rebuildCity);

  const heightFolder = gui.addFolder("Heightmap");
  heightFolder.add(config.heightmap, "elevation", 10, 200, 1).onFinishChange(rebuildCity);
  heightFolder.add(config.heightmap, "frequency", 0.2, 2, 0.05).onFinishChange(rebuildCity);
  heightFolder.add(config.heightmap, "octaves", 1, 6, 1).onFinishChange(rebuildCity);
  heightFolder
    .add(config.heightmap, "warpStrength", 0, 2, 0.05)
    .onFinishChange(rebuildCity);
  const profileFolder = heightFolder.addFolder("Terrain profile");
  profileFolder
    .add(config.heightmap.profile!, "coastRadius", 0.55, 0.98, 0.01)
    .onFinishChange(rebuildCity);
  profileFolder
    .add(config.heightmap.profile!, "coastFalloff", 0.2, 1, 0.01)
    .onFinishChange(rebuildCity);
  profileFolder
    .add(config.heightmap.profile!, "plateauRadius", 0.05, 0.5, 0.01)
    .onFinishChange(rebuildCity);
  profileFolder
    .add(config.heightmap.profile!, "plateauBoost", 0, 1, 0.01)
    .onFinishChange(rebuildCity);
  profileFolder
    .add(config.heightmap.profile!, "mountainRingRadius", 0.2, 1, 0.01)
    .onFinishChange(rebuildCity);
  profileFolder
    .add(config.heightmap.profile!, "mountainRingWidth", 0.05, 0.6, 0.01)
    .onFinishChange(rebuildCity);
  profileFolder
    .add(config.heightmap.profile!, "mountainStrength", 0, 1, 0.01)
    .onFinishChange(rebuildCity);

  const roadsFolder = gui.addFolder("Roads");
  roadsFolder.add(config.roads, "gridJitter", 0, 0.4, 0.01).onFinishChange(rebuildCity);
  roadsFolder.add(config.roads, "arterialInterval", 2, 6, 1).onFinishChange(rebuildCity);
  roadsFolder.add(config.roads, "diagonalCount", 0, 4, 1).onFinishChange(rebuildCity);
  roadsFolder.add(config.roads, "organicChance", 0, 0.6, 0.05).onFinishChange(rebuildCity);
  const slopeFolder = roadsFolder.addFolder("Slope rules");
  slopeFolder
    .add(config.roads.slope!, "maxDriveableSlope", 2, 20, 0.5)
    .onFinishChange(rebuildCity);
  slopeFolder
    .add(config.roads.slope!, "sampleSpacing", 6, 60, 1)
    .onFinishChange(rebuildCity);

  const buildingsFolder = gui.addFolder("Buildings");
  buildingsFolder
    .add(config.buildings, "coverage", 0.2, 1, 0.05)
    .onFinishChange(rebuildCity);
  buildingsFolder
    .add(config.buildings, "maxHeight", 40, 360, 5)
    .onFinishChange(rebuildCity);
  const lotFolder = buildingsFolder.addFolder("Lot subdivision");
  lotFolder
    .add(config.buildings.lotSubdivision!, "minColumns", 1, 4, 1)
    .onFinishChange(rebuildCity);
  lotFolder
    .add(config.buildings.lotSubdivision!, "maxColumns", 1, 6, 1)
    .onFinishChange(rebuildCity);
  lotFolder
    .add(config.buildings.lotSubdivision!, "minRows", 1, 4, 1)
    .onFinishChange(rebuildCity);
  lotFolder
    .add(config.buildings.lotSubdivision!, "maxRows", 1, 6, 1)
    .onFinishChange(rebuildCity);
  lotFolder
    .add(config.buildings.lotSubdivision!, "padding", 2, 20, 0.5)
    .onFinishChange(rebuildCity);

  const greeneryFolder = gui.addFolder("Greenery");
  greeneryFolder
    .add(config.greenery!, "patchCount", 0, 24, 1)
    .onFinishChange(rebuildCity);
  greeneryFolder
    .add(config.greenery!, "minRadius", 4, 30, 1)
    .onFinishChange(rebuildCity);
  greeneryFolder
    .add(config.greenery!, "maxRadius", 10, 80, 1)
    .onFinishChange(rebuildCity);

  const qualityFolder = gui.addFolder("Quality");
  qualityFolder
    .add(qualitySettings, "terrainDivisor", 1, 4, 0.5)
    .name("Terrain divisor")
    .onFinishChange(rebuildCity);
  qualityFolder
    .add(qualitySettings, "vegetation")
    .name("Vegetation")
    .onChange(rebuildCity);
  qualityFolder
    .add(qualitySettings, "shadows")
    .name("Shadows")
    .onChange(() => {
      sun.castShadow = qualitySettings.shadows;
    });

  const playerFolder = gui.addFolder("Player");
  playerFolder
    .add(walkSettings, "walkMode")
    .name("Walk Mode")
    .onChange((value: boolean) => toggleWalkMode(value));
  playerFolder
    .add(walkSettings, "speed", 20, 140, 1)
    .name("Walk Speed");

  const handleResize = () => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };

  handleResize();
  window.addEventListener("resize", handleResize);
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);

  const animate = () => {
    requestAnimationFrame(animate);
    stats.begin();
    const delta = clock.getDelta();
    if (isWalkMode && currentCity) {
      updatePlayer(delta, currentCity);
      syncCameraWithPlayer();
      detailHelper.update(player.position);
    }
    controls.update();
    renderer.render(scene, camera);
    stats.end();
  };

  animate();

  function createVoxelWalker() {
    const group = new THREE.Group();
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: "#ffb38a",
      roughness: 0.8,
      metalness: 0.1,
    });
    const shirtMaterial = new THREE.MeshStandardMaterial({
      color: "#2c3e8f",
      roughness: 0.7,
      metalness: 0.05,
    });
    const legMaterial = new THREE.MeshStandardMaterial({
      color: "#2f2f2f",
      roughness: 0.9,
    });

    const head = new THREE.Mesh(new THREE.BoxGeometry(4.5, 4.5, 4.5), bodyMaterial);
    head.position.set(0, 9, 0);
    head.castShadow = true;
    group.add(head);

    const body = new THREE.Mesh(new THREE.BoxGeometry(6, 7, 3.5), shirtMaterial);
    body.position.set(0, 4.5, 0);
    body.castShadow = true;
    group.add(body);

    const armGeometry = new THREE.BoxGeometry(2, 6.5, 2);
    const leftArm = new THREE.Mesh(armGeometry, shirtMaterial);
    leftArm.position.set(-4.25, 4.5, 0);
    leftArm.castShadow = true;
    group.add(leftArm);
    const rightArm = leftArm.clone();
    rightArm.position.x = 4.25;
    group.add(rightArm);

    const legGeometry = new THREE.BoxGeometry(2.2, 6.5, 2.2);
    const leftLeg = new THREE.Mesh(legGeometry, legMaterial);
    leftLeg.position.set(-1.4, 1.5, 0);
    leftLeg.castShadow = true;
    group.add(leftLeg);
    const rightLeg = leftLeg.clone();
    rightLeg.position.x = 1.4;
    group.add(rightLeg);

    const box = new THREE.Box3().setFromObject(group);
    const minY = box.min.y;
    const height = box.max.y - box.min.y;
    group.position.y -= minY;
    group.userData.baseOffset = -minY;
    group.userData.height = height;
    return group;
  }

  function centerPlayerOnCity() {
    if (!currentCity) return;
    const initialX = 0;
    const initialZ = 0;
    const ground = currentCity.heightmap.getElevation(initialX, initialZ);
    const baseOffset = (player.userData.baseOffset as number) ?? 0;
    player.position.set(initialX, ground + baseOffset, initialZ);
    lastPlayerPosition.copy(player.position);
    detailHelper.update(player.position);
  }

  function toggleWalkMode(enabled: boolean) {
    isWalkMode = enabled;
    walkSettings.walkMode = enabled;
    controls.enablePan = !enabled;
    controls.enableZoom = true;
    controls.enableRotate = true;
    if (enabled) {
      savedCameraState.position.copy(camera.position);
      savedCameraState.target.copy(controls.target);
      controls.target.copy(player.position);
      camera.position.copy(player.position).add(defaultThirdPersonOffset);
      lastPlayerPosition.copy(player.position);
      detailHelper.setEnabled(true);
      detailHelper.update(player.position);
    } else {
      controls.target.copy(savedCameraState.target);
      camera.position.copy(savedCameraState.position);
      detailHelper.setEnabled(false);
    }
  }

  function syncCameraWithPlayer() {
    const delta = player.position.clone().sub(lastPlayerPosition);
    if (delta.lengthSq() > 0) {
      camera.position.add(delta);
      controls.target.add(delta);
      lastPlayerPosition.copy(player.position);
    } else {
      controls.target.copy(player.position);
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (!movementKeys.has(event.code)) return;
    pressedKeys.add(event.code);
    if (isWalkMode) {
      event.preventDefault();
      controls.target.copy(player.position);
    }
  }

  function handleKeyUp(event: KeyboardEvent) {
    if (!movementKeys.has(event.code)) return;
    pressedKeys.delete(event.code);
  }

  function updatePlayer(delta: number, city: CityModel) {
    const moveDir = new THREE.Vector3();
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() > 0) {
      forward.normalize();
    } else {
      forward.set(0, 0, -1);
    }
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0));
    if (right.lengthSq() > 0) {
      right.normalize();
    } else {
      right.set(1, 0, 0);
    }

    if (pressedKeys.has("KeyW") || pressedKeys.has("ArrowUp")) moveDir.add(forward);
    if (pressedKeys.has("KeyS") || pressedKeys.has("ArrowDown"))
      moveDir.add(forward.clone().multiplyScalar(-1));
    if (pressedKeys.has("KeyA") || pressedKeys.has("ArrowLeft"))
      moveDir.add(right.clone().multiplyScalar(-1));
    if (pressedKeys.has("KeyD") || pressedKeys.has("ArrowRight")) moveDir.add(right);

    const baseOffset = (player.userData.baseOffset as number) ?? 0;
    if (moveDir.lengthSq() > 0) {
      moveDir.normalize();
      const speedMultiplier =
        pressedKeys.has("ShiftLeft") || pressedKeys.has("ShiftRight") ? 1.6 : 1;
      const distance = walkSettings.speed * speedMultiplier * delta;
      player.position.addScaledVector(moveDir, distance);
      const half = config.size / 2 - 10;
      player.position.x = THREE.MathUtils.clamp(player.position.x, -half, half);
      player.position.z = THREE.MathUtils.clamp(player.position.z, -half, half);
      const ground = city.heightmap.getElevation(player.position.x, player.position.z);
      player.position.y = ground + baseOffset;
      player.rotation.y = Math.atan2(moveDir.x, moveDir.z);
    } else {
      const ground = city.heightmap.getElevation(player.position.x, player.position.z);
      player.position.y = ground + baseOffset;
    }
  }
}

const cloneConfig = <T>(value: T): T => JSON.parse(JSON.stringify(value));

class TerrainDetailHelper {
  private mesh: THREE.Mesh | null = null;
  private geometry: THREE.PlaneGeometry | null = null;
  private heightmap?: HeightmapSampler;
  private readonly size = 220;
  private readonly segments = 48;

  constructor(private readonly scene: THREE.Scene) {}

  rebuild(heightmap: HeightmapSampler) {
    this.heightmap = heightmap;
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      (this.mesh.material as THREE.Material).dispose();
    }
    const geometry = new THREE.PlaneGeometry(this.size, this.size, this.segments, this.segments);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.MeshStandardMaterial({
      color: "#63694f",
      transparent: true,
      opacity: 0.85,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.visible = false;
    this.scene.add(this.mesh);
    this.geometry = geometry;
  }

  setEnabled(value: boolean) {
    if (this.mesh) {
      this.mesh.visible = value && !!this.heightmap;
    }
  }

  update(position: THREE.Vector3) {
    if (!this.mesh || !this.geometry || !this.heightmap || !this.mesh.visible) return;
    const attr = this.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < attr.count; i += 1) {
      const localX = attr.getX(i);
      const localZ = attr.getZ(i);
      const worldX = position.x + localX;
      const worldZ = position.z + localZ;
      const height = this.heightmap.getElevation(worldX, worldZ);
      attr.setY(i, height - position.y);
    }
    attr.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this.mesh.position.set(position.x, position.y, position.z);
  }
}
