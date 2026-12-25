import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
  type Material,
} from 'three';
import {
  allCrystalsActive,
  initialPuzzle,
  type IslandId,
  type PuzzleState,
} from '../puzzle/puzzle-state';
import { LEVELS, type LevelDefinition } from '../puzzle/levels';
import type { WorldMotion } from './world-motion';

interface MaterialOptions {
  readonly roughness?: number;
  readonly metalness?: number;
  readonly emissive?: number;
  readonly emissiveIntensity?: number;
  readonly flatShading?: boolean;
  readonly transparent?: boolean;
  readonly opacity?: number;
  readonly depthWrite?: boolean;
}

interface WorldPalette {
  readonly sky: number;
  readonly fogNear: number;
  readonly fogFar: number;
  readonly hemiSky: number;
  readonly hemiGround: number;
  readonly hemiIntensity: number;
  readonly keyColor: number;
  readonly keyPosition: readonly [number, number, number];
  readonly keyIntensity: number;
  readonly fillColor: number;
  readonly fillPosition: readonly [number, number, number];
  readonly fillIntensity: number;
  readonly stone: number;
  readonly stoneMaterial: MaterialOptions;
  readonly grass: number;
  readonly grassMaterial: MaterialOptions;
  readonly bridge: number;
}

/** Per-world lighting and surface palettes; pure procedural values, no assets. */
const PALETTES: Record<LevelDefinition['setting'], WorldPalette> = {
  bridge: {
    sky: 0x081b2c,
    fogNear: 15,
    fogFar: 34,
    hemiSky: 0xa9e2ea,
    hemiGround: 0x1d2f3f,
    hemiIntensity: 1,
    keyColor: 0xffe4ae,
    keyPosition: [4, 8, 5],
    keyIntensity: 2,
    fillColor: 0x5fa8c0,
    fillPosition: [-6, 3, -4],
    fillIntensity: 0.45,
    stone: 0x365968,
    stoneMaterial: { roughness: 0.85 },
    grass: 0x28766e,
    grassMaterial: { roughness: 0.8 },
    bridge: 0x579c91,
  },
  forest: {
    sky: 0x102c24,
    fogNear: 13,
    fogFar: 32,
    hemiSky: 0x9fd4a8,
    hemiGround: 0x1c3524,
    hemiIntensity: 1.05,
    keyColor: 0xfff0c8,
    keyPosition: [5, 9, 4],
    keyIntensity: 1.7,
    fillColor: 0x4a7a5a,
    fillPosition: [-5, 4, -3],
    fillIntensity: 0.5,
    stone: 0x294b32,
    stoneMaterial: { roughness: 0.95 },
    grass: 0x547747,
    grassMaterial: { roughness: 0.9 },
    bridge: 0x8b8059,
  },
  temple: {
    sky: 0x252134,
    fogNear: 14,
    fogFar: 32,
    hemiSky: 0xffdfae,
    hemiGround: 0x372c26,
    hemiIntensity: 0.95,
    keyColor: 0xffc879,
    keyPosition: [6, 7, 3],
    keyIntensity: 2.2,
    fillColor: 0x5a6a8a,
    fillPosition: [-5, 5, -2],
    fillIntensity: 0.35,
    stone: 0x554c48,
    stoneMaterial: { roughness: 0.92 },
    grass: 0xa28b70,
    grassMaterial: { roughness: 0.85 },
    bridge: 0xb49b79,
  },
  gateway: {
    sky: 0x10112f,
    fogNear: 16,
    fogFar: 36,
    hemiSky: 0x8a9ae0,
    hemiGround: 0x141434,
    hemiIntensity: 1.1,
    keyColor: 0xa8b8ff,
    keyPosition: [3, 9, 6],
    keyIntensity: 1.6,
    fillColor: 0x40408a,
    fillPosition: [-4, 4, -5],
    fillIntensity: 0.55,
    stone: 0x171b42,
    stoneMaterial: { roughness: 0.55, metalness: 0.3 },
    grass: 0x6667a8,
    grassMaterial: { roughness: 0.6, metalness: 0.15 },
    bridge: 0x7686ce,
  },
};

