import { describe, expect, it, vi } from 'vitest';
import { Mesh, type BufferGeometry, type Material } from 'three';
import {
  initialPuzzle,
  transition,
} from '../../src/app/core/puzzle/puzzle-state';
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
    let state = transition(initialPuzzle(), 'interact');
    state = transition(state, 'right');
    world.applyPuzzle(state);
    expect(player.position.x).toBe(0);
    expect(west.material).not.toBe(inactive);
    world.applyPuzzle(initialPuzzle());
    expect(player.position.x).toBe(-2.6);
    expect(west.material).toBe(inactive);
    world.dispose();
  });

  it('disposes every shared geometry and material exactly once', () => {
    const world = new WorldScene();
    world.applyPuzzle(transition(initialPuzzle(), 'interact'));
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
