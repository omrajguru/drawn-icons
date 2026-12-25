const listeners = new Set<() => void>();
let disconnect: (() => void) | null = null;

function connect() {
  const notify = () => {
    for (const listener of [...listeners]) listener();
  };
  const handleTransitionEnd = (event: TransitionEvent) => {
    if (event.propertyName === 'color') notify();
  };
  const attributes = { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-mode', 'data-color-scheme'] };
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, attributes);
  if (document.body) observer.observe(document.body, attributes);
  const colorScheme = window.matchMedia('(prefers-color-scheme: dark)');
  colorScheme.addEventListener('change', notify);
  document.addEventListener('transitionend', handleTransitionEnd);

  return () => {
    observer.disconnect();
    colorScheme.removeEventListener('change', notify);
    document.removeEventListener('transitionend', handleTransitionEnd);
  };
}

/** Canvas pixels do not follow CSS, so finished drawings need to hear about theme changes. */
export function observeColorChanges(listener: () => void): () => void {
  listeners.add(listener);
  disconnect ??= connect();
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      disconnect?.();
      disconnect = null;
    }
  };
}