/** The preview owns all of its geometry and materials; no assets are loaded. */
export class WorldScene {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(45, 1, 0.1, 100);
  private readonly floating = new Group();
  private readonly light: HemisphereLight;
  private readonly hemiBase: number;
  private readonly geometries = new Set<BufferGeometry>();
  private readonly materials = new Set<Material>();
  private readonly crystals = new Map<
    IslandId,
    Mesh<BufferGeometry, MeshStandardMaterial>[]
  >();
  private readonly inactiveCrystal: MeshStandardMaterial;
  private readonly activeCrystal: MeshStandardMaterial;
  private readonly player: Mesh;
  private readonly bridgeMaterial: MeshStandardMaterial;
  private readonly exitBridge = new Group();
  private readonly portalMaterial: MeshStandardMaterial;
  private readonly canopy = new Group();
  private readonly gate = new Group();
  private readonly motes = new Group();
  private readonly swirl = new Group();
  private disposed = false;

  constructor(readonly level: LevelDefinition = LEVELS[0]) {
    const palette = PALETTES[level.setting];
    const forest = level.setting === 'forest';
    const temple = level.setting === 'temple';
    const gateway = level.setting === 'gateway';
    this.scene.background = new Color(palette.sky);
    this.scene.fog = new Fog(palette.sky, palette.fogNear, palette.fogFar);
    this.camera.position.set(8, 7, 13);
    this.camera.lookAt(1.3, 0.8, -0.4);
    this.hemiBase = palette.hemiIntensity;
    this.light = new HemisphereLight(
      palette.hemiSky,
      palette.hemiGround,
      palette.hemiIntensity,
    );
    const key = new DirectionalLight(palette.keyColor, palette.keyIntensity);
    key.position.set(...palette.keyPosition);
    const fill = new DirectionalLight(palette.fillColor, palette.fillIntensity);
    fill.position.set(...palette.fillPosition);
    this.scene.add(this.light, key, fill, this.floating);

    const stone = this.material(palette.stone, palette.stoneMaterial);
    const grass = this.material(palette.grass, palette.grassMaterial);
    this.inactiveCrystal = this.material(0x8edfd7, {
      roughness: 0.35,
      metalness: 0.1,
      emissive: 0x0f3f3a,
      emissiveIntensity: 0.6,
      flatShading: true,
    });
    this.activeCrystal = this.material(0xffd78a, {
      roughness: 0.3,
      emissive: 0x8a5a10,
      flatShading: true,
    });
    this.player = new Mesh(
      this.geometry(new SphereGeometry(0.22, 12, 8)),
      this.material(0xf1f5f9, { roughness: 0.5 }),
    );
    this.player.name = 'puzzle-player';
    this.scene.add(this.player);
    const ground = new Mesh(
      level.setting === 'bridge'
        ? this.geometry(new CylinderGeometry(5.5, 4.4, 0.3, 10))
        : this.geometry(new BoxGeometry(14, 0.3, 14)),
      stone,
    );
    ground.position.y = forest || temple ? -0.4 : -2.2;
    this.scene.add(ground);

    const platform = this.geometry(new CylinderGeometry(1.05, 0.85, 0.5, 6));
    const gem =
      temple || gateway
        ? null
        : this.geometry(new IcosahedronGeometry(0.48, 0));
    for (const { id, x, z, stars } of level.locations) {
      if (id === 'exit') {
        continue;
      }
      const island = new Mesh(platform, grass);
      island.position.set(x, 0, z);
      this.scene.add(island);
      if (gateway && stars) {
        this.buildConstellation(id, x, z, stars);
        continue;
      }
      const shape = gem ?? this.runeGeometry(id);
      const marker = new Mesh(shape, this.inactiveCrystal);
      marker.name = (temple ? 'rune-' : 'crystal-') + id;
      if (temple) {
        marker.rotation.x = Math.PI / 2;
      }
      this.crystals.set(id, [marker]);
      marker.position.set(x, 0.95, z);
      this.floating.add(marker);
    }
    const exit = new Mesh(platform, grass);
    exit.name = 'exit-platform';
    const end = level.locations[level.locations.length - 1];
    exit.position.set(end.x, 0, end.z);
    this.scene.add(exit);

    this.bridgeMaterial = this.material(palette.bridge, { roughness: 0.7 });
    this.bridgeMaterial.emissive.setHex(0x20554a);
    const plank = this.geometry(new BoxGeometry(0.28, 0.24, 1));
    for (let index = 0; index < level.locations.length - 1; index++) {
      const from = level.locations[index];
      const to = level.locations[index + 1];
      const group = to.id === 'exit' ? this.exitBridge : new Group();
      group.name = to.id === 'exit' ? 'exit-bridge' : 'bridge-' + index;
      for (const fraction of [0.35, 0.5, 0.65]) {
        const segment = new Mesh(plank, this.bridgeMaterial);
        segment.position.set(
          from.x + (to.x - from.x) * fraction,
          0.12,
          from.z + (to.z - from.z) * fraction,
        );
        segment.rotation.y = -Math.atan2(to.z - from.z, to.x - from.x);
        group.add(segment);
      }
      this.scene.add(group);
    }

    this.portalMaterial = this.material(0x52636e, {
      roughness: 0.45,
      metalness: 0.2,
    });
    const portal = new Mesh(
      this.geometry(new TorusGeometry(0.85, 0.13, 12, 32)),
      this.portalMaterial,
    );
    portal.name = 'exit-portal';
    portal.position.set(end.x, 1.23, end.z - 0.25);
    this.scene.add(portal);
    if (forest) {
      this.buildForest();
    } else if (temple) {
      this.buildTemple();
    } else if (gateway) {
      this.buildGateway();
    } else {
      this.buildBridgeWorld();
    }
    this.applyPuzzle(initialPuzzle(LEVELS.indexOf(level)));
  }

