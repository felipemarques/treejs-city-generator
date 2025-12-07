import GUI from "lil-gui";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CityGenerator, CitySceneBuilder, } from "@sdk";
const canvas = document.getElementById("app");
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
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 4000);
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
const config = {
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
    },
    roads: {
        gridJitter: 0.08,
        arterialInterval: 3,
        diagonalCount: 2,
        streetWidth: 16,
        arterialWidth: 26,
        organicChance: 0.2,
    },
    buildings: {
        minHeight: 18,
        maxHeight: 240,
        podiumHeight: 12,
        coverage: 0.85,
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
    },
};
const builder = new CitySceneBuilder();
let generator = createGenerator();
let cityGroup;
function createGenerator() {
    return new CityGenerator(cloneConfig(config));
}
function cloneConfig(value) {
    return JSON.parse(JSON.stringify(value));
}
const rebuildCity = () => {
    generator = createGenerator();
    const city = generator.generateCity();
    if (cityGroup) {
        scene.remove(cityGroup);
    }
    cityGroup = builder.build(city);
    scene.add(cityGroup);
};
rebuildCity();
const gui = new GUI();
gui.title("TreeJS City Controls");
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
const roadsFolder = gui.addFolder("Roads");
roadsFolder.add(config.roads, "gridJitter", 0, 0.4, 0.01).onFinishChange(rebuildCity);
roadsFolder.add(config.roads, "arterialInterval", 2, 6, 1).onFinishChange(rebuildCity);
roadsFolder.add(config.roads, "diagonalCount", 0, 4, 1).onFinishChange(rebuildCity);
roadsFolder.add(config.roads, "organicChance", 0, 0.6, 0.05).onFinishChange(rebuildCity);
const buildingsFolder = gui.addFolder("Buildings");
buildingsFolder
    .add(config.buildings, "coverage", 0.2, 1, 0.05)
    .onFinishChange(rebuildCity);
buildingsFolder
    .add(config.buildings, "maxHeight", 40, 360, 5)
    .onFinishChange(rebuildCity);
const greeneryFolder = gui.addFolder("Greenery");
greeneryFolder
    .add(config.greenery, "patchCount", 0, 24, 1)
    .onFinishChange(rebuildCity);
greeneryFolder
    .add(config.greenery, "minRadius", 4, 30, 1)
    .onFinishChange(rebuildCity);
greeneryFolder
    .add(config.greenery, "maxRadius", 10, 80, 1)
    .onFinishChange(rebuildCity);
const handleResize = () => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
};
handleResize();
window.addEventListener("resize", handleResize);
const animate = () => {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
};
animate();
//# sourceMappingURL=main.js.map