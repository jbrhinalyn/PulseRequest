export interface SessionInfo {
  readonly mode: 'simulation';
  readonly cameraEnabled: false;
}

export function initialSession(): SessionInfo {
  return { mode: 'simulation', cameraEnabled: false };
}
