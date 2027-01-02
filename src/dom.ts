// Checked DOM query helpers.

type ElementConstructor<T extends Element> = abstract new (
  ...args: never[]
) => T;

export function bySelector<T extends Element>(
  selector: string,
  Constructor: ElementConstructor<T>,
  root: ParentNode = document,
): T {
  const element = root.querySelector(selector);
  if (!(element instanceof Constructor)) {
    throw new Error(`Expected ${Constructor.name} matching "${selector}"`);
  }
  return element;
}

export function allBySelector<T extends Element>(
  selector: string,
  Constructor: ElementConstructor<T>,
  root: ParentNode = document,
): T[] {
  const elements: T[] = [];
  for (const element of root.querySelectorAll(selector)) {
    if (!(element instanceof Constructor)) {
      throw new Error(`Expected ${Constructor.name} matching "${selector}"`);
    }
    elements.push(element);
  }
  return elements;
}

export function requireDataset(element: HTMLElement, key: string): string {
  const value = element.dataset[key];
  if (value === undefined || value === "") {
    throw new Error(
      `Missing data-${key} attribute on <${element.tagName.toLowerCase()}>`,
    );
  }
  return value;
}
