// Just enough of `document` to run src/ui while building, and print what it made as HTML.
const VOID = new Set(["br", "input"]);
const safe = (text: string) => text.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);

class Printed {
  tag: string;
  data: string;
  value = "";
  checked = false;
  childNodes: Printed[] = [];
  private attributes = new Map<string, string>();

  constructor(tag: string, data = "") {
    this.tag = tag;
    this.data = data;
  }
  append(...children: (Printed | string)[]) {
    this.childNodes.push(...children.map((child) => (typeof child === "string" ? new Printed("", child) : child)));
  }
  replaceChildren(...children: Printed[]) {
    this.childNodes = children;
  }
  insertBefore(child: Printed, next: Printed | null) {
    this.childNodes = this.childNodes.filter((other) => other !== child);
    this.childNodes.splice(next ? this.childNodes.indexOf(next) : this.childNodes.length, 0, child);
  }
  getAttribute(name: string) {
    return this.attributes.get(name) ?? null;
  }
  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }
  removeAttribute(name: string) {
    this.attributes.delete(name);
  }
  cloneNode() {
    return new Printed(this.tag);
  }
  isEqualNode() {
    return false;
  }
  addEventListener() {}
  toString(): string {
    const { tag, value } = this;
    if (!tag) return safe(this.data);
    if (this.checked) this.attributes.set("checked", "");
    if (tag === "select") for (const option of this.childNodes) if (option.getAttribute("value") === value) option.setAttribute("selected", "");
    if (value && tag === "input") this.attributes.set("value", value);
    const open = `<${tag}${[...this.attributes].map(([name, text]) => (text ? ` ${name}="${safe(text)}"` : ` ${name}`)).join("")}>`;
    // HTML drops a line break right after <textarea>, so one is given to be dropped.
    const inside = tag === "textarea" ? `\n${safe(value)}` : this.childNodes.join("");
    return VOID.has(tag) ? open : `${open}${inside}</${tag}>`;
  }
}

Object.assign(globalThis, {
  document: {
    activeElement: null,
    createElement: (tag: string) => new Printed(tag),
    createElementNS: (_: string, tag: string) => new Printed(tag),
    createTextNode: (text: string) => new Printed("", text),
  },
  HTMLElement: Printed,
});
