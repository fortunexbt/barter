// The little this page needs on top of the DOM. The build runs the same code against a small
// stand-in for `document` (scripts/print.ts), which is how the first screen gets into the HTML.
                                                          
                                               
                                                             

const SVG = "http://www.w3.org/2000/svg";
const there = (children         ) => children.filter((child) => child !== false && child !== null && child !== undefined);

/** Writes only what changed. False, null and undefined mean the attribute isn't there. */
export function set                   (node   , attributes            ) {
  for (const [name, value] of Object.entries(attributes)) {
    if (value === false || value === null || value === undefined) node.removeAttribute(name);
    else if (node.getAttribute(name) !== (value === true ? "" : String(value))) node.setAttribute(name, value === true ? "" : String(value));
  }
  return node;
}

/** Text goes in as text nodes, never as markup. */
export function el                                       (tag   , attributes             = {}, ...children         ) {
  const node = set(document.createElement(tag), attributes);
  node.append(...there(children));
  return node;
}

export function svg                                      (tag   , attributes             = {}, ...children         ) {
  const node = set(document.createElementNS(SVG, tag), attributes);
  node.append(...there(children));
  return node;
}

export function button(attributes            , onClick            , ...children         ) {
  const node = el("button", { type: "button", ...attributes }, ...children);
  node.addEventListener("click", onClick);
  return node;
}

/** New words in a node. Left alone when they are the same, so nothing is announced twice. */
export function say(node         , ...children         ) {
  const next = node.cloneNode(false)           ;
  next.append(...there(children));
  if (!node.isEqualNode(next)) node.replaceChildren(...next.childNodes);
}

/** Makes `children` the children of a node, moving only what is out of place and keeping the focus. */
export function arrange(node         , children         ) {
  const focused = document.activeElement;
  const wanted = there(children)          ;
  for (const [index, child] of wanted.entries()) if (node.childNodes[index] !== child) node.insertBefore(child, node.childNodes[index] ?? null);
  while (node.childNodes.length > wanted.length) node.lastChild?.remove();
  if (focused !== document.activeElement && focused instanceof HTMLElement && focused.isConnected) focused.focus({ preventScroll: true });
}

/** One row per item. A row stays as long as its key does, and with it focus, drags and transitions. */
export function rows                                (make                               , keyOf                                      = (_, index) => index) {
  let live = new Map            ();
  return (items              , update                                          ) => {
    const next = new Map            ();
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
export function remember   () {
  let from                   = null;
  let value   ;
  return (sources           , work         ) => {
    if (!from || sources.some((source, index) => source !== from?.[index])) value = work();
    from = sources;
    return value;
  };
}

/** Runs `work` once, after whatever is happening now, however often it is asked for meanwhile. */
export function soon(work            ) {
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
