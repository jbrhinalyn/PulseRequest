import { describe, expect, it, vi } from 'vitest';
import {
  DirectionalLight,
  HemisphereLight,
  Mesh,
  Vector3,
  type BufferGeometry,
  type Color,
  type Material,
  type MeshStandardMaterial,
} from 'three';
import {
  initialPuzzle,
  transition,
} from '../../src/app/core/puzzle/puzzle-state';
import { LEVELS } from '../../src/app/core/puzzle/levels';
import { WorldScene } from '../../src/app/core/world/world-scene';
import { NEUTRAL_MOTION } from '../../src/app/core/world/world-motion';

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

  it('applies a distinct lighting and atmosphere palette per world', () => {
    const signatures = LEVELS.map((level) => {
      const world = new WorldScene(level);
      const lights = {
        hemi: [] as string[],
        directional: [] as string[],
      };
      world.scene.traverse((object) => {
        if (object instanceof HemisphereLight) {
          lights.hemi.push(
            object.color.getHexString() + object.groundColor.getHexString(),
          );
        }
        if (object instanceof DirectionalLight) {
          lights.directional.push(object.color.getHexString());
        }
      });
      const signature = {
        background: (world.scene.background as Color).getHex(),
        hemi: lights.hemi,
        directional: lights.directional,
      };
      world.dispose();
      return signature;
    });
    expect(new Set(signatures.map((s) => s.background)).size).toBe(4);
    expect(new Set(signatures.map((s) => s.hemi.join())).size).toBe(4);
    expect(new Set(signatures.map((s) => s.directional.join())).size).toBe(4);
    for (const signature of signatures) {
      expect(signature.hemi).toHaveLength(1);
      expect(signature.directional).toHaveLength(2);
    }
  });

  it('builds world-specific environmental detail groups', () => {
    const bridge = new WorldScene(LEVELS[0]);
    expect(
      bridge.scene.getObjectByName('bridge-undersides')!.children.length,
    ).toBe(4);
    expect(bridge.scene.getObjectByName('bridge-shards')!.parent).toBeDefined();
    bridge.dispose();

    const forest = new WorldScene(LEVELS[1]);
    expect(
      forest.scene.getObjectByName('forest-undergrowth')!.children.length,
    ).toBeGreaterThan(0);
    expect(
      forest.scene.getObjectByName('forest-motes')!.children.length,
    ).toBeGreaterThan(0);
    forest.dispose();

    const temple = new WorldScene(LEVELS[2]);
    expect(temple.scene.getObjectByName('temple-inlays')!.children.length).toBe(
      3,
    );
    expect(
      temple.scene.getObjectByName('temple-columns')!.children.length,
    ).toBeGreaterThan(6);
    temple.dispose();

    const gateway = new WorldScene(LEVELS[3]);
    expect(
      gateway.scene.getObjectByName('celestial-nebula')!.children.length,
    ).toBe(5);
    expect(
      gateway.scene.getObjectByName('celestial-swirl')!.children.length,
    ).toBeGreaterThan(0);
    expect(
      gateway.scene.getObjectByName('celestial-starfield')!.children.length,
    ).toBe(36);
    gateway.dispose();
  });

  it('keeps active and inactive crystal materials visually distinct', () => {
    const probes = [
      { active: 'crystal-west', idle: 'crystal-east', keys: ['interact'] },
      { active: 'crystal-west', idle: 'crystal-east', keys: ['interact'] },
      { active: 'rune-center', idle: 'rune-east', keys: ['right', 'interact'] },
      {
        active: 'constellation-west',
        idle: 'constellation-east',
        keys: ['interact'],
      },
    ];
    for (const [index, level] of LEVELS.entries()) {
      const probe = probes[index];
      const world = new WorldScene(level);
      const meshOf = (name: string): Mesh => {
        const node = world.scene.getObjectByName(name)!;
        return (node instanceof Mesh ? node : node.children[0]) as Mesh;
      };
      const idleMaterial = meshOf(probe.idle).material as MeshStandardMaterial;
      expect(idleMaterial.emissive.getHex()).not.toBe(0x000000);
      let state = transition(initialPuzzle(index), 'start');
      for (const key of probe.keys) {
        state = transition(state, key as 'interact' | 'right');
      }
      world.applyPuzzle(state);
      const activeMaterial = meshOf(probe.active)
        .material as MeshStandardMaterial;
      expect(activeMaterial).not.toBe(idleMaterial);
      expect(activeMaterial.color.getHex()).not.toBe(
        idleMaterial.color.getHex(),
      );
      expect(activeMaterial.emissive.getHex()).not.toBe(0x000000);
      world.dispose();
    }
  });

  it('modulates hemisphere light around each world base intensity', () => {
    const bases = [1, 1.05, 0.95, 1.1];
    for (const [index, level] of LEVELS.entries()) {
      const world = new WorldScene(level);
      let hemi: HemisphereLight | undefined;
      world.scene.traverse((object) => {
        if (object instanceof HemisphereLight) {
          hemi = object;
        }
      });
      expect(hemi).toBeDefined();
      world.apply(NEUTRAL_MOTION);
      expect(hemi!.intensity).toBeCloseTo(bases[index]);
      world.apply({ lift: 0, light: 1.2 });
      expect(hemi!.intensity).toBeCloseTo(bases[index] * 1.2);
      world.apply({ lift: 0, light: 0.8 });
      expect(hemi!.intensity).toBeCloseTo(bases[index] * 0.8);
      world.apply(NEUTRAL_MOTION);
      expect(hemi!.intensity).toBeCloseTo(bases[index]);
      world.dispose();
    }
  });

  it('positions the celestial orbit at the portal without double transforms', () => {
    const world = new WorldScene(LEVELS[3]);
    const orbit = world.scene.getObjectByName('celestial-orbit')!;
    const portal = world.scene.getObjectByName('exit-portal')!;
    const position = new Vector3();
    orbit.getWorldPosition(position);
    expect(position.x).toBeCloseTo(portal.position.x);
    expect(position.y).toBeCloseTo(portal.position.y);
    expect(position.z).toBeCloseTo(portal.position.z);
    world.dispose();
  });

  it('configures translucent nebula clouds without depth writes', () => {
    const world = new WorldScene(LEVELS[3]);
    const nebula = world.scene.getObjectByName('celestial-nebula')!;
    expect(nebula.children.length).toBeGreaterThan(0);
    const materials = new Set<MeshStandardMaterial>();
    for (const child of nebula.children) {
      const material = (child as Mesh).material as MeshStandardMaterial;
      materials.add(material);
      expect(material.transparent).toBe(true);
      expect(material.opacity).toBeLessThan(1);
      expect(material.depthWrite).toBe(false);
    }
    const spy = vi.spyOn([...materials][0], 'dispose');
    world.dispose();
    expect(spy).toHaveBeenCalledOnce();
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
