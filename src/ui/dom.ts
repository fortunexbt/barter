// The little this page needs on top of the DOM. The build runs the same code against a small
// stand-in for `document` (scripts/print.ts), which is how the first screen gets into the HTML.
type Value = string | number | boolean | null | undefined;
export type Attributes = Record<string, Value>;
export type Child = Node | string | false | null | undefined;

const SVG = "http://www.w3.org/2000/svg";
const there = (children: Child[]) => children.filter((child) => child !== false && child !== null && child !== undefined);

/** Writes only what changed. False, null and undefined mean the attribute isn't there. */
export function set<T extends Element>(node: T, attributes: Attributes) {
  for (const [name, value] of Object.entries(attributes)) {
    if (value === false || value === null || value === undefined) node.removeAttribute(name);
    else if (node.getAttribute(name) !== (value === true ? "" : String(value))) node.setAttribute(name, value === true ? "" : String(value));
  }
  return node;
}

/** Text goes in as text nodes, never as markup. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, attributes: Attributes = {}, ...children: Child[]) {
  const node = set(document.createElement(tag), attributes);
  node.append(...there(children));
  return node;
}

export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Attributes = {}, ...children: Child[]) {
  const node = set(document.createElementNS(SVG, tag), attributes);
  node.append(...there(children));
  return node;
}

export function button(attributes: Attributes, onClick: () => void, ...children: Child[]) {
  const node = el("button", { type: "button", ...attributes }, ...children);
  node.addEventListener("click", onClick);
  return node;
}

/** New words in a node. Left alone when they are the same, so nothing is announced twice. */
export function say(node: Element, ...children: Child[]) {
  const next = node.cloneNode(false) as Element;
  next.append(...there(children));
  if (!node.isEqualNode(next)) node.replaceChildren(...next.childNodes);
}

/** Makes `children` the children of a node, moving only what is out of place and keeping the focus. */
export function arrange(node: Element, children: Child[]) {
  const focused = document.activeElement;
  const wanted = there(children) as Node[];
  for (const [index, child] of wanted.entries()) if (node.childNodes[index] !== child) node.insertBefore(child, node.childNodes[index] ?? null);
  while (node.childNodes.length > wanted.length) node.lastChild?.remove();
  if (focused !== document.activeElement && focused instanceof HTMLElement && focused.isConnected) focused.focus({ preventScroll: true });
}

/** One row per item. A row stays as long as its key does, and with it focus, drags and transitions. */
export function rows<T, R extends { node: Element }>(make: (item: T, index: number) => R, keyOf: (item: T, index: number) => unknown = (_, index) => index) {
  let live = new Map<unknown, R>();
  return (items: readonly T[], update: (row: R, item: T, index: number) => void) => {
    const next = new Map<unknown, R>();
    for (const [index, item] of items.entries()) {
      const key = keyOf(item, index);
      const row = live.get(key) ?? make(item, index);
      update(row, item, index);
      next.set(key, row);
    }
    live = next;
    return [...live.values()].map((row) => row.node);
  };
}

/** Works something out again only when what it came from is a different thing. */
export function remember<T>() {
  let from: unknown[] | null = null;
  let value: T;
  return (sources: unknown[], work: () => T) => {
    if (!from || sources.some((source, index) => source !== from?.[index])) value = work();
    from = sources;
    return value;
  };
}

/** Runs `work` once, after whatever is happening now, however often it is asked for meanwhile. */
export function soon(work: () => void) {
  let due = false;
  return () => {
    if (due) return;
    due = true;
    queueMicrotask(() => {
      due = false;
      work();
    });
  };
}
