# Porto 3D Procedural e Interativo

Aplicação web de modelagem, visualização e simulação de um **porto industrial tridimensional**, construído inteiramente de forma **procedural** com Three.js e TypeScript. Todos os objetos — navio, guindaste STS, contêineres, veículos, edificações, água e céu — são gerados por código a partir de uma seed determinística. Nenhum modelo 3D externo é utilizado.

> Prova de conceito (PoC) para avaliar modelagem procedural, renderização em tempo real, animação de máquinas industriais, simulação logística, iluminação dinâmica, interação 3D e arquitetura modular. A caracterização do experimento está em [`note.md`](note.md).

---

## Caracterização do experimento

Este projeto constitui uma prova de conceito (*Proof of Concept — PoC*) realizada em 23/12/2026 e destinada a avaliar a capacidade de um modelo de linguagem de grande escala (*Large Language Model — LLM*) no desenvolvimento de aplicações web tridimensionais por meio de técnicas de **modelagem e programação procedural**.

O experimento utilizou o modelo **DeepSeek V4.1 Flash 12-14** como agente de apoio ao processo de desenvolvimento, incluindo a geração, estruturação e implementação de código para construção de um ambiente 3D interativo executado diretamente no navegador.

A aplicação consiste em uma simulação procedural de um ambiente portuário industrial, contemplando a composição geométrica de elementos tridimensionais, como navio porta-contêineres, guindastes, estruturas operacionais e veículos de apoio. Também foram implementados mecanismos de animação, movimentação de componentes, iluminação e interação com a cena.

Do ponto de vista técnico, o estudo busca avaliar a aplicabilidade de modelos de IA na geração de aplicações gráficas interativas, especialmente quanto à capacidade de produzir estruturas geométricas por código, implementar comportamentos dinâmicos e integrar diferentes componentes de uma aplicação 3D para a web.

### Métrica de custo do experimento

O custo total registrado para a utilização do modelo durante as atividades de desenvolvimento e testes foi de **US$ 0,40 (quarenta centavos de dólar)**.

Esse valor representa exclusivamente o consumo computacional associado às interações com o modelo de IA, não contemplando eventuais custos de infraestrutura, hospedagem, domínio ou serviços externos.

### Considerações

O experimento demonstra uma aplicação prática do desenvolvimento assistido por IA na construção de ambientes tridimensionais procedurais para a web. Além da avaliação funcional da simulação, a PoC permite observar a relação entre capacidade de geração de código, complexidade da implementação e custo de utilização do modelo.

Os resultados constituem uma referência inicial para estudos posteriores envolvendo engenharia de software assistida por IA, geração procedural de conteúdo 3D e desenvolvimento de aplicações gráficas interativas com baixo custo de prototipagem.

---

![Visão geral do porto](public/screenshots/01-visao-geral.png)

---

## Sumário

