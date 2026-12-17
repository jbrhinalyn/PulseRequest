import { describe, expect, it, vi } from 'vitest';
import { FrameLoop } from '../../src/app/core/world/frame-loop';

function scheduler() {
  let nextId = 0;
  const pending = new Map<number, (time: number) => void>();
  return {
    pending,
    request(callback: (time: number) => void) {
      const id = ++nextId;
      pending.set(id, callback);
      return id;
    },
    cancel(id: number) {
      pending.delete(id);
    },
    tick(time: number) {
      for (const [id, callback] of [...pending]) {
        pending.delete(id);
        callback(time);
      }
    },
  };
}

describe('frame loop', () => {
  it('owns at most one frame and resets timing on restart', () => {
    const frames = scheduler();
    const draw = vi.fn();
    const loop = new FrameLoop(frames, draw, vi.fn());
    loop.start();
    loop.start();
    expect(frames.pending.size).toBe(1);
    frames.tick(100);
    frames.tick(116);
    frames.tick(10000);
    expect(draw.mock.calls).toEqual([[0], [16], [100]]);
    loop.stop();
    loop.stop();
    expect(frames.pending.size).toBe(0);
    frames.tick(11000);
    expect(draw).toHaveBeenCalledTimes(3);
    loop.start();
    frames.tick(12000);
    expect(draw).toHaveBeenLastCalledWith(0);
    loop.stop();
  });

  it('stops scheduling when rendering fails', () => {
    const frames = scheduler();
    const error = vi.fn();
    const loop = new FrameLoop(
      frames,
      () => {
        throw new Error('render failure');
      },
      error,
    );
    loop.start();
    frames.tick(1);
    expect(error).toHaveBeenCalledOnce();
    expect(frames.pending.size).toBe(0);
  });
});
