import { describe, expect, it } from 'vitest';
import { initialSession } from '../../src/app/core/session';

describe('initial session', () => {
  it('starts in simulation mode with camera disabled', () => {
    expect(initialSession()).toEqual({
      mode: 'simulation',
      cameraEnabled: false,
    });
  });
});
