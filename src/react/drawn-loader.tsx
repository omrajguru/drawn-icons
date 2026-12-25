'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import { defaultLoaderOptions, type LoaderDrawingOptions } from '../options.js';
import { drawLoader } from '../playback/loader-drawing.js';
import { observeVisibility } from './observe-visibility.js';

export interface DrawnLoaderProps extends Partial<LoaderDrawingOptions> {
  /** Describes what is loading to screen readers. */
  label?: string;
  className?: string;
  style?: CSSProperties;
}

/** A pen that keeps circling while the older laps dry behind it. */
export function DrawnLoader({ label = 'Loading', className, style, ...options }: DrawnLoaderProps) {
  const { size = defaultLoaderOptions.size } = options;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const optionsKey = JSON.stringify(options);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const drawing = drawLoader(canvas, JSON.parse(optionsKey));
    const stopObserving = observeVisibility(canvas, isVisible => (isVisible ? drawing.play() : drawing.stop()));
    return () => {
      stopObserving();
      drawing.stop();
    };
  }, [optionsKey]);

  return (
    <span
      role="img"
      aria-label={label}
      className={className}
      style={{ display: 'inline-block', flex: 'none', width: size, height: size, ...style }}
    >
      <canvas ref={canvasRef} style={{ display: 'block', maxWidth: 'none' }} />
    </span>
  );
}
