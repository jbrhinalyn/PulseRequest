import { describe, expect, it, vi } from 'vitest';
import {
  Mesh,
  type BufferGeometry,
  type Material,
  type MeshStandardMaterial,
} from 'three';
import {
  initialPuzzle,
  transition,
} from '../../src/app/core/puzzle/puzzle-state';
import { LEVELS } from '../../src/app/core/puzzle/levels';
import { WorldScene } from '../../src/app/core/world/world-scene';

describe('world scene', () => {
  it('has a virtual camera and updates its projection on resize', () => {
    const world = new WorldScene();
    expect(world.scene.children.length).toBeGreaterThan(0);
    expect(world.camera.isPerspectiveCamera).toBe(true);
    world.resize(800, 400);
    expect(world.camera.aspect).toBe(2);
    world.resize(0, 0);
    expect(world.camera.aspect).toBe(2);
    world.dispose();
  });

  it('reflects player movement, crystal activation and reset', () => {
    const world = new WorldScene();
    const player = world.scene.getObjectByName('puzzle-player')!;
    const west = world.scene.getObjectByName('crystal-west') as Mesh;
    const inactive = west.material;
    expect(player.position.x).toBe(-2.6);
    let state = transition(initialPuzzle(), 'start');
    state = transition(state, 'interact');
    state = transition(state, 'right');
    world.applyPuzzle(state);
    expect(player.position.x).toBe(0);
    expect(west.material).not.toBe(inactive);
    world.applyPuzzle(initialPuzzle());
    expect(player.position.x).toBe(-2.6);
    expect(west.material).toBe(inactive);
    world.dispose();
  });

  it('opens the final bridge and animates its material independently', () => {
    const world = new WorldScene();
    const bridge = world.scene.getObjectByName('exit-bridge')!;
    const portal = world.scene.getObjectByName('exit-portal') as Mesh;
    const segment = bridge.children[0] as Mesh;
    const material = segment.material as MeshStandardMaterial;
    expect(bridge.visible).toBe(false);
    const portalMaterial = portal.material as MeshStandardMaterial;
    const lockedColor = portalMaterial.color.getHex();
    let state = transition(initialPuzzle(), 'start');
    state = transition(state, 'interact');
    state = transition(state, 'right');
    state = transition(state, 'interact');
    state = transition(state, 'right');
    state = transition(state, 'interact');
    world.applyPuzzle(state);
    expect(bridge.visible).toBe(true);
    expect(portalMaterial.color.getHex()).not.toBe(lockedColor);
    world.apply({ lift: 0.2, light: 1 });
    expect(material.emissiveIntensity).toBe(1.2);
    world.apply({ lift: 0, light: 1 });
    expect(material.emissiveIntensity).toBe(1);
    world.applyPuzzle(initialPuzzle());
    expect(bridge.visible).toBe(false);
    world.dispose();
  });

  it('builds forest scenery, animates foliage and opens the gate', () => {
    const world = new WorldScene(LEVELS[1]);
    const canopy = world.scene.getObjectByName('forest-canopy')!;
    const gate = world.scene.getObjectByName('forest-gate')!;
    expect(canopy.children).toHaveLength(12);
    expect(gate.visible).toBe(true);
    world.apply({ lift: 0.2, light: 1 });
    expect(canopy.rotation.z).toBeCloseTo(0.005);
    world.apply({ lift: 0, light: 1 });
    expect(canopy.rotation.z).toBe(0);
    let state = transition(initialPuzzle(1), 'start');
    state = transition(state, 'interact');
    state = transition(state, 'right');
    state = transition(state, 'interact');
    state = transition(state, 'right');
    state = transition(state, 'interact');
    world.applyPuzzle(state);
    expect(gate.visible).toBe(false);
    world.applyPuzzle(initialPuzzle(1));
    expect(gate.visible).toBe(true);
    world.dispose();
    expect(world.scene.children).toHaveLength(0);
  });

  it('renders distinct temple runes and resets the gate and glow', () => {
    const world = new WorldScene(LEVELS[2]);
    const gate = world.scene.getObjectByName('temple-gate')!;
    const rune = world.scene.getObjectByName('rune-center') as Mesh;
    const square = world.scene.getObjectByName('rune-west') as Mesh;
    const hexagon = world.scene.getObjectByName('rune-east') as Mesh;
    expect(rune.geometry).not.toBe(square.geometry);
    expect(rune.geometry).not.toBe(hexagon.geometry);
    expect(gate.visible).toBe(true);
    const inactive = rune.material;
    let state = transition(initialPuzzle(2), 'start');
    state = transition(state, 'right');
    state = transition(state, 'interact');
    world.applyPuzzle(state);
    expect(rune.material).not.toBe(inactive);
    const active = rune.material as MeshStandardMaterial;
    world.apply({ lift: 0.2, light: 1 });
    expect(active.emissiveIntensity).toBe(1.2);
    world.apply({ lift: 0, light: 1 });
    expect(active.emissiveIntensity).toBe(1);
    state = transition(state, 'left');
    state = transition(state, 'interact');
    state = transition(state, 'right');
    state = transition(state, 'right');
    state = transition(state, 'interact');
    world.applyPuzzle(state);
    expect(gate.visible).toBe(false);
    world.applyPuzzle(initialPuzzle(2));
    expect(gate.visible).toBe(true);
    expect(rune.material).toBe(inactive);
    world.dispose();
    expect(world.scene.children).toHaveLength(0);
  });

  it('renders distinct constellations and releases the gateway seal after alignment', () => {
    const world = new WorldScene(LEVELS[3]);
    const seal = world.scene.getObjectByName('celestial-gateway-seal')!;
    const west = world.scene.getObjectByName('constellation-west')!;
    const center = world.scene.getObjectByName('constellation-center')!;
    const east = world.scene.getObjectByName('constellation-east')!;
    const stars = world.scene.getObjectByName('celestial-starfield')!;
    const frame = world.scene.getObjectByName('celestial-gateway-frame')!;
    expect([
      west.children.length,
      center.children.length,
      east.children.length,
    ]).toEqual([2, 5, 3]);
    expect(stars.children).toHaveLength(36);
    expect(frame.visible).toBe(true);
    expect(seal.visible).toBe(true);
    const inactive = (west.children[0] as Mesh).material;
    let state = transition(initialPuzzle(3), 'start');
    state = transition(state, 'interact');
    world.applyPuzzle(state);
    const active = (west.children[0] as Mesh).material as MeshStandardMaterial;
    expect(active).not.toBe(inactive);
    for (const star of west.children) {
      expect((star as Mesh).material).toBe(active);
    }
    world.apply({ lift: 0.2, light: 1 });
    expect(active.emissiveIntensity).toBe(1.2);
    world.apply({ lift: 0, light: 1 });
    expect(active.emissiveIntensity).toBe(1);
    state = transition(state, 'right');
    state = transition(state, 'right');
    state = transition(state, 'interact');
    state = transition(state, 'left');
    state = transition(state, 'interact');
    world.applyPuzzle(state);
    expect(seal.visible).toBe(false);
    expect(world.scene.getObjectByName('exit-bridge')!.visible).toBe(true);
    world.applyPuzzle(initialPuzzle(3));
    expect(seal.visible).toBe(true);
    expect((west.children[0] as Mesh).material).toBe(inactive);
    const geometry = vi.spyOn((west.children[0] as Mesh).geometry, 'dispose');
    const material = vi.spyOn(active, 'dispose');
    world.dispose();
    world.dispose();
    expect(geometry).toHaveBeenCalledOnce();
    expect(material).toHaveBeenCalledOnce();
    expect(world.scene.children).toHaveLength(0);
  });

  it('reuses shared materials across repeated puzzle applications', () => {
    const world = new WorldScene();
    const west = world.scene.getObjectByName('crystal-west') as Mesh;
    let state = transition(initialPuzzle(), 'start');
    state = transition(state, 'interact');
    for (let i = 0; i < 3; i++) {
      world.applyPuzzle(state);
    }
    const activated = west.material;
    world.applyPuzzle(initialPuzzle());
    world.applyPuzzle(state);
    expect(west.material).toBe(activated);
    world.dispose();
  });

  it('releases resources across repeated level rebuild cycles', () => {
    for (const level of [...LEVELS, LEVELS[0]]) {
      const world = new WorldScene(level);
      world.applyPuzzle(
        transition(initialPuzzle(LEVELS.indexOf(level)), 'start'),
      );
      world.apply({ lift: 0.2, light: 1 });
      const geometries = new Set<BufferGeometry>();
      const materials = new Set<Material>();
      world.scene.traverse((object) => {
        if (object instanceof Mesh) {
          geometries.add(object.geometry as BufferGeometry);
          for (const material of [object.material].flat()) {
            materials.add(material as Material);
          }
        }
      });
      const spies = [...geometries, ...materials].map((item) =>
        vi.spyOn(item, 'dispose'),
      );
      world.dispose();
      for (const spy of spies) {
        expect(spy).toHaveBeenCalledOnce();
      }
      expect(world.scene.children).toHaveLength(0);
    }
  });

  it('disposes every shared geometry and material exactly once', () => {
    const world = new WorldScene();
    world.applyPuzzle(
      transition(transition(initialPuzzle(), 'start'), 'interact'),
    );
    const geometries = new Set<BufferGeometry>();
    const materials = new Set<Material>();
    world.scene.traverse((object) => {
      if (object instanceof Mesh) {
        geometries.add(object.geometry as BufferGeometry);
        for (const material of [object.material].flat()) {
          materials.add(material as Material);
        }
      }
    });
    const spies = [...geometries, ...materials].map((item) =>
      vi.spyOn(item, 'dispose'),
    );
    expect(spies.length).toBeGreaterThan(0);
    world.dispose();
    world.dispose();
    for (const spy of spies) {
      expect(spy).toHaveBeenCalledOnce();
    }
    expect(world.scene.children).toHaveLength(0);
  });
});
