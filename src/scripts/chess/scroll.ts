export interface ScrollPlyState {
  targetPly: number;
  dispose: () => void;
}

export function createScrollController(onUpdate?: (targetPly: number) => void): ScrollPlyState {
  const state: ScrollPlyState = {
    targetPly: 0,
    dispose: () => {},
  };
  onUpdate?.(0);
  return state;
}
