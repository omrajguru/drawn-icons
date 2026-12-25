# drawn-icons

`drawn-icons` renders SVG icons onto a `<canvas>` as animated, hand-drawn strokes. It works directly with Hugeicons, Lucide, Tabler, Phosphor, and raw SVG markup without modifying the icon files. The package has no runtime dependencies (about 9 KB minified and gzipped, or 10 KB with the React bindings).

## Install

```bash
npm install drawn-icons
```

`drawn-icons/react` requires React 18 or later. The core entry point does not require React.

## React

```tsx
import { useRef } from 'react';
import { DrawnIcon, DrawnLoader, type DrawnIconHandle } from 'drawn-icons/react';
import { Airplane01Icon } from '@hugeicons/core-free-icons';
import { Plane } from 'lucide-react';

export function Example() {
  const iconRef = useRef<DrawnIconHandle>(null);

  return (
    <>
      <DrawnIcon ref={iconRef} icon={Airplane01Icon} label="Flights" size={48} />
      <DrawnIcon icon={Plane} loop redrawOnHover />
      <DrawnLoader label="Loading flights" />
      <button onClick={() => iconRef.current?.play()}>Redraw</button>
    </>
  );
}
```

`DrawnIcon` plays the first time it enters the viewport. In React Server Components, pass a rendered element such as `<Plane />` or an SVG string, because component functions cannot be serialized across the server boundary.

The `icon` prop accepts:

- Icon node arrays (`[['path', { d: '...' }]]`), such as `@hugeicons/core-free-icons`
- Component functions, such as `lucide-react` or `@tabler/icons-react`
- React elements, such as `<AirplaneIcon weight="fill" />` from `@phosphor-icons/react`
- SVG markup strings

`DrawnIcon` accepts every icon option in [Options](#options), along with these props:

- `icon` (`DrawnIconSource`): Icon to render.
- `label` (`string`): Accessible name (`role="img"` and `aria-label`). When omitted, the icon is marked `aria-hidden`.
- `redrawOnHover` (`boolean`, default `false`): Redraws on mouse `pointerenter` (once finished) on the icon or its nearest `a`, `button`, or `[role="button"]` ancestor.
- `className`, `style`: Applied to the wrapper `<span>`.

A ref exposes `play()` and `erase(): Promise<void>`. If parsing fails for a component or element icon, `DrawnIcon` logs an error and renders the original SVG instead.

`DrawnLoader` renders a looping circular scribble that pauses while off screen. It accepts `label` (default `'Loading'`), `className`, `style`, and the loader options in [Options](#options).

## JavaScript

```js
import { drawIcon, drawLoader } from 'drawn-icons';

const drawing = drawIcon(document.querySelector('canvas'), svgMarkup, { size: 48 });

drawing.play();
await drawing.erase();
drawing.destroy();
```

`drawIcon(canvas, source, options?)` accepts SVG markup, an SVG `Element`, or an `IconNode` array, and returns:

| Member | Description |
| --- | --- |
| `play(delay?)` | Draws from the beginning. Uses the `delay` option when omitted. |
| `erase()` | Clears the icon in patches. Resolves when empty or interrupted. |
| `setLooping(isLooping)` | Turns looping on or off. Turning it off lets the current cycle finish and stay on screen. |
| `stop()` | Stops the animation at the current frame. |
| `repaint()` | Redraws the finished icon using the current CSS `color`. |
| `destroy()` | Stops the animation and removes color listeners. Call this when removing the canvas. |
| `phase` | `'idle' \| 'drawing' \| 'drawn' \| 'erasing' \| 'empty'` |
| `strokeCount` | Total number of planned strokes, including shading lines. |
| `duration` | Total drawing duration in milliseconds. |

`drawLoader(canvas, options?)` returns `{ play(), stop() }`. Both `defaultIconOptions` and `defaultLoaderOptions` are exported from `drawn-icons`.

## Options

All spatial values are measured on a normalized 24-unit grid regardless of the source `viewBox`.

### Icons (`drawIcon` and `DrawnIcon`)

| Option | Default | Description |
| --- | --- | --- |
| `size` | `48` | Width and height in CSS pixels. |
| `color` | `null` | Any CSS color. When `null`, inherits the canvas element's computed CSS `color`. |
| `strokeWidth` | `1.5` | Brush width in grid units. Ignores the source SVG's stroke width. |
| `speed` | `81` | Pen speed in grid units per second. |
| `penLift` | `70` | Delay between strokes (ms). |
| `delay` | `0` | Delay before the first stroke (ms). |
| `loop` | `false` | Repeats the draw, hold, dry, and rest cycle. |
| `hold` | `460` | Hold duration after drawing finishes when looping (ms). |
| `dryingSpeed` | `91` | Speed at which drying follows the stroke order, in grid units per second (when looping). |
| `patchiness` | `560` | Timing spread between neighboring drying patches when looping (ms). |
| `rest` | `150` | Pause on an empty canvas before the next loop (ms). |
| `wobble` | `0.12` | Drift from the source path, in grid units. |
| `roughness` | `0.09` | Edge irregularity along each stroke, in grid units. |
| `reducedMotion` | `'user'` | `'user'` follows `prefers-reduced-motion`, `'always'` renders the finished icon, `'never'` always animates. |

### Loader (`drawLoader` and `DrawnLoader`)

Accepts `size`, `color`, `strokeWidth`, `speed`, `roughness`, and `reducedMotion`, plus:

| Option | Default | Description |
| --- | --- | --- |
| `radius` | `7` | Circle radius in grid units. |
| `dryingDelay` | `920` | Delay before older ink begins fading behind the pen (ms). |
| `seed` | `4` | Seed for the path noise. |

## How it works

The parser reads `path`, `circle`, `ellipse`, `rect`, `line`, `polyline`, and `polygon` elements along with SVG transforms, then resamples them onto a 24-unit grid. Only point coordinates are kept from the markup, so other SVG content never reaches the page.

Outlines are ordered with main strokes before short details (under 20% of the longest stroke), then top to bottom and left to right. Closed shapes start near the top center, run clockwise, and slightly overlap the start point. Solid fills are outlined first and then shaded with alternating diagonal strokes clipped to a roughened mask.

Pressure variation, edge roughness, and occasional specks come from deterministic noise seeded by the serialized SVG markup, so the same icon always produces the same drawing. All active drawings share a single `requestAnimationFrame` loop that stops when nothing is animating.

## Limits

- Single color only. Elements with effective opacity below `0.5` or `display: none` are skipped so faint duotone layers do not cover the rest of the icon.
- Outlines stored as filled shapes (such as Phosphor's outline styles) are traced along both edges. Stroked icon packs produce more natural results.
- CSS class styles are not parsed. Paint and visibility must come from presentation attributes or inline `style`.
- `<use>`, `<text>`, `<image>`, masks, clip paths, `<defs>`, `<symbol>`, `<pattern>`, and `<marker>` are ignored.
- Automatic theme repainting observes `class`, `style`, `data-theme`, `data-mode`, and `data-color-scheme` on `<html>` and `<body>`, `prefers-color-scheme` changes, and `color` CSS transitions. Call `repaint()` for other color changes.

## Development

```bash
npm run dev         # Start examples/playground on port 5179
npm test            # Run Vitest
npm run typecheck   # Check types with tsc --noEmit
npm run build       # Write the package to dist/
```

## License

This package is MIT licensed. Icons keep the license of the pack they come from.
