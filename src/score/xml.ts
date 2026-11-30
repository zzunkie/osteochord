/**
 * Small DOM helpers shared by the MusicXML reader and the exporter.
 *
 * Uses only DOM Level 2 calls (`childNodes`, `getAttribute`, `tagName`), so it
 * works with the browser DOM and with jsdom in tests.
 */

import { ParseError } from './parseError.ts';

/** Parses an XML string. Throws ParseError when the text is not well-formed XML. */
export function parseXml(xml: string): Document {
  const text = xml.replace(/^\uFEFF/, '').trim();
  if (text === '') throw new ParseError('This file is empty.');
  if (typeof DOMParser === 'undefined') {
    throw new ParseError('This browser cannot read XML files.');
  }
  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(text, 'application/xml');
  } catch (err) {
    throw new ParseError(`This file is not valid XML: ${err instanceof Error ? err.message : String(err)}`);
  }
  const problem = doc.getElementsByTagName('parsererror')[0];
  if (problem) {
    const detail = (problem.textContent ?? '').trim().split('\n')[0] ?? '';
    throw new ParseError(`This file is not valid XML${detail ? `: ${detail}` : '.'}`);
  }
  return doc;
}

/** Child elements of a node, in document order. */
export function elementChildren(node: Node): Element[] {
  const out: Element[] = [];
  for (let n = node.firstChild; n; n = n.nextSibling) {
    if (n.nodeType === 1) out.push(n as Element);
  }
  return out;
}

/** First child element with this tag name, or null. */
export function child(node: Node, name: string): Element | null {
  for (let n = node.firstChild; n; n = n.nextSibling) {
    if (n.nodeType === 1 && (n as Element).tagName === name) return n as Element;
  }
  return null;
}

/** Trimmed text of the first child element with this tag name, or null. */
export function childText(node: Node, name: string): string | null {
  const el = child(node, name);
  return el ? (el.textContent ?? '').trim() : null;
}

/** The nearest preceding sibling that is an element, or null. */
export function previousElement(el: Element): Element | null {
  for (let n = el.previousSibling; n; n = n.previousSibling) {
    if (n.nodeType === 1) return n as Element;
  }
  return null;
}

/** The nearest following sibling that is an element, or null. */
export function nextElement(el: Element): Element | null {
  for (let n = el.nextSibling; n; n = n.nextSibling) {
    if (n.nodeType === 1) return n as Element;
  }
  return null;
}
