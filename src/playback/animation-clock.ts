/** Called on every frame with the current time in milliseconds. */
export type FrameCallback = (now: number) => void;

const callbacks = new Set<FrameCallback>();
let request = 0;

function tick(now: number) {
  for (const callback of [...callbacks]) callback(now);
  request = callbacks.size ? requestAnimationFrame(tick) : 0;
}

/** All drawings share one animation frame loop, which stops when nothing is moving. */
export const animationClock = {
  start(callback: FrameCallback) {
    callbacks.add(callback);
    if (!request) request = requestAnimationFrame(tick);
  },
  stop(callback: FrameCallback) {
    callbacks.delete(callback);
  },
};
