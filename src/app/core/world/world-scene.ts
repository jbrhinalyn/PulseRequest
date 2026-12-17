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
  type BufferGeometry,
  type Material,
} from 'three';
import type { WorldMotion } from './world-motion';

/** The preview owns all of its geometry and materials; no assets are loaded. */
export class WorldScene {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(45, 1, 0.1, 100);
  private readonly floating = new Group();
  private readonly light = new HemisphereLight(0xc2fcff, 0x233044, 1);
  private readonly geometries = new Set<BufferGeometry>();
  private readonly materials = new Set<Material>();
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
    const crystal = this.material(0x8edfd7);
    const ground = new Mesh(this.geometry(new BoxGeometry(14, 0.3, 14)), stone);
    ground.position.y = -0.55;
    this.scene.add(ground);

    const platform = this.geometry(new CylinderGeometry(1.35, 1.15, 0.5, 6));
    const gem = this.geometry(new IcosahedronGeometry(0.48, 0));
    for (const [x, z] of [
      [-2.6, 0.8],
      [0, 0],
      [2.6, -0.8],
    ]) {
      const island = new Mesh(platform, grass);
      island.position.set(x, 0, z);
      this.scene.add(island);
      const marker = new Mesh(gem, crystal);
      marker.position.set(x, 0.95, z);
      this.floating.add(marker);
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
