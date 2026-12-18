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

/** The preview owns all of its geometry and materials; no assets are loaded. */
export class WorldScene {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(45, 1, 0.1, 100);
  private readonly floating = new Group();
  private readonly light = new HemisphereLight(0xc2fcff, 0x233044, 1);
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
  private disposed = false;

  constructor(readonly level: LevelDefinition = LEVELS[0]) {
    const forest = level.setting === 'forest';
    const temple = level.setting === 'temple';
    const gateway = level.setting === 'gateway';
    const sky = gateway
      ? 0x10112f
      : temple
        ? 0x252134
        : forest
          ? 0x102c24
          : 0x081b2c;
    this.scene.background = new Color(sky);
    this.scene.fog = new Fog(sky, 15, 34);
    this.camera.position.set(8, 7, 13);
    this.camera.lookAt(1.3, 0.8, -0.4);
    const key = new DirectionalLight(0xffe4ae, 2);
    key.position.set(4, 8, 5);
    this.scene.add(this.light, key, this.floating);

    const stone = this.material(
      gateway ? 0x171b42 : temple ? 0x554c48 : forest ? 0x294b32 : 0x365968,
    );
    const grass = this.material(
      gateway ? 0x6667a8 : temple ? 0xa28b70 : forest ? 0x547747 : 0x28766e,
    );
    this.inactiveCrystal = this.material(0x8edfd7);
    this.activeCrystal = this.material(0xffd78a);
    this.activeCrystal.emissive.setHex(0x553000);
    this.player = new Mesh(
      this.geometry(new SphereGeometry(0.22, 12, 8)),
      this.material(0xf1f5f9),
    );
    this.player.name = 'puzzle-player';
    this.scene.add(this.player);
    const ground = new Mesh(this.geometry(new BoxGeometry(14, 0.3, 14)), stone);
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

    this.bridgeMaterial = this.material(
      gateway ? 0x7686ce : temple ? 0xb49b79 : forest ? 0x8b8059 : 0x579c91,
    );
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

    this.portalMaterial = this.material(0x52636e);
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
    }
    this.applyPuzzle(initialPuzzle(LEVELS.indexOf(level)));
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

  private buildGateway(): void {
    const stars = new Group();
    stars.name = 'celestial-starfield';
    const starGeometry = this.geometry(new IcosahedronGeometry(0.065, 0));
    const starlight = this.material(0xc2ceff);
    starlight.emissive.setHex(0x495fbd);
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

    const end = this.level.locations[this.level.locations.length - 1];
    const frameMaterial = this.material(0xada8ef);
    frameMaterial.emissive.setHex(0x332966);
    const frame = new Mesh(
      this.geometry(new TorusGeometry(1.13, 0.075, 8, 32)),
      frameMaterial,
    );
    frame.name = 'celestial-gateway-frame';
    frame.position.set(end.x, 1.23, end.z - 0.25);
    this.scene.add(frame);

    const seal = new Mesh(
      this.geometry(new IcosahedronGeometry(0.64, 0)),
      this.material(0x5c538e),
    );
    seal.position.copy(frame.position);
    this.gate.name = 'celestial-gateway-seal';
    this.gate.add(seal);
    this.scene.add(this.gate);
  }

  private runeGeometry(id: IslandId): BufferGeometry {
    const sides = id === 'center' ? 3 : id === 'west' ? 4 : 6;
    return this.geometry(new CylinderGeometry(0.48, 0.48, 0.16, sides));
  }

  private buildTemple(): void {
    const stone = this.material(0x9a856e);
    const column = this.geometry(new CylinderGeometry(0.25, 0.32, 2.7, 8));
    const ruins = new Group();
    ruins.name = 'temple-columns';
    for (const x of [-3.8, -1.2, 1.4, 4, 6.2]) {
      const pillar = new Mesh(column, stone);
      pillar.position.set(x, 1.35, -2.7);
      ruins.add(pillar);
    }
    const lintel = new Mesh(
      this.geometry(new BoxGeometry(10.6, 0.36, 0.65)),
      stone,
    );
    lintel.position.set(1.2, 2.85, -2.7);
    ruins.add(lintel);
    this.scene.add(ruins);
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

  private buildForest(): void {
    const bark = this.material(0x594933);
    const leaves = this.material(0x407b48);
    const trunk = this.geometry(new CylinderGeometry(0.12, 0.22, 1.6, 6));
    const crown = this.geometry(new IcosahedronGeometry(0.65, 1));
    this.canopy.name = 'forest-canopy';
    for (let i = 0; i < 12; i++) {
      const x = -4 + (i % 6) * 1.9;
      const z = i < 6 ? -3.2 : 2.8;
      const stem = new Mesh(trunk, bark);
      stem.position.set(x, 0.65, z);
      this.scene.add(stem);
      const top = new Mesh(crown, leaves);
      top.position.set(x, 1.7, z);
      this.canopy.add(top);
    }
    this.scene.add(this.canopy);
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
    this.light.intensity = motion.light;
    this.bridgeMaterial.emissiveIntensity = 1 + motion.lift;
    this.canopy.rotation.z = motion.lift * 0.025;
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
    this.exitBridge.clear();
    this.scene.clear();
  }

  private geometry<T extends BufferGeometry>(value: T): T {
    this.geometries.add(value);
    return value;
  }

  private material(color: number): MeshStandardMaterial {
    const material = new MeshStandardMaterial({
      color,
      roughness: 0.8,
    });
    this.materials.add(material);
    return material;
  }
}
