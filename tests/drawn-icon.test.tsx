import { Airplane01Icon } from '@hugeicons/core-free-icons';
import { AirplaneIcon } from '@phosphor-icons/react';
import { IconPlane } from '@tabler/icons-react';
import { cleanup, render, screen } from '@testing-library/react';
import { DrawnIcon, DrawnLoader, type DrawnIconHandle, type DrawnIconSource } from 'drawn-icons/react';
import { Plane } from 'lucide-react';
import { createRef, StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setVisible, visibility } from './browser-stubs';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const paintCount = (container: HTMLElement) => {
  const context = container.querySelector('canvas')!.getContext('2d')!;
  return vi.mocked(context.fillRect).mock.calls.length;
};
const draw = (icon: DrawnIconSource) => render(<StrictMode><DrawnIcon icon={icon} label="Flights" reducedMotion="always" /></StrictMode>);

describe('DrawnIcon', () => {
  it.each<[string, DrawnIconSource]>([
    ['Hugeicons data', Airplane01Icon],
    ['a Lucide component', Plane],
    ['a Tabler component', IconPlane],
    ['a Phosphor element', <AirplaneIcon weight="fill" />],
    ['SVG markup', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 4H20V20Z"/></svg>'],
  ])('draws %s once it is on screen', (_, icon) => {
    const { container } = draw(icon);
    expect(paintCount(container)).toBe(0);
    setVisible(true);
    expect(paintCount(container)).toBe(1);
    expect(screen.getByRole('img', { name: 'Flights' })).toBeTruthy();
  });
  it('does not start again when a parent renders with the same icon', () => {
    const { container, rerender } = render(<DrawnIcon icon={<Plane />} reducedMotion="always" />);
    setVisible(true);
    rerender(<DrawnIcon icon={<Plane />} reducedMotion="always" />);
    setVisible(true);
    expect(paintCount(container)).toBe(1);
  });
  it('is hidden from screen readers without a label', () => {
    const { container } = render(<DrawnIcon icon={Plane} />);
    expect(container.firstElementChild!.getAttribute('aria-hidden')).toBe('true');
  });
  it('shows the original when the icon cannot be read', () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = render(<DrawnIcon icon={<svg data-testid="empty" />} />);
    expect(report).toHaveBeenCalledOnce();
    expect(container.querySelector('canvas')!.style.display).toBe('none');
    expect(screen.getByTestId('empty').parentElement!.style.display).toBe('contents');
  });
  it('plays and erases through its ref', async () => {
    const ref = createRef<DrawnIconHandle>();
    const { container } = render(<DrawnIcon ref={ref} icon={Plane} reducedMotion="always" />);
    ref.current!.play();
    expect(paintCount(container)).toBe(1);
    await ref.current!.erase();
  });
  it('stops observing when it unmounts', () => {
    const { unmount } = render(<><DrawnIcon icon={Plane} /><DrawnLoader /></>);
    expect(visibility.observers.size).toBe(2);
    unmount();
    expect(visibility.observers.size).toBe(0);
  });
  it('renders on a server, at its final size', () => {
    expect(renderToString(<DrawnIcon icon={Plane} size={32} />)).toContain('width:32px;height:32px');
  });
});
