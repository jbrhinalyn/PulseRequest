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
  type BufferGeometry,
  type Material,
} from 'three';
import {
  initialPuzzle,
  ISLANDS,
  type IslandId,
  type PuzzleState,
} from '../puzzle/puzzle-state';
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
    Mesh<BufferGeometry, MeshStandardMaterial>
  >();
  private readonly inactiveCrystal: MeshStandardMaterial;
  private readonly activeCrystal: MeshStandardMaterial;
  private readonly player: Mesh;
  private disposed = false;

  constructor() {
    this.scene.background = new Color(0x081b2c);
    this.scene.fog = new Fog(0x081b2c, 15, 34);
    this.camera.position.set(8, 6, 10);
    this.camera.lookAt(0, 0.8, 0);
    const key = new DirectionalLight(0xffe4ae, 2);
    key.position.set(4, 8, 5);
    this.scene.add(this.light, key, this.floating);

    const stone = this.material(0x365968);
    const grass = this.material(0x28766e);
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
    ground.position.y = -0.55;
    this.scene.add(ground);

    const platform = this.geometry(new CylinderGeometry(1.35, 1.15, 0.5, 6));
    const gem = this.geometry(new IcosahedronGeometry(0.48, 0));
    for (const { id, x, z } of ISLANDS) {
      const island = new Mesh(platform, grass);
      island.position.set(x, 0, z);
      this.scene.add(island);
      const marker = new Mesh(gem, this.inactiveCrystal);
      marker.name = 'crystal-' + id;
      this.crystals.set(id, marker);
      marker.position.set(x, 0.95, z);
      this.floating.add(marker);
    }
    this.applyPuzzle(initialPuzzle());
  }

  applyPuzzle(state: PuzzleState): void {
    const island = ISLANDS.find((item) => item.id === state.position);
    if (island) {
      this.player.position.set(island.x, 0.48, island.z + 0.6);
    }
    for (const [id, crystal] of this.crystals) {
      crystal.material = state.activated.includes(id)
        ? this.activeCrystal
        : this.inactiveCrystal;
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