  /** Rhythm Bridge: floating-island undersides and drifting rock shards. */
  private buildBridgeWorld(): void {
    const underside = this.geometry(new CylinderGeometry(0.9, 0.08, 1.7, 6));
    const rock = this.material(0x2c4c5a, {
      roughness: 0.9,
      flatShading: true,
    });
    const undersides = new Group();
    undersides.name = 'bridge-undersides';
    for (const { x, z } of this.level.locations) {
      const base = new Mesh(underside, rock);
      base.position.set(x, -1.05, z);
      undersides.add(base);
    }
    this.scene.add(undersides);

    const shard = this.geometry(new IcosahedronGeometry(0.16, 0));
    const shardMaterial = this.material(0x6f9aa8, {
      roughness: 0.6,
      emissive: 0x16323c,
      emissiveIntensity: 0.7,
      flatShading: true,
    });
    const shards = new Group();
    shards.name = 'bridge-shards';
    const placements: readonly (readonly [number, number, number])[] = [
      [-4.6, 1.4, -2.4],
      [-1.8, 2.2, -3.6],
      [1.2, 1.1, -3.1],
      [3.9, 2.4, -2.2],
      [0.4, 2.9, 1.8],
      [-3.4, 2.0, 1.6],
    ];
    for (const [x, y, z] of placements) {
      const chip = new Mesh(shard, shardMaterial);
      chip.position.set(x, y, z);
      chip.rotation.set(x, y, z);
      shards.add(chip);
    }
    this.floating.add(shards);
  }

