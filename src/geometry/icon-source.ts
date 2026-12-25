/**
 * Icon data as an array of elements, the format Hugeicons and Lucide ship:
 * [['path', { d: 'M3 10h18' }], ['circle', { cx: 12, cy: 12, r: 4 }]]
 */
export type IconNode = readonly (readonly [tag: string, attributes: Readonly<Record<string, unknown>>])[];

/** SVG markup, an SVG element, or icon data. */
export type IconSource = string | Element | IconNode;

const kebabCase = (name: string) => name.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());
const escapeAttribute = (value: unknown) =>
  String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function serializeIconNode(node: IconNode): string {
  const isPainted = node.some(([, attributes]) => 'stroke' in attributes || 'fill' in attributes);
  const elements = node.map(([tag, attributes]) => {
    const list = Object.entries(attributes)
      .filter(([name]) => name !== 'key')
      .map(([name, value]) => ` ${kebabCase(name)}="${escapeAttribute(value)}"`);
    return `<${tag}${list.join('')}/>`;
  });
  // Lucide leaves the paint to the surrounding svg. Hugeicons sets it on each element.
  const stroke = isPainted ? '' : ' stroke="currentColor"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"${stroke}>${elements.join('')}</svg>`;
}

/** Converts any supported source to SVG markup. */
export function serializeIcon(source: IconSource): string {
  if (typeof source === 'string') return source;
  if (Array.isArray(source)) return serializeIconNode(source as IconNode);

  // React writes xmlns as an ordinary attribute, and some serializers then write it twice.
  const svg = (source as Element).cloneNode(true) as Element;
  svg.removeAttribute('xmlns');
  return new XMLSerializer().serializeToString(svg);
}
