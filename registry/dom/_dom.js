/**
 * Internal zero-dependency DOM node builder shared by dsh-ui DOM primitives.
 */
export function el(tag, attrs = null, children = null) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [key, val] of Object.entries(attrs)) {
      if (val === undefined || val === null || val === false) continue;
      if (key === 'className') node.className = String(val);
      else if (key === 'dataset' && typeof val === 'object') {
        for (const [dk, dv] of Object.entries(val)) {
          if (dv !== undefined && dv !== null) node.dataset[dk] = String(dv);
        }
      } else if (key.startsWith('on') && typeof val === 'function') {
        node.addEventListener(key.slice(2).toLowerCase(), val);
      } else if (key === 'disabled' || key === 'open') {
        if (val) node.setAttribute(key, '');
      } else {
        node.setAttribute(key, String(val));
      }
    }
  }
  const append = (item) => {
    if (item === undefined || item === null || item === false) return;
    if (Array.isArray(item)) item.forEach(append);
    else if (item instanceof Node) node.appendChild(item);
    else node.appendChild(document.createTextNode(String(item)));
  };
  append(children);
  return node;
}
