import { DrawnIcon, DrawnLoader, type DrawnIconHandle, type DrawnIconSource } from 'drawn-icons/react';
import { createElement, isValidElement, useEffect, useRef, useState, type ComponentType } from 'react';
import { iconPacks } from './icon-packs';

/** Pasted markup is shown through an image, so it can never run a script. */
function OriginalIcon({ icon }: { icon: DrawnIconSource }) {
  if (typeof icon === 'string') {
    const markup = /xmlns=/.test(icon) ? icon : icon.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    return <img className="pasted" alt="" src={`data:image/svg+xml,${encodeURIComponent(markup)}`} />;
  }
  if (Array.isArray(icon)) {
    return (
      <svg viewBox="0 0 24 24" fill="none">
        {icon.map(([tag, attributes], i) => createElement(tag, { ...attributes, key: i }))}
      </svg>
    );
  }
  return isValidElement(icon) ? icon : createElement(icon as ComponentType);
}

interface RangeFieldProps {
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  value: number;
  digits?: number;
  onCommit: (value: number) => void;
}

/** Shows the value while dragging and reports it on release, so icons are not redrawn at every step. */
function RangeField({ label, unit, value, digits = 0, onCommit, ...range }: RangeFieldProps) {
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const input = inputRef.current!;
    const handleChange = () => onCommit(Number(input.value));
    input.addEventListener('change', handleChange);
    return () => input.removeEventListener('change', handleChange);
  }, [onCommit]);
  return (
    <label className="range">
      {label}
      <input ref={inputRef} type="range" {...range} value={draft} onInput={event => setDraft(Number(event.currentTarget.value))} onChange={() => {}} />
      <output>{draft.toFixed(digits)} {unit}</output>
    </label>
  );
}

function findProblem(markup: string): string | null {
  if (!markup) return 'Paste the SVG markup first.';
  const document = new DOMParser().parseFromString(markup, 'image/svg+xml');
  if (document.querySelector('parsererror') || document.documentElement.localName !== 'svg') {
    return 'This is not a readable SVG. Copy the full markup, from <svg> to </svg>.';
  }
  if (!document.querySelector('path,circle,ellipse,rect,line,polyline,polygon')) return 'No shapes were found in this SVG.';
  return null;
}

export function Playground() {
  const [packIndex, setPackIndex] = useState(0);
  const [iconIndex, setIconIndex] = useState(0);
  const [pastedMarkup, setPastedMarkup] = useState<string | null>(null);
  const [isLooping, setIsLooping] = useState(false);
  const [speed, setSpeed] = useState(80);
  const [strokeWidth, setStrokeWidth] = useState(1.5);
  const [draftMarkup, setDraftMarkup] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const preview = useRef<DrawnIconHandle>(null);
  const stage = useRef<HTMLDivElement>(null);

  const pack = iconPacks[packIndex];
  const selected = pastedMarkup ? { name: 'Pasted', icon: pastedMarkup } : pack.icons[iconIndex];

  const drawPasted = () => {
    const markup = draftMarkup.trim();
    const found = findProblem(markup);
    setProblem(found);
    if (found) return;
    setPastedMarkup(markup);
    const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
    stage.current?.scrollIntoView({ behavior: isStill ? 'auto' : 'smooth', block: 'center' });
  };

  return (
    <main>
      <header>
        <h1>drawn-icons</h1>
        <p>Each icon comes straight from its npm package. The library reads the paths, works out a drawing order, and draws them again with a brush.</p>
      </header>

      <section className="studio" aria-label="Icon preview">
        <div className="stage" ref={stage}>
          <DrawnIcon
            key={`${packIndex}-${iconIndex}-${pastedMarkup}`}
            ref={preview}
            icon={selected.icon}
            label={`${selected.name} icon`}
            size={280}
            speed={speed}
            strokeWidth={strokeWidth}
            loop={isLooping}
          />
          <div className="original"><OriginalIcon icon={selected.icon} />Original SVG</div>
        </div>

        <div className="library">
          <div className="packs" role="group" aria-label="Icon pack">
            {iconPacks.map(({ name }, i) => (
              <button key={name} aria-pressed={i === packIndex} onClick={() => { setPackIndex(i); setPastedMarkup(null); }}>{name}</button>
            ))}
          </div>
          <div className="icons" role="group" aria-label="Icon">
            {pack.icons.map(({ name, icon }, i) => (
              <button
                key={pack.name + name}
                aria-label={name}
                aria-pressed={!pastedMarkup && i === iconIndex}
                onClick={() => { setIconIndex(i); setPastedMarkup(null); }}
              >
                <DrawnIcon icon={icon} size={36} speed={speed} strokeWidth={strokeWidth} delay={i * 55} redrawOnHover />
              </button>
            ))}
          </div>
        </div>

        <div className="controls">
          <div className="actions">
            <button className="action primary" onClick={() => preview.current?.play()}>Draw again</button>
            <button className="action" onClick={() => preview.current?.erase()}>Erase</button>
            <button className="switch" role="switch" aria-checked={isLooping} onClick={() => setIsLooping(!isLooping)}><i />Loop</button>
          </div>
          <RangeField label="Pen speed" unit="u/s" min={25} max={200} step={5} value={speed} onCommit={setSpeed} />
          <RangeField label="Line width" unit="px" min={0.8} max={2.4} step={0.1} digits={1} value={strokeWidth} onCommit={setStrokeWidth} />
        </div>
      </section>

      <section className="more">
        <div>
          <h2><label htmlFor="markup">Paste an SVG</label></h2>
          <p>Outline icons are traced. Solid icons get an outline first, then diagonal shading.</p>
          <textarea
            id="markup"
            spellCheck={false}
            placeholder={'<svg viewBox="0 0 24 24">…</svg>'}
            value={draftMarkup}
            onChange={event => setDraftMarkup(event.target.value)}
          />
          <button className="action" onClick={drawPasted}>Draw this SVG</button>
          <div className="problem" role="status">{problem}</div>
        </div>
        <div>
          <h2>Loader</h2>
          <p>One continuous line that keeps circling while the older laps dry and break apart.</p>
          <div className="loaders">
            <DrawnLoader size={112} strokeWidth={1.25} label="Large loader" />
            <DrawnLoader size={32} seed={9} label="Small loader" />
          </div>
        </div>
      </section>

      <footer>Icons: {iconPacks.map(({ license }) => license).join('; ')}.</footer>
    </main>
  );
}
