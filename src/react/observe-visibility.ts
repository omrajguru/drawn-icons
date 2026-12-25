/** Reports whether any part of an element is on screen, starting with its current state. */
export function observeVisibility(element: Element, onChange: (isVisible: boolean) => void): () => void {
  const observer = new IntersectionObserver(entries => onChange(entries[entries.length - 1].isIntersecting));
  observer.observe(element);
  return () => observer.disconnect();
}
