import { useLayoutEffect, useState, type RefObject } from 'react';

export const useHasAttribute = (
  container: RefObject<HTMLElement | null>,
  attributes: readonly string[],
) => {
  const [matched, setMatched] = useState(false);
  const attributeKey = attributes.join(' ');
  useLayoutEffect(() => {
    const element = container.current;
    if (!element) return;
    const names = attributeKey.split(' ');
    const selector = names.map(name => `[${name}]`).join(', ');
    const update = () => setMatched(!!element.querySelector(selector));
    update();
    const observer = new MutationObserver(update);
    observer.observe(element, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: names,
    });
    return () => observer.disconnect();
  }, [container, attributeKey]);
  return matched;
};