1. [Descrição](#descrição)
2. [Objetivos](#objetivos)
3. [Demonstração visual](#demonstração-visual)
4. [Funcionalidades](#funcionalidades)
5. [Tecnologias](#tecnologias)
6. [Arquitetura](#arquitetura)
7. [Estrutura de diretórios](#estrutura-de-diretórios)
8. [Pré-requisitos](#pré-requisitos)
9. [Instalação](#instalação)
10. [Execução](#execução)
11. [Controles](#controles)
12. [Modelagem procedural](#modelagem-procedural)
13. [Sistema de animação](#sistema-de-animação)
14. [Sistema de iluminação](#sistema-de-iluminação)
15. [Interações](#interações)
16. [Modos de câmera](#modos-de-câmera)
17. [Galeria de screenshots](#galeria-de-screenshots)
18. [Diagramas](#diagramas)
19. [Testes](#testes)
20. [Desempenho](#desempenho)
21. [Configurações](#configurações)
22. [Limitações](#limitações)
23. [Próximas evoluções](#próximas-evoluções)
24. [Licença](#licença)
25. [Créditos e referências técnicas](#créditos-e-referências-técnicas)

---

## Descrição

O porto é composto por uma área terrestre de 250 × 180 m, um cais de 220 × 35 m, um navio porta-contêineres de 160 × 25 m atracado lateralmente, um guindaste ship-to-shore (STS) de 58 m de altura, um pátio logístico com centenas de contêineres, armazém, prédio administrativo, portaria com cancela animada, torres de iluminação, veículos em circulação, rebocador, boias e um mar procedural com shader próprio.

A cena é reproduzível: a mesma seed gera sempre a mesma distribuição de contêineres, cores, veículos e elementos cenográficos. O botão **Regenerar cenário** cria uma nova seed.

## Objetivos

- Demonstrar modelagem 3D procedural parametrizável e reprodutível.
- Renderizar em tempo real no navegador com WebGL 2, sem plugins.
- Animar máquinas industriais com máquinas de estados e interpolação suave.
- Simular processos logísticos (ciclo do guindaste, rotas de veículos, ocupação do pátio).
- Oferecer iluminação dinâmica (dia, pôr do sol, noite) e efeitos atmosféricos.
- Permitir interação por seleção de objetos, painéis e câmeras alternativas.
- Manter arquitetura modular, tipada e testável.
- Servir como material didático de computação gráfica e automação industrial.

## Demonstração visual

| Dia | Pôr do sol | Noite |
|---|---|---|
| ![Dia](public/screenshots/01-visao-geral.png) | ![Pôr do sol](public/screenshots/09-por-do-sol.png) | ![Noite](public/screenshots/06-modo-noturno.png) |

## Funcionalidades

**Cenário**
- Navio porta-contêineres com casco gerado por loft de seções transversais (proa afilada, popa diferenciada, bulbo, linha d'água, obra viva vermelha, obra morta azul-marinho).
- Superestrutura com ponte de comando, janelas panorâmicas, passarelas, escadas, chaminé, mastro, radar rotativo, antenas, botes e luzes de navegação.
- Guindaste STS com pórtico treliçado, lança treliçada, A-frame, cabos, cabine, casa de máquinas, contrapeso, trolley, spreader e contêiner suspenso.
- Pátio logístico com sistema de ocupação de posições, pilhas de 1 a 4 níveis e `InstancedMesh` por tipo.
- Cais com concreto texturizado, defensas, cabeços, trilhos, escadas, tubulações, hidrantes, cones, faixas zebradas, setas, faixas de pedestres e placas.
- Armazém com telhado inclinado, telhas corrugadas, portões, docas, ventiladores e calhas.
- Prédio administrativo de 3 pavimentos com estacionamento.
- Portaria com guarita, cancela animada, semáforo, vias e cerca perimetral.
- 9 torres de iluminação treliçadas com refletores emissivos e luzes pontuais.
- Caminhões, reach stacker e empilhadeira procedurais.
- Rebocador em percurso delimitado, boias com luz intermitente e quebra-mar.
- Mar com shader customizado: ondas, Fresnel, brilho especular, espuma e reflexos noturnos.
- Céu procedural com gradiente, sol, estrelas e nuvens estilizadas.

**Simulação**
- Máquina de estados do guindaste com 10 etapas e ciclo contínuo.
- Cabos que acompanham trolley e spreader em tempo real.
- Rotas Catmull-Rom para veículos com orientação por tangente e rotação de rodas.
- Relógio virtual com delta limitado, pausa, retomada, reinício e velocidades 0,25x–4x.
- Ciclo dia/noite automático ou manual (00:00–23:59).
- Clima: limpo, chuva (partículas) e neblina; densidade de neblina ajustável.
- Fumaça de chaminé influenciada pelo vento.

**Interação e UI**
- Seleção por raycasting (incluindo instâncias do pátio) com destaque visual.
- Inspetor com nome, tipo, fatos técnicos ao vivo e ações contextuais.
- 5 modos de câmera: orbital, aérea, isométrica (ortográfica), cinematográfica e acompanhamento.
- Painel de camadas (9 camadas), controles de operação, qualidade gráfica (4 perfis).
- Monitor de desempenho com dados reais do renderer.
- Modo didático com rótulos 3D e modo de depuração (wireframe, eixos, bounding boxes, trajetórias).
- Atalhos de teclado e suporte a toque (OrbitControls).

## Tecnologias

| Tecnologia | Finalidade |
|---|---|
| Three.js 0.188 | Renderização e modelagem 3D |
| TypeScript 5.9 | Implementação tipada e modular |
| Vite 8 | Desenvolvimento e empacotamento |
| WebGL 2 | Aceleração gráfica |
| OrbitControls | Navegação tridimensional |
| Raycaster | Seleção de objetos |
| InstancedMesh | Otimização de objetos repetitivos |
| EffectComposer + UnrealBloomPass | Pós-processamento gráfico |
| Playwright | Testes end-to-end e captura de screenshots |
| Vitest | Testes unitários |
| Mermaid | Diagramas de arquitetura |

Sem React: TypeScript puro com Three.js reduz dependências e facilita o entendimento didático.

## Arquitetura

```mermaid
flowchart TD
    UI["Interface Web"] --> APP["Application Controller"]
    APP --> SIM["Simulation Manager"]
    APP --> SCENE["Scene Manager"]
    APP --> CAM["Camera Manager"]
    APP --> INT["Interaction Manager"]

    SCENE --> SHIP["Ship Generator"]
    SCENE --> CRANE["Crane Generator"]
    SCENE --> YARD["Container Yard"]
    SCENE --> VEH["Vehicle Generator"]
    SCENE --> ENV["Environment"]
    SCENE --> INFRA["Infrastructure"]

    SIM --> CRANE
    SIM --> VEH
    SIM --> ENV

    INT --> SCENE
    INT --> UI

    APP --> RENDER["Render Manager"]
    RENDER --> GPU["WebGL Renderer"]
```

### Responsabilidades

| Módulo | Responsabilidade |
|---|---|
| `Application` | Inicialização, integração dos módulos, ciclo de vida, tratamento de erros, API de depuração |
| `SceneManager` | Cena, grupos por camada, registro de entidades selecionáveis (incluindo instâncias) |
| `RenderManager` | Renderer, sombras, pós-processamento, redimensionamento, estatísticas reais |
| `SimulationManager` | Relógio virtual, delta limitado, escala temporal, pausa/retomada, eventos |
| `InteractionManager` | Raycasting, seleção, destaque, foco de câmera |
| `CameraManager` | Câmeras orbital, aérea, isométrica, cinematográfica e de acompanhamento |
| `EventBus` | Barramento de eventos operacionais desacoplado |
| `TextureFactory` | Texturas procedurais em Canvas (concreto, asfalto, metal, contêiner, placas, nuvens) |
| `MaterialFactory` | Materiais PBR reutilizáveis e compartilhados |
| `GeometryFactory` | Biblioteca de geometrias e helpers (vigas, treliças, guarda-corpos, escadas, rodas, cabos) |
| `SeededRandom` | PRNG determinístico (mulberry32) |
| `MergeUtils` | Fusão de malhas estáticas por material para reduzir draw calls |

## Estrutura de diretórios

```text
porto-3d-procedural/
├── README.md
├── note.md                    # caracterização do experimento
├── LICENSE
├── .gitignore
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
├── playwright.config.ts
├── index.html
├── public/
│   ├── favicon.svg
│   └── screenshots/           # 26 screenshots reais da aplicação
├── src/
│   ├── main.ts
│   ├── app/Application.ts
│   ├── core/
│   │   ├── SceneManager.ts
│   │   ├── RenderManager.ts
│   │   ├── CameraManager.ts
│   │   ├── SimulationManager.ts
│   │   ├── InteractionManager.ts
│   │   └── EventBus.ts
│   ├── procedural/
│   │   ├── SeededRandom.ts
│   │   ├── GeometryFactory.ts
│   │   ├── MaterialFactory.ts
│   │   ├── TextureFactory.ts
│   │   └── MergeUtils.ts
│   ├── entities/
│   │   ├── ship/Ship.ts
│   │   ├── crane/Crane.ts
│   │   ├── container/ContainerFactory.ts
│   │   ├── container/ContainerYard.ts
│   │   ├── vehicles/Vehicles.ts
│   │   ├── buildings/Buildings.ts
│   │   └── infrastructure/Quay.ts
│   │   └── infrastructure/Marine.ts
│   ├── environment/
│   │   ├── Water.ts
│   │   ├── Sky.ts
│   │   ├── Lighting.ts
│   │   ├── Weather.ts
│   │   └── DayNightCycle.ts
│   ├── simulation/
│   │   ├── RouteManager.ts
│   │   └── VehicleController.ts
│   ├── ui/ControlPanel.ts
│   ├── config/sceneConfig.ts
│   ├── types/index.ts
│   └── styles/main.css
├── tests/
│   ├── unit/                  # 5 arquivos, 32 testes
│   └── e2e/                   # 13 testes Playwright
├── scripts/capture-screenshots.ts
└── docs/
    ├── architecture.md
    ├── procedural-modeling.md
    ├── simulation.md
    ├── performance.md
    └── handoff.md
```

## Pré-requisitos

- **Node.js** 20+ (testado com Node 26.11)
- **npm** 10+
- Navegador moderno com **WebGL 2** (Chrome, Edge, Firefox, Safari recentes)
- Para testes e screenshots: Chromium do Playwright (`npx playwright install chromium`)

## Instalação

```bash
npm install
```

## Execução

```bash
npm run dev          # servidor de desenvolvimento (http://localhost:5173)
npm run build        # verificação de tipos + build de produção
npm run preview      # serve o build de produção
npm run test         # testes unitários (Vitest)
npm run test:e2e     # testes end-to-end (Playwright)
npm run screenshots  # captura os 26 screenshots em public/screenshots/
```

Acesso pela rede local:

```bash
npm run dev -- --host 0.0.0.0
```

## Controles

| Controle | Ação |
|---|---|
| Arrastar com botão esquerdo | Rotacionar câmera |
| Scroll | Zoom |
| Arrastar com botão direito | Deslocar câmera |
| Clique simples | Selecionar objeto |
| Duplo clique | Centralizar objeto |
| Espaço | Pausar ou retomar |
| F | Centralizar seleção |
| R | Restaurar câmera |
| H | Exibir ou ocultar ajuda |
| 1 | Vista orbital |
| 2 | Vista aérea |
| 3 | Vista isométrica |
| 4 | Vista cinematográfica |
| Esc | Cancelar seleção ou sair do modo cinematográfico |

## Modelagem procedural

### Navio

O casco é gerado por **loft de 72 seções transversais** com 15 pontos cada. A meia-boca é definida por uma função de afilamento (popa arredondada, corpo paralelo, proa afilada) e a quilha sobe na proa. As cores são aplicadas por vértice: vermelho na obra viva, branco na linha d'água, azul-marinho na obra morta e cinza-escuro no convés. O convés é uma malha própria que acompanha a largura do casco.

### Guindaste STS

Estrutura treliçada construída com barras individuais (`beamBetween`): 4 pernas, vigas longitudinais e transversais, contraventamentos diagonais, plataforma superior, A-frame, lança treliçada com 20 bays, passarela, guarda-corpos, escadas, cabine, casa de máquinas, contrapeso, motores, trilhos e rodas. O trolley, o spreader e os 4 cabos são grupos independentes animados.

### Contêineres

Geometria base com textura procedural de nervuras verticais, moldura e desgaste. Contêineres individuais recebem portas com barras de travamento e reforços de canto. O pátio usa `InstancedMesh` por tipo (20ft, 40ft, high-cube, reefer) com cor por instância.

### Texturas

Todas as texturas são geradas em `CanvasTexture` local: concreto (manchas, juntas, marcas de pneu), asfalto (agregado), chapa corrugada, lateral de contêiner, portas, ferrugem, faixas zebradas, janelas (apagadas e iluminadas), placas com texto, setas, faixas de pedestres, nuvens e fumaça.

## Sistema de animação

```mermaid
stateDiagram-v2
    [*] --> IDLE
    IDLE --> POSITION_TROLLEY
    POSITION_TROLLEY --> LOWER_SPREADER
    LOWER_SPREADER --> LOCK
    LOCK --> HOIST
    HOIST --> TRAVEL
    TRAVEL --> LOWER_LOAD
    LOWER_LOAD --> UNLOCK
    UNLOCK --> RETRACT
    RETRACT --> RETURN
    RETURN --> IDLE
```

- Interpolação com easing (ease-in-out) em todas as etapas.
- Cabos recalculados a cada frame entre o trolley e o spreader.
- Contêiner acoplado/desacoplado nos estados `LOCK`/`UNLOCK`.
- Oscilação do navio, rotação do radar, piscamento de luzes de navegação.
- Veículos em rotas Catmull-Rom com orientação por tangente e rotação de rodas.
- Cancela da portaria animada; garfos da empilhadeira e braço do reach stacker em ciclo demonstrativo.
- Toda animação usa delta time — independente da taxa de quadros.

## Sistema de iluminação

- `DirectionalLight` (sol) com sombras PCF suaves e mapa configurável por perfil.
- `HemisphereLight`, `AmbientLight` e luz de preenchimento.
- Curva de iluminação por hora: dia, crepúsculo e noite, com cor do sol, céu, intensidade, ambiente e exposição.
- Materiais emissivos para luminárias, janelas, faróis, lanternas e luzes de navegação.
- Luzes pontuais reais apenas em 5 das 9 torres (limitação de luzes dinâmicas).
- `FogExp2` configurável; bloom opcional via `UnrealBloomPass` + `OutputPass`.
- Tone mapping ACES Filmic e color management sRGB.

## Interações

Ao clicar em um objeto, o inspetor exibe nome, tipo, fatos técnicos (atualizados ao vivo) e ações:

- **Navio**: centralizar, acompanhar.
- **Guindaste**: centralizar, pausar ciclo, retomar ciclo, reiniciar operação.
- **Contêiner**: centralizar (seleção por instância).
- **Caminhão**: centralizar, acompanhar, pausar, retomar.
- **Reach stacker / empilhadeira / rebocador**: centralizar, acompanhar.
- **Torres**: centralizar, ligar/desligar iluminação.

## Modos de câmera

| Modo | Descrição |
|---|---|
| Orbital | Perspectiva com OrbitControls (rotação, zoom, pan, limites) |
| Aérea | Perspectiva elevada para visão geral |
| Isométrica | Ortográfica, semelhante a maquete industrial |
| Cinematográfica | Curva Catmull-Rom com 7 tomadas e interpolação suave |
| Acompanhamento | Segue um objeto selecionado com suavização |

## Galeria de screenshots

Todas as imagens foram capturadas pela própria aplicação com `npm run screenshots` (estado determinístico, seed 2026).

| Arquivo | Conteúdo |
|---|---|
| `01-visao-geral.png` | Composição panorâmica do porto |
| `02-navio.png` | Detalhes do navio |
| `03-guindaste.png` | Guindaste movimentando contêiner |
| `04-patio.png` | Organização dos contêineres |
| `05-veiculos.png` | Caminhões e equipamentos |
| `06-modo-noturno.png` | Iluminação noturna |
| `07-interacao.png` | Objeto selecionado e painel |
| `08-vista-aerea.png` | Distribuição espacial |
| `09-por-do-sol.png` | Iluminação de pôr do sol |
| `10-modo-didatico.png` | Rótulos e elementos explicativos |
| `11-cais-detalhes.png` | Cais: defensas, cabeços, sinalização e tubulações |
| `12-mar-boias.png` | Mar procedural e boias com luz intermitente |
| `13-rebocador.png` | Rebocador auxiliar em manobra |
| `14-chuva.png` | Modo chuva com partículas e piso molhado |
| `15-neblina.png` | Neblina atmosférica ao amanhecer |
| `16-vista-isometrica.png` | Câmera ortográfica isométrica |
| `17-modo-depuracao.png` | Wireframe, eixos, bounding boxes e trajetórias |
| `18-armazem.png` | Armazém industrial com docas e telhado corrugado |
| `19-administrativo.png` | Prédio administrativo de 3 pavimentos |
| `20-portaria.png` | Portaria com guarita, cancela e semáforo |
| `21-alto-bloom.png` | Perfil alto com bloom no período noturno |
| `22-cinematografica.png` | Câmera cinematográfica em movimento |
| `23-acompanhamento.png` | Câmera de acompanhamento do rebocador |
| `24-camadas.png` | Painel de camadas com contêineres/veículos ocultos |
| `25-noturno-aereo.png` | Vista aérea noturna |
| `26-equipamentos.png` | Reach stacker e empilhadeira no pátio |

### Destaques

![Navio](public/screenshots/02-navio.png)
![Guindaste](public/screenshots/03-guindaste.png)
![Pátio](public/screenshots/04-patio.png)
![Veículos](public/screenshots/05-veiculos.png)
![Interação](public/screenshots/07-interacao.png)
![Vista aérea](public/screenshots/08-vista-aerea.png)
![Modo didático](public/screenshots/10-modo-didatico.png)

### Cais, mar e equipamentos

![Cais](public/screenshots/11-cais-detalhes.png)
![Mar e boias](public/screenshots/12-mar-boias.png)
![Rebocador](public/screenshots/13-rebocador.png)
![Equipamentos](public/screenshots/26-equipamentos.png)

### Edificações

![Armazém](public/screenshots/18-armazem.png)
![Administrativo](public/screenshots/19-administrativo.png)
![Portaria](public/screenshots/20-portaria.png)

### Clima, câmeras e modos

![Chuva](public/screenshots/14-chuva.png)
![Neblina](public/screenshots/15-neblina.png)
![Isométrica](public/screenshots/16-vista-isometrica.png)
![Depuração](public/screenshots/17-modo-depuracao.png)
![Bloom](public/screenshots/21-alto-bloom.png)
![Cinematográfica](public/screenshots/22-cinematografica.png)
![Acompanhamento](public/screenshots/23-acompanhamento.png)
![Camadas](public/screenshots/24-camadas.png)
![Noturno aéreo](public/screenshots/25-noturno-aereo.png)

## Diagramas

### Hierarquia do guindaste

```mermaid
flowchart TD
    G["Guindaste"] --> B["Base estrutural"]
    G --> L["Lança"]
    G --> T["Trolley"]
    G --> C["Cabos"]
    G --> S["Spreader"]
    G --> I["Iluminação"]
    T --> C
    C --> S
    S --> CT["Contêiner movimentado"]
```

### Pipeline procedural

```mermaid
flowchart LR
    P["Parâmetros + seed"] --> G["Geração geométrica"]
    G --> M["Materiais e texturas"]
    M --> O["Objetos 3D"]
    O --> S["Cena"]
    S --> R["Renderização"]
    R --> I["Imagem no navegador"]
```

### Ciclo de renderização

```mermaid
flowchart LR
    A["requestAnimationFrame"] --> B["Delta limitado"]
    B --> C["SimulationManager.tick"]
    C --> D["Atualização das entidades"]
    D --> E["CameraManager.update"]
    E --> F["RenderManager.render"]
    F --> G["UI a cada 200 ms"]
```

### Fluxo de eventos

```mermaid
flowchart LR
    S["Simulação"] --> E["EventBus"]
    E --> U["Painéis e indicadores"]
    E --> H["Histórico de operações"]
```

## Testes

```bash
npm run test        # 32 testes unitários (Vitest)
npm run test:e2e    # 13 testes end-to-end (Playwright)
```

**Unitários** (`tests/unit/`): reprodutibilidade da seed, intervalos do PRNG, shuffle, derivação; máquina de estados do guindaste (ciclo completo, pausa, reset); ocupação do pátio (sem sobreposição, altura máxima, occupy/release); rotas Catmull-Rom e amostragem; controlador de veículos; SimulationManager (estados, escala temporal, delta limitado); curva de iluminação dia/noite.

**End-to-end** (`tests/e2e/`): carregamento sem erros críticos, canvas visível, pausa/retomada, velocidade, ciclo do guindaste, seleção e inspetor, modos de câmera, horário e clima, perfis gráficos, camadas, modo didático e depuração, regeneração de cenário, atalhos de teclado, modal de ajuda.

## Desempenho

Medições reais obtidas no ambiente de teste (Chromium headless com **SwiftShader**, renderização por software, 1440 × 900, perfil `medium`):

| Indicador | Valor medido |
|---|---|
| FPS | ~12–15 (software rendering) |
| Tempo de frame | ~70–85 ms |
| Draw calls | 594 |
| Triângulos | ~181 000 |
| Geometrias | 155 |
| Texturas | 28 |
| Pixel ratio | 1,00 |

**Importante:** os valores acima refletem renderização por software em ambiente headless, não uma GPU real. Em GPU dedicada ou integrada com aceleração de hardware, espera-se desempenho substancialmente maior — mas **não foram feitas medições em hardware gráfico real neste ambiente**. As metas do projeto (30 FPS em GPU integrada, 60 FPS em GPU dedicada) permanecem como metas a validar.

Otimizações aplicadas:
- `InstancedMesh` para contêineres do pátio e do navio.
- Fusão de malhas estáticas por material (`mergeStaticGroup`), reduzindo de ~6 000 para ~594 draw calls.
- Compartilhamento de geometrias e materiais por chave.
- Limitação de luzes dinâmicas (5 point lights) e de sombras.
- `devicePixelRatio` limitado por perfil.
- Partículas de chuva e fumaça com contagem reduzida por perfil.

## Configurações

Configuração centralizada em `src/config/sceneConfig.ts`:

```typescript
export const sceneConfig = {
  seed: 2026,
  quality: "medium",
  simulation: { autoStart: true, speed: 1, craneEnabled: true, vehiclesEnabled: true, tugboatEnabled: true },
  environment: { hour: 16.5, weather: "clear", windSpeed: 0.3, waterAnimation: true, fogEnabled: true, fogDensity: 0.0011, autoCycle: false, cycleSpeed: 1 },
  ship: { length: 160, beam: 25, containerLevels: 3 },
  yard: { containerCount: 420, maxStackHeight: 4 },
  vehicles: { trucks: 4, reachStackers: 1, forklifts: 1 },
  rendering: { shadows: true, bloom: false, maxPixelRatio: 1.5 },
};
```

Perfis gráficos: **Baixo** (sem sombras/bloom, água simplificada), **Médio** (sombras 2048, água animada), **Alto** (bloom, água detalhada), **Ultra** (sombras 4096, pixel ratio 2).

## Limitações

- Simulação **cinemática**: não há motor de física; veículos seguem trajetórias predefinidas.
- Reflexos na água são **estilizados** (Fresnel + ruído), não ray-traced.
- O guindaste opera em um único ciclo fixo (navio → cais); não há troca dinâmica de origem/destino.
- Contêineres do pátio são instanciados e não são movidos individualmente pelo guindaste.
- Desempenho não foi medido em GPU real (ver seção Desempenho).
- O modo cinematográfico usa uma sequência fixa de 7 tomadas.
- Sem persistência de estado entre sessões.

## Próximas evoluções

Integração com ThingsBoard, telemetria MQTT, OPC UA via gateway, sensores industriais, digital twin, simulação de filas logísticas, APIs externas, alarmes operacionais, histórico de movimentações, múltiplos berços/guindastes/navios, simulação de marés, física, WebGPU, WebXR, exportação glTF, importação de plantas, gamepad e integração com sistemas de gestão portuária. A arquitetura modular permite evolução sem reescrita integral.

## Licença

Apache License 2.0 — Copyright 2026 William. Consulte [`LICENSE`](LICENSE).

## Créditos e referências técnicas

- [Three.js Documentation](https://threejs.org/docs/) — WebGLRenderer, OrbitControls, EffectComposer, InstancedMesh, BufferGeometryUtils.
- [WebGL 2 Specification](https://registry.khronos.org/webgl/specs/latest/2.0/) — contexto gráfico.
- [Vite](https://vite.dev/) — build e servidor de desenvolvimento.
- [Vitest](https://vitest.dev/) e [Playwright](https://playwright.dev/) — testes.
- [Mermaid](https://mermaid.js.org/) — diagramas.
- Imagens de referência de composição em `images/` (não utilizadas como assets da aplicação).
