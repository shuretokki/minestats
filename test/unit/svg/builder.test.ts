import { expect, test } from "bun:test";
import { err, ok } from "neverthrow";
import {
  buildSvg,
  MAX_CARD_SVG_BYTES,
  MAX_CARD_SVG_ELEMENTS,
  svgElement,
} from "../../../src/svg/builder";
import type { SvgChild, SvgError } from "../../../src/svg/builder";

const SVG_START = '<svg xmlns="http://www.w3.org/2000/svg">';

test("escapes XML syntax and entity-like input in text and attributes", () => {
  const value = `<>&"' ]]> &bogus;`;
  const escaped = "&lt;&gt;&amp;&quot;&apos; ]]&gt; &amp;bogus;";

  expect(buildSvg({}, [svgElement("text", { class: value }, [value])])).toEqual(
    ok(`${SVG_START}<text class="${escaped}">${escaped}</text></svg>`),
  );
});

test("treats markup in text and attribute values as data", () => {
  const children = [
    svgElement("text", { id: '" onload="alert(1)' }, ["</text><script>"]),
  ];

  expect(buildSvg({}, children)).toEqual(
    ok(
      `${SVG_START}<text id="&quot; onload=&quot;alert(1)">&lt;/text&gt;&lt;script&gt;</text></svg>`,
    ),
  );
});

test("returns an error for a tag outside the allowlist", () => {
  const child = Object.assign(svgElement("g"), { tag: "script" });

  expect(buildSvg({}, [child])).toEqual(
    err({ kind: "unknown-tag", name: "script" }),
  );
});

test("returns an error for an attribute outside the allowlist", () => {
  const attributes = { id: "profile", onload: "alert(1)" };

  expect(buildSvg({}, [svgElement("g", attributes)])).toEqual(
    err({ kind: "unknown-attribute", name: "onload" }),
  );
});

test.each(["href", "xlink:href"])("rejects the link attribute %s", (name) => {
  const attributes = { id: "profile", [name]: "https://example.com" };

  expect(buildSvg({}, [svgElement("g", attributes)])).toEqual(
    err({ kind: "unsafe-url", name }),
  );
});

test.each([
  "url(https://example.com/paint.svg#accent)",
  "URL(//example.com/paint.svg#accent)",
  String.raw`u\72 l(//example.com/paint.svg#accent)`,
])("rejects an unsafe paint reference %s", (fill) => {
  expect(buildSvg({}, [svgElement("rect", { fill })])).toEqual(
    err({ kind: "unsafe-url", name: "fill" }),
  );
});

test("rejects an alternate namespace", () => {
  expect(buildSvg({ xmlns: "https://example.com" })).toEqual(
    err({ kind: "unsafe-url", name: "xmlns" }),
  );
});

test.each(["\u0000", "\u000B", "\uD800", "\uFFFF"])(
  "rejects invalid XML characters in text and attributes",
  (value) => {
    expect(buildSvg({}, [svgElement("title", {}, [value])])).toEqual(
      err({ kind: "invalid-character", location: "text" }),
    );
    expect(buildSvg({ id: value })).toEqual(
      err({ kind: "invalid-character", location: "attribute" }),
    );
  },
);

test("counts the root and all defs descendants toward the limit", () => {
  const stop = svgElement("stop");
  const stops = Array.from({ length: MAX_CARD_SVG_ELEMENTS - 3 }, () => stop);
  const atLimit = svgElement("defs", {}, [
    svgElement("linearGradient", {}, stops),
  ]);
  const overLimit = svgElement("defs", {}, [
    svgElement("linearGradient", {}, [...stops, stop]),
  ]);

  expect(buildSvg({}, [atLimit]).isOk()).toBe(true);
  expect(buildSvg({}, [overLimit])).toEqual(
    err({ kind: "element-limit", maxElements: MAX_CARD_SVG_ELEMENTS }),
  );
});

test("supports nesting up to the element limit", () => {
  let child: SvgChild = "deepest";
  for (let elements = 1; elements < MAX_CARD_SVG_ELEMENTS; elements += 1) {
    child = svgElement("g", {}, [child]);
  }

  expect(buildSvg({}, [child]).isOk()).toBe(true);
});

test("checks the UTF-8 byte limit after escaping", () => {
  const encoder = new TextEncoder();
  const overhead = encoder.encode(`${SVG_START}<text>é&amp;</text></svg>`);
  const padding = "x".repeat(MAX_CARD_SVG_BYTES - overhead.byteLength);
  const atLimit = buildSvg({}, [svgElement("text", {}, [`${padding}é&`])]);
  const overLimit = buildSvg({}, [svgElement("text", {}, [`${padding}é&x`])]);
  const sizeLimit: SvgError = {
    kind: "size-limit",
    maxBytes: MAX_CARD_SVG_BYTES,
  };

  expect(atLimit.map((svg) => encoder.encode(svg).byteLength)).toEqual(
    ok(MAX_CARD_SVG_BYTES),
  );
  expect(overLimit).toEqual(err(sizeLimit));
});

test("renders local gradients and mixed content deterministically", () => {
  const children = [
    svgElement("defs", {}, [svgElement("linearGradient", { id: "accent" })]),
    svgElement("rect", { width: 10, fill: "url(#accent)" }),
    svgElement("text", {}, ["a", svgElement("tspan", {}, ["b"]), "c"]),
  ];
  const first = buildSvg({}, children);

  expect(first).toEqual(
    ok(
      `${SVG_START}<defs><linearGradient id="accent"></linearGradient></defs><rect width="10" fill="url(#accent)"></rect><text>a<tspan>b</tspan>c</text></svg>`,
    ),
  );
  expect(buildSvg({}, children)).toEqual(first);
});
