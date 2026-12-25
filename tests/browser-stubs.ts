import { vi } from 'vitest';

// jsdom has no canvas, IntersectionObserver or matchMedia. These stand-ins record enough to test behavior.

export const media = { prefersReducedMotion: false };
export const visibility = { observers: new Set<(isVisible: boolean) => void>() };
export const setVisible = (isVisible: boolean) => {
  for (const notify of [...visibility.observers]) notify(isVisible);
};

const createContext = (canvas: HTMLCanvasElement) => {
  const context: Record<string, unknown> = {
    canvas,
    createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
  };
  for (const name of ['setTransform', 'clearRect', 'fillRect', 'drawImage', 'putImageData', 'beginPath', 'moveTo', 'lineTo', 'arc', 'fill', 'stroke']) {
    context[name] = vi.fn();
  }
  return context;
};

const contexts = new WeakMap<HTMLCanvasElement, unknown>();
HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement) {
  if (!contexts.has(this)) contexts.set(this, createContext(this));
  return contexts.get(this);
} as never;

window.matchMedia = ((query: string) => ({
  matches: query.includes('reduced-motion') && media.prefersReducedMotion,
  addEventListener() {},
  removeEventListener() {},
})) as never;

window.IntersectionObserver = class {
  private notify: (isVisible: boolean) => void;
  constructor(callback: IntersectionObserverCallback) {
    this.notify = isVisible => callback([{ isIntersecting: isVisible } as IntersectionObserverEntry], this as never);
  }
  observe() {
    visibility.observers.add(this.notify);
  }
  disconnect() {
    visibility.observers.delete(this.notify);
  }
} as never;
