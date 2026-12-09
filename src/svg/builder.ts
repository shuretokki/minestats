import Builder from "fast-xml-builder";
import { err, ok } from "neverthrow";
import type { Result } from "neverthrow";

export const MAX_CARD_SVG_ELEMENTS = 256;
export const MAX_CARD_SVG_BYTES = 64 * 1024;

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const ATTRIBUTE_PREFIX = "@_";
const INVALID_XML_CHARACTER =
  /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u;
const LOCAL_PAINT_REFERENCE = /^url\(#[a-z0-9_-]+\)$/iu;
const URL_OR_CSS_ESCAPE =
  /(?:url|src)\s*\(|\\|\/\*|^\s*(?:[a-z][\w+.-]*:|\/\/)/iu;

const svgTags = {
  svg: true,
  g: true,
  rect: true,
  circle: true,
  path: true,
  text: true,
  tspan: true,
  defs: true,
  linearGradient: true,
  stop: true,
  title: true,
};

const svgAttributes = {
  x: true,
  y: true,
  width: true,
  height: true,
  rx: true,
  r: true,
  cx: true,
  cy: true,
  d: true,
  fill: true,
  stroke: true,
  "stroke-width": true,
  opacity: true,
  transform: true,
  viewBox: true,
  xmlns: true,
  "font-size": true,
  "text-anchor": true,
  id: true,
  class: true,
  offset: true,
};

type SvgTag = keyof typeof svgTags;
type SvgAttributes = Readonly<
  Partial<Record<keyof typeof svgAttributes, string | number>>
>;
export type SvgChild = SvgElement | string;

interface SvgElement {
  readonly tag: SvgTag;
  readonly attributes: SvgAttributes;
  readonly children: ReadonlyArray<SvgChild>;
}

export type SvgError =
  | { readonly kind: "unknown-tag"; readonly name: string }
  | { readonly kind: "unknown-attribute"; readonly name: string }
  | {
      readonly kind: "invalid-character";
      readonly location: "text" | "attribute";
    }
  | { readonly kind: "element-limit"; readonly maxElements: number }
  | { readonly kind: "size-limit"; readonly maxBytes: number }
  | { readonly kind: "unsafe-url"; readonly name: string };

type XmlAttributes = Partial<
  Record<`${typeof ATTRIBUTE_PREFIX}${string}`, string>
>;
type XmlElement = Partial<Record<SvgTag, Array<XmlNode>>> & {
  readonly ":@": XmlAttributes;
};
type XmlNode = XmlElement | { readonly "#text": string };

const xmlBuilder = new Builder({
  ignoreAttributes: false,
  attributeNamePrefix: ATTRIBUTE_PREFIX,
  format: false,
  suppressBooleanAttributes: false,
  processEntities: true,
  preserveOrder: true,
  maxNestedTags: MAX_CARD_SVG_ELEMENTS,
});

export function svgElement(
  tag: SvgTag,
  attributes: SvgAttributes = {},
  children: ReadonlyArray<SvgChild> = [],
): SvgElement {
  return { tag, attributes, children };
}

export function buildSvg(
  attributes: SvgAttributes = {},
  children: ReadonlyArray<SvgChild> = [],
): Result<string, SvgError> {
  const root = svgElement(
    "svg",
    { xmlns: SVG_NAMESPACE, ...attributes },
    children,
  );
  const encoded = encodeNode(root, { elements: 0 });
  if (encoded.isErr()) {
    return err(encoded.error);
  }

  const svg = xmlBuilder.build([encoded.value]);
  if (new TextEncoder().encode(svg).byteLength > MAX_CARD_SVG_BYTES) {
    return err({ kind: "size-limit", maxBytes: MAX_CARD_SVG_BYTES });
  }
  return ok(svg);
}

function encodeNode(
  node: SvgChild,
  count: { elements: number },
): Result<XmlNode, SvgError> {
  if (typeof node === "string") {
    return INVALID_XML_CHARACTER.test(node)
      ? err({ kind: "invalid-character", location: "text" })
      : ok({ "#text": node });
  }

  const { tag, attributes, children } = node;
  if (!Object.hasOwn(svgTags, tag)) {
    return err({ kind: "unknown-tag", name: tag });
  }
  if (count.elements >= MAX_CARD_SVG_ELEMENTS) {
    return err({ kind: "element-limit", maxElements: MAX_CARD_SVG_ELEMENTS });
  }
  count.elements += 1;

  const encodedAttributes = encodeAttributes(attributes);
  if (encodedAttributes.isErr()) {
    return err(encodedAttributes.error);
  }

  const content: Array<XmlNode> = [];
  for (const child of children) {
    const encoded = encodeNode(child, count);
    if (encoded.isErr()) {
      return err(encoded.error);
    }
    content.push(encoded.value);
  }
  const element: XmlElement = { ":@": encodedAttributes.value };
  element[tag] = content;
  return ok(element);
}

function encodeAttributes(
  attributes: SvgAttributes,
): Result<XmlAttributes, SvgError> {
  const encoded: XmlAttributes = {};
  for (const [name, rawValue] of Object.entries<string | number>(attributes)) {
    if (name === "href" || name === "xlink:href") {
      return err({ kind: "unsafe-url", name });
    }
    if (!Object.hasOwn(svgAttributes, name)) {
      return err({ kind: "unknown-attribute", name });
    }

    const value = String(rawValue);
    if (INVALID_XML_CHARACTER.test(value)) {
      return err({ kind: "invalid-character", location: "attribute" });
    }
    if (hasUnsafeReference(name, value)) {
      return err({ kind: "unsafe-url", name });
    }
    encoded[`${ATTRIBUTE_PREFIX}${name}`] = value;
  }
  return ok(encoded);
}

function hasUnsafeReference(name: string, value: string): boolean {
  if (name === "xmlns") {
    return value !== SVG_NAMESPACE;
  }
  return (
    (name === "fill" || name === "stroke") &&
    URL_OR_CSS_ESCAPE.test(value) &&
    !LOCAL_PAINT_REFERENCE.test(value.trim())
  );
}
