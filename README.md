## TreeJS City Generator SDK

Laboratório experimental para criar algoritmos de geração procedural de cidades utilizando TreeJS/Three.js. O objetivo é oferecer blocos reutilizáveis (heightmap, malha viária, prédios e áreas verdes) e um builder que converte tudo em `THREE.Group`, permitindo importar direto em cenas TreeJS existentes.

### Principais módulos

- **`CityGenerator`** – Orquestra heightmap, estradas, prédios e parques a partir de um `CityGeneratorConfig`.
- **`ProceduralHeightmap`** – Noise composto (simplex + warp) com blending de perfis (planícies costeiras + platô central + anel montanhoso) e controles de octaves, frequência e intensidade.
- **`RoadNetworkGenerator`** – Malha híbrida (grade + diagonais) com jitter orgânico, ruas que seguem o relevo natural e diferenciação entre arteriais/coletoras/locais.
- **`BuildingGenerator`** – Subdivide cada quadra em lotes menores, gera múltiplos footprints por bloco e atribui tipos/cores/alturas escalonadas pela densidade do centro.
- **`GreeneryGenerator`** – Usa lotes vazios para gerar praças/parques com caminhos internos e árvores instanciadas.
- **`CitySceneBuilder`** – Constrói geometria `THREE.Mesh` com terreno deformado, estradas extrudadas, volumes dos prédios e patches verdes.

### Rodando os laboratórios

```bash
npm install
npm run dev
```

O `vite` inicia na pasta `examples/`. Acesse `http://localhost:5173/` para ver a lista de laboratórios disponíveis (cada página exibe um painel `Stats.js` no canto superior esquerdo com FPS em tempo real):

- `/basic-city/` – cidade padrão com relevo variado.
- `/compact-city/` – quadras menores e ruas estreitas para testar densidades altas.

Você pode adicionar novos lab pages duplicando uma pasta dentro de `examples/` e apontando `runCityLab` para um `CityGeneratorConfig` diferente.

### Usando o SDK no seu projeto

```ts
import { CityGenerator, CitySceneBuilder, type CityGeneratorConfig } from "treejs-city-generator";

const config: CityGeneratorConfig = { /* ...ver exemplo */ };
const generator = new CityGenerator(config);
const cityModel = generator.generateCity();

const builder = new CitySceneBuilder();
const meshGroup = builder.build(cityModel);
scene.add(meshGroup);
```

Você também pode usar apenas partes específicas (ex.: somente heightmap e rede viária) exportadas em `src/index.ts`. Para variar o terreno combine os parâmetros de `heightmap.profile`:

```ts
heightmap: {
  elevation: 80,
  profile: {
    coastRadius: 0.85,        // onde começa o declive para o “mar”
    coastFalloff: 0.6,        // intensidade desse declive
    plateauRadius: 0.2,       // platô central plano
    plateauBoost: 0.4,        // ganho extra no platô
    mountainRingRadius: 0.55, // centro do anel montanhoso
    mountainRingWidth: 0.25,  // largura do anel
    mountainStrength: 0.7,    // quanto o anel influencia o terreno
  },
},

roads: {
  streetWidth: 14,
  arterialWidth: 24,
  diagonalCount: 1,
  slope: {
    maxDriveableSlope: 8,  // limite de inclinação aceitável
    sampleSpacing: 24,     // passo de amostragem para checar inclinação
  },
},

buildings: {
  minHeight: 16,
  maxHeight: 260,
  podiumHeight: 12,
  coverage: 0.85, // probabilidade do lote receber construção
  lotSubdivision: {
    minColumns: 1,
    maxColumns: 3,
    minRows: 1,
    maxRows: 3,
    padding: 8, // recuo interno dentro da quadra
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
  treeDensity: 0.004,             // árvores por unidade de área
  treeHeightRange: [8, 18],       // altura do tronco
  treeCrownRadiusRange: [2, 4.5], // raio da copa
  pathWidthRatio: [0.08, 0.16],   // largura relativa da pista de caminhada
  minRoadDistance: 30,            // distância mínima de ruas para habilitar um parque
},
```

### Walk Mode e performance (laboratórios)

- Abra o painel “Player” no `lil-gui` e ative `Walk Mode`.
- A câmera vai automaticamente para um enquadramento em terceira pessoa, mas você continua usando o mouse para orbitar/zoom.
- Use `W/A/S/D` **ou** as setas para mover o boneco voxel (segure `Shift` para correr). A câmera fica colada em terceira pessoa, acompanhando o personagem.
- Desative o modo para voltar ao controle orbital livre.
- No painel **Quality** você pode reduzir a resolução do terreno, desligar vegetação ou desativar sombras para ganhar FPS. Quando Walk Mode está ativo, um patch de terreno de alta resolução acompanha o player, garantindo detalhes por perto mesmo com a malha global simplificada.

### Próximos passos sugeridos

1. **Sistemas de zonas** – implementar pesos distintos por distrito (industrial, residencial etc.) afetando largura das ruas e altura das construções.
2. **Exportadores** – criar serialização para `glTF` ou buffers para uso em pipelines offline.
3. **Camada de simulação** – adicionar agentes simples (veículos, pedestres) para validar conectividade das vias.
4. **Editor visual** – portar os controles do exemplo para um painel dedicado dentro da sua aplicação TreeJS.
