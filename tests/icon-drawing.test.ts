import { drawIcon, drawLoader } from 'drawn-icons';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { media } from './browser-stubs';

const icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000"><path d="M4 12h16"/></svg>';
let canvas: HTMLCanvasElement;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout'] });
  canvas = document.body.appendChild(document.createElement('canvas'));
});
afterEach(() => {
  canvas.remove();
  vi.advanceTimersByTime(50); // Lets the shared clock notice that nothing is left to draw.
  media.prefersReducedMotion = false;
  vi.useRealTimers();
});

describe('drawIcon', () => {
  it('draws, erases and draws again', async () => {
    const drawing = drawIcon(canvas, icon);
    expect(drawing.phase).toBe('idle');
    drawing.play();
    expect(drawing.phase).toBe('drawing');
    vi.advanceTimersByTime(drawing.duration + 50);
    expect(drawing.phase).toBe('drawn');

    const erased = drawing.erase();
    expect(drawing.phase).toBe('erasing');
    vi.advanceTimersByTime(400);
    await erased;
    expect(drawing.phase).toBe('empty');

    drawing.play();
    vi.advanceTimersByTime(drawing.duration + 50);
    expect(drawing.phase).toBe('drawn');
  });
  it('settles an erase that is interrupted', async () => {
    const drawing = drawIcon(canvas, icon);
    drawing.play();
    vi.advanceTimersByTime(1000);
    const erased = drawing.erase();
    drawing.play();
    await expect(erased).resolves.toBeUndefined();
    expect(drawing.phase).toBe('drawing');
  });
  it('waits for the delay', () => {
    const drawing = drawIcon(canvas, icon, { delay: 500 });
    drawing.play();
    vi.advanceTimersByTime(drawing.duration + 50);
    expect(drawing.phase).toBe('drawing');
    vi.advanceTimersByTime(500);
    expect(drawing.phase).toBe('drawn');
  });
  it('keeps looping until told otherwise', () => {
    const drawing = drawIcon(canvas, icon, { loop: true });
    drawing.play();
    vi.advanceTimersByTime(10_000);
    expect(drawing.phase).toBe('drawing');
    drawing.setLooping(false);
    vi.advanceTimersByTime(5000);
    expect(drawing.phase).toBe('drawn');
    expect(vi.getTimerCount()).toBe(0);
  });
  it('shows a finished drawing when reduced motion is preferred', () => {
    media.prefersReducedMotion = true;
    const drawing = drawIcon(canvas, icon, { loop: true });
    drawing.play();
    expect(drawing.phase).toBe('drawn');
    expect(vi.getTimerCount()).toBe(0);
  });
  it('stops when the canvas leaves the page', () => {
    drawIcon(canvas, icon, { loop: true }).play();
    canvas.remove();
    vi.advanceTimersByTime(100);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('keeps the icon at the requested size in the layout', () => {
    drawIcon(canvas, icon, { size: 48 });
    expect(canvas.style.width).toBe('54px');
    expect(canvas.style.margin).toBe('-3px');
  });
});

describe('drawLoader', () => {
  it('runs until stopped', () => {
    const loader = drawLoader(canvas);
    loader.play();
    vi.advanceTimersByTime(5000);
    expect(vi.getTimerCount()).toBe(1);
    loader.stop();
    vi.advanceTimersByTime(50);
    expect(vi.getTimerCount()).toBe(0);
  });
});
