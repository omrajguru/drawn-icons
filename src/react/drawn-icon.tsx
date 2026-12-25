'use client';

import {
  createElement,
  forwardRef,
  isValidElement,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type ReactElement,
} from 'react';
import { serializeIcon, type IconNode } from '../geometry/icon-source.js';
import { defaultIconOptions, type IconDrawingOptions } from '../options.js';
import { drawIcon, type IconDrawing } from '../playback/icon-drawing.js';
import { observeVisibility } from './observe-visibility.js';

/** An icon component, an icon element, icon data, or SVG markup. */
export type DrawnIconSource = ComponentType<any> | ReactElement | IconNode | string;

export interface DrawnIconHandle {
  /** Draws the icon from the beginning. */
  play(): void;
  /** Clears the icon. Resolves when the canvas is empty. */
  erase(): Promise<void>;
}

export interface DrawnIconProps extends Partial<IconDrawingOptions> {
  icon: DrawnIconSource;
  /** Describes the icon to screen readers. Without a label the icon is treated as decoration. */
  label?: string;
  /** Draws the icon again when the pointer enters it, or the link or button around it. */
  redrawOnHover?: boolean;
  className?: string;
  style?: CSSProperties;
}

const INTERACTIVE_PARENT = 'a, button, [role="button"]';

/** Draws an icon by hand the first time it is on screen. */
export const DrawnIcon = forwardRef<DrawnIconHandle, DrawnIconProps>(function DrawnIcon(
  { icon, label, redrawOnHover = false, className, style, loop = defaultIconOptions.loop, ...options },
  ref,
) {
  const { size = defaultIconOptions.size } = options;
  const isMarkup = typeof icon === 'string' || Array.isArray(icon);
  const element = isMarkup ? null : isValidElement(icon) ? icon : createElement(icon as ComponentType);

  const frameRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sourceRef = useRef<HTMLSpanElement>(null);
  const drawingRef = useRef<IconDrawing | null>(null);
  const loopRef = useRef(loop);
  const [renderedMarkup, setRenderedMarkup] = useState<string | null>(null);
  const [unreadableMarkup, setUnreadableMarkup] = useState<string | null>(null);

  const markup = isMarkup ? serializeIcon(icon as IconNode | string) : renderedMarkup;
  const isUnreadable = markup !== null && markup === unreadableMarkup;
  // A string keeps the effect stable when a parent passes the same options in a new object.
  const optionsKey = JSON.stringify(options);

  // Icon components are rendered out of sight, and their SVG is read from the page.
  useEffect(() => {
    if (isMarkup) return;
    const svg = sourceRef.current?.querySelector('svg');
    setRenderedMarkup(svg ? serializeIcon(svg) : '');
  });

  useEffect(() => {
    loopRef.current = loop;
    drawingRef.current?.setLooping(loop);
  }, [loop]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    if (markup === null || !canvas || !frame) return;

    let drawing: IconDrawing;
    try {
      drawing = drawIcon(canvas, markup, { ...JSON.parse(optionsKey), loop: loopRef.current });
    } catch (error) {
      console.error('drawn-icons could not read this icon, so the original is shown.', error);
      setUnreadableMarkup(markup);
      return;
    }
    drawingRef.current = drawing;

    // Icons that loop pause while they are off screen.
    let isPaused = true;
    const stopObserving = observeVisibility(frame, isVisible => {
      if (isVisible && isPaused) {
        isPaused = false;
        drawing.play();
      } else if (!isVisible && loopRef.current) {
        isPaused = true;
        drawing.stop();
      }
    });
    return () => {
      stopObserving();
      drawing.destroy();
      drawingRef.current = null;
    };
  }, [markup, optionsKey]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!redrawOnHover || !frame) return;
    const target = frame.closest<HTMLElement>(INTERACTIVE_PARENT) ?? frame;
    const handlePointerEnter = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && drawingRef.current?.phase === 'drawn') drawingRef.current.play(0);
    };
    target.addEventListener('pointerenter', handlePointerEnter);
    return () => target.removeEventListener('pointerenter', handlePointerEnter);
  }, [redrawOnHover]);

  useImperativeHandle(ref, () => ({
    play: () => drawingRef.current?.play(0),
    erase: () => drawingRef.current?.erase() ?? Promise.resolve(),
  }), []);

  return (
    <span
      ref={frameRef}
      className={className}
      style={{ display: 'inline-block', flex: 'none', width: size, height: size, ...style }}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <canvas ref={canvasRef} style={{ display: isUnreadable ? 'none' : 'block', maxWidth: 'none' }} />
      {element && (
        <span ref={sourceRef} aria-hidden style={{ display: isUnreadable ? 'contents' : 'none' }}>
          {element}
        </span>
      )}
    </span>
  );
});