  /** Living Forest: canopy kept, plus glowing motes and low undergrowth. */
  private buildForest(): void {
    const bark = this.material(0x594933, { roughness: 0.95 });
    const leaves = this.material(0x407b48, {
      roughness: 0.85,
      flatShading: true,
    });
    const trunk = this.geometry(new CylinderGeometry(0.12, 0.22, 1.6, 6));
    const crown = this.geometry(new IcosahedronGeometry(0.65, 1));
    this.canopy.name = 'forest-canopy';
    for (let i = 0; i < 12; i++) {
      const x = -4 + (i % 6) * 1.9;
      const front = i >= 6;
      const z = front ? 2.8 : -3.2;
      const stem = new Mesh(trunk, bark);
      if (front) {
        stem.scale.setScalar(0.55);
      }
      stem.position.set(x, front ? 0.36 : 0.65, z);
      this.scene.add(stem);
      const top = new Mesh(crown, leaves);
      if (front) {
        top.scale.setScalar(0.5);
      }
      top.position.set(x, front ? 1.0 : 1.7, z);
      this.canopy.add(top);
    }
    this.scene.add(this.canopy);

    const shrub = this.material(0x2f5c34, {
      roughness: 0.9,
      flatShading: true,
    });
    const bush = this.geometry(new IcosahedronGeometry(0.3, 0));
    const undergrowth = new Group();
    undergrowth.name = 'forest-undergrowth';
    for (const [x, z] of [
      [-4.0, 1.9],
      [-1.6, -2.1],
      [0.9, 2.2],
      [2.4, -1.9],
      [4.1, 1.5],
      [-4.5, -0.7],
    ]) {
      const tuft = new Mesh(bush, shrub);
      tuft.position.set(x, 0.08, z);
      tuft.scale.y = 0.5;
      undergrowth.add(tuft);
    }
    this.scene.add(undergrowth);

    const moteMaterial = this.material(0xcff5c0, {
      roughness: 0.4,
      emissive: 0x9fe08a,
      emissiveIntensity: 0.9,
    });
    const moteGeometry = this.geometry(new SphereGeometry(0.05, 6, 5));
    this.motes.name = 'forest-motes';
    for (let i = 0; i < 9; i++) {
      const mote = new Mesh(moteGeometry, moteMaterial);
      mote.position.set(
        -3.6 + (i % 5) * 1.8,
        0.9 + (i % 3) * 0.55,
        -1.6 + Math.floor(i / 5) * 3.2 + (i % 2) * 0.7,
      );
      this.motes.add(mote);
    }
    this.floating.add(this.motes);

    const end = this.level.locations[this.level.locations.length - 1];
    const bar = this.geometry(new BoxGeometry(0.16, 1.5, 0.16));
    for (const offset of [-0.45, 0, 0.45]) {
      const gateBar = new Mesh(bar, bark);
      gateBar.position.set(end.x + offset, 0.95, end.z - 0.25);
      this.gate.add(gateBar);
    }
    this.gate.name = 'forest-gate';
    this.scene.add(this.gate);
  }

  /** Forgotten Temple: pillar capitals, rubble and glowing floor inlays. */
  private buildTemple(): void {
    const stone = this.material(0x9a856e, { roughness: 0.9 });
    const column = this.geometry(new CylinderGeometry(0.25, 0.32, 2.7, 8));
    const capital = this.geometry(new BoxGeometry(0.7, 0.22, 0.7));
    const ruins = new Group();
    ruins.name = 'temple-columns';
    for (const x of [-3.8, -1.2, 1.4, 4, 6.2]) {
      const pillar = new Mesh(column, stone);
      pillar.position.set(x, 1.35, -2.7);
      ruins.add(pillar);
      const top = new Mesh(capital, stone);
      top.position.set(x, 2.8, -2.7);
      ruins.add(top);
    }
    const lintel = new Mesh(
      this.geometry(new BoxGeometry(10.6, 0.36, 0.65)),
      stone,
    );
    lintel.position.set(1.2, 2.85, -2.7);
    ruins.add(lintel);

    const rubble = this.geometry(new IcosahedronGeometry(0.2, 0));
    const rubbleMaterial = this.material(0x7a6a58, {
      roughness: 1,
      flatShading: true,
    });
    for (const [x, z, s] of [
      [-4.6, 1.8, 1],
      [-0.4, 2.3, 0.7],
      [2.8, 2.0, 0.85],
      [5.2, 0.9, 0.6],
    ] as const) {
      const rock = new Mesh(rubble, rubbleMaterial);
      rock.position.set(x, 0.05, z);
      rock.scale.setScalar(s);
      ruins.add(rock);
    }
    this.scene.add(ruins);

    const inlayMaterial = this.material(0x8a6f4d, {
      roughness: 0.6,
      emissive: 0xb47c2e,
      emissiveIntensity: 0.45,
    });
    const inlay = this.geometry(new TorusGeometry(1.32, 0.045, 6, 28));
    const inlays = new Group();
    inlays.name = 'temple-inlays';
    for (const { id, x, z } of this.level.locations) {
      if (id === 'exit') {
        continue;
      }
      const ring = new Mesh(inlay, inlayMaterial);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, 0.28, z);
      inlays.add(ring);
    }
    this.scene.add(inlays);

