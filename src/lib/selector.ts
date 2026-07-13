/**
 * Builds a reasonably stable CSS selector path for an element so the popup's
 * "click to locate" feature can re-find it later via querySelector.
 * Prefers ids, falls back to nth-of-type chains capped at 6 levels deep.
 */
export function buildSelectorPath(el: Element): string {
  if (el.id) {
    return `#${CSS.escape(el.id)}`;
  }

  const parts: string[] = [];
  let current: Element | null = el;
  let depth = 0;

  while (current && current.nodeType === Node.ELEMENT_NODE && depth < 6) {
    if (current.id) {
      parts.unshift(`#${CSS.escape(current.id)}`);
      break;
    }

    const tag = current.tagName.toLowerCase();
    const parentEl: Element | null = current.parentElement;

    if (!parentEl) {
      parts.unshift(tag);
      break;
    }

    const siblings: Element[] = Array.from(parentEl.children).filter(
      (sibling: Element) => sibling.tagName === current!.tagName
    );

    if (siblings.length > 1) {
      const index = siblings.indexOf(current) + 1;
      parts.unshift(`${tag}:nth-of-type(${index})`);
    } else {
      parts.unshift(tag);
    }

    current = parentEl;
    depth += 1;
  }

  return parts.join(" > ");
}