    const end = this.level.locations[this.level.locations.length - 1];
    const door = new Mesh(
      this.geometry(new BoxGeometry(1.15, 1.75, 0.18)),
      stone,
    );
    door.position.set(end.x, 1.12, end.z - 0.25);
    this.gate.name = 'temple-gate';
    this.gate.add(door);
    this.scene.add(this.gate);
  }

  private runeGeometry(id: IslandId): BufferGeometry {
    const sides = id === 'center' ? 3 : id === 'west' ? 4 : 6;
    return this.geometry(new CylinderGeometry(0.48, 0.48, 0.16, sides));
  }

  private buildConstellation(
    id: IslandId,
    x: number,
    z: number,
    count: number,
  ): void {
    const group = new Group();
    group.name = 'constellation-' + id;
    group.position.set(x, 1.15, z);
    const geometry = this.geometry(new IcosahedronGeometry(0.16, 0));
    const stars: Mesh<BufferGeometry, MeshStandardMaterial>[] = [];
    for (let index = 0; index < count; index++) {
      const angle = (index * 2 * Math.PI) / count;
      const star = new Mesh(geometry, this.inactiveCrystal);
      star.position.set(Math.cos(angle) * 0.55, Math.sin(angle) * 0.55, 0);
      group.add(star);
      stars.push(star);
    }
    this.crystals.set(id, stars);
    this.floating.add(group);
  }

  /** Celestial Gateway: starfield kept, plus nebula backdrop and portal swirl. */
  private buildGateway(): void {
    const stars = new Group();
    stars.name = 'celestial-starfield';
    const starGeometry = this.geometry(new IcosahedronGeometry(0.065, 0));
    const starlight = this.material(0xc2ceff, {
      roughness: 0.4,
      emissive: 0x495fbd,
    });
    for (let i = 0; i < 36; i++) {
      const star = new Mesh(starGeometry, starlight);
      star.position.set(
        -7 + (i % 12) * 1.3,
        1 + (i % 3) * 1.5,
        -6 - Math.floor(i / 12),
      );
      stars.add(star);
    }
    this.scene.add(stars);

    const nebulaMaterial = this.material(0x3a3f8f, {
      emissive: 0x2a2f7a,
      emissiveIntensity: 0.8,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const puff = this.geometry(new SphereGeometry(1, 16, 12));
    const nebula = new Group();
    nebula.name = 'celestial-nebula';
    for (const [x, y, z, sx, sy] of [
      [-3.5, 3.4, -9, 3.4, 2.1],
      [-1.2, 2.8, -9.4, 2.4, 1.6],
      [1.8, 4.2, -10, 4.2, 2.6],
      [4.2, 3.1, -9.2, 2.8, 1.9],
      [5.9, 2.4, -8.5, 2.2, 1.4],
    ] as const) {
      const cloud = new Mesh(puff, nebulaMaterial);
      cloud.position.set(x, y, z);
      cloud.scale.set(sx, sy, 0.9);
      nebula.add(cloud);
    }
    this.scene.add(nebula);

    const end = this.level.locations[this.level.locations.length - 1];
    const frameMaterial = this.material(0xada8ef, {
      roughness: 0.4,
      emissive: 0x332966,
    });
    const frame = new Mesh(
      this.geometry(new TorusGeometry(1.13, 0.075, 8, 32)),
      frameMaterial,
    );
    frame.name = 'celestial-gateway-frame';
    frame.position.set(end.x, 1.23, end.z - 0.25);
    this.scene.add(frame);

    const swirlMaterial = this.material(0x7ee9d8, {
      roughness: 0.35,
      emissive: 0x1d5c54,
      emissiveIntensity: 0.8,
    });
    const swirlRing = new Mesh(
      this.geometry(new TorusGeometry(0.55, 0.04, 8, 32)),
      swirlMaterial,
    );
    swirlRing.rotation.y = Math.PI / 5;
    this.swirl.name = 'celestial-swirl';
    this.swirl.add(swirlRing);
    this.swirl.position.copy(frame.position);
    this.scene.add(this.swirl);

    const orbitMaterial = this.material(0xd8dcff, {
      emissive: 0x5a68d8,
      emissiveIntensity: 0.9,
    });
    const orbitGeometry = this.geometry(new SphereGeometry(0.06, 6, 5));
    const orbit = new Group();
    orbit.name = 'celestial-orbit';
    for (let i = 0; i < 8; i++) {
      const angle = (i * 2 * Math.PI) / 8;
      const mote = new Mesh(orbitGeometry, orbitMaterial);
      mote.position.set(
        Math.cos(angle) * 1.5,
        Math.sin(angle * 1.7) * 0.6,
        Math.sin(angle) * 0.4,
      );
      orbit.add(mote);
    }
    this.swirl.add(orbit);

    const seal = new Mesh(
      this.geometry(new IcosahedronGeometry(0.64, 0)),
      this.material(0x5c538e, {
        roughness: 0.5,
        emissive: 0x241e54,
        emissiveIntensity: 0.6,
        flatShading: true,
      }),
    );
    seal.position.copy(frame.position);
    this.gate.name = 'celestial-gateway-seal';
    this.gate.add(seal);
    this.scene.add(this.gate);
  }

  applyPuzzle(state: PuzzleState): void {
    const island = this.level.locations.find(
      (item) => item.id === state.position,
    );
    if (island) {
      this.player.position.set(island.x, 0.48, island.z + 0.6);
    }
    const open = allCrystalsActive(state);
    this.exitBridge.visible = open;
    this.gate.visible = !open;
    this.portalMaterial.color.setHex(open ? 0xa5f0e3 : 0x52636e);
    this.portalMaterial.emissive.setHex(open ? 0x28766e : 0x000000);
    for (const [id, markers] of this.crystals) {
      const material = state.activated.includes(id)
        ? this.activeCrystal
        : this.inactiveCrystal;
      for (const marker of markers) {
        marker.material = material;
      }
    }
  }

  resize(width: number, height: number): void {
    if (width > 0 && height > 0) {
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
    }
  }

  apply(motion: WorldMotion): void {
    this.floating.position.y = motion.lift;
    this.light.intensity = this.hemiBase * motion.light;
    this.bridgeMaterial.emissiveIntensity = 1 + motion.lift;
    this.canopy.rotation.z = motion.lift * 0.025;
    this.swirl.rotation.z = motion.lift * 0.6;
    this.motes.rotation.y = motion.lift * 0.2;
    if (this.level.setting === 'temple' || this.level.setting === 'gateway') {
      this.activeCrystal.emissiveIntensity = 1 + motion.lift;
    }
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    for (const geometry of this.geometries) {
      geometry.dispose();
    }
    for (const material of this.materials) {
      material.dispose();
    }
    this.geometries.clear();
    this.materials.clear();
    this.crystals.clear();
    this.floating.clear();
    this.canopy.clear();
    this.gate.clear();
    this.motes.clear();
    this.swirl.clear();
    this.exitBridge.clear();
    this.scene.clear();
  }

  private geometry<T extends BufferGeometry>(value: T): T {
    this.geometries.add(value);
    return value;
  }

  private material(
    color: number,
    options: MaterialOptions = {},
  ): MeshStandardMaterial {
    const material = new MeshStandardMaterial({
      color,
      roughness: options.roughness ?? 0.8,
      metalness: options.metalness ?? 0,
      flatShading: options.flatShading ?? false,
      transparent: options.transparent ?? false,
      opacity: options.opacity ?? 1,
      depthWrite: options.depthWrite ?? true,
    });
    if (options.emissive !== undefined) {
      material.emissive.setHex(options.emissive);
      material.emissiveIntensity = options.emissiveIntensity ?? 1;
    }
    this.materials.add(material);
    return material;
  }
}
