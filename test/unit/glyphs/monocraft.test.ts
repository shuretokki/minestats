import { expect, test } from "bun:test";
import { renderGlyphs } from "../../../src/glyphs/monocraft";
import { buildSvg, svgElement } from "../../../src/svg/builder";

const SIZE_PX = 18;

test("places a capital above the requested baseline", () => {
  expect(renderGlyphs("A", SIZE_PX, { x: 4, baselineY: 20 })).toEqual({
    d: "M6 10H12V8H6V6H12V8H14V20H12V12H6V20H4V8H6Z",
    width: 12,
  });
});

test("renders a digit and keeps a descender below the baseline", () => {
  expect(renderGlyphs("1", SIZE_PX).d).toBe(
    "M0 0V-2H4V-10H2V-12H4V-14H6V-2H10V0Z",
  );
  expect(renderGlyphs("_", SIZE_PX, { baselineY: 20 }).d).toBe(
    "M0 22V20H10V22Z",
  );
});

test("advances spaces and replaces unsupported characters with question marks", () => {
  expect(renderGlyphs(" ", SIZE_PX)).toEqual({ d: "", width: 12 });
  expect(renderGlyphs("é🙂\n", SIZE_PX)).toEqual(renderGlyphs("???", SIZE_PX));
  expect(renderGlyphs("", SIZE_PX)).toEqual({ d: "", width: 0 });
});

test("scales the sum of advances and combines the outlines in one path", () => {
  const size = 15;
  const capital = renderGlyphs("A", size);
  const digit = renderGlyphs("1", size, { x: 20 });
  const text = renderGlyphs("A 1", size);

  expect(text).toEqual({
    d: capital.d + digit.d,
    width: (3 * 720 * size) / 1080,
  });
  expect(buildSvg({}, [svgElement("path", { d: text.d })]).isOk()).toBe(true);
});

test("renders all printable ASCII glyphs with the allowed path commands", () => {
  for (let code = 33; code <= 126; code += 1) {
    const { d, width } = renderGlyphs(String.fromCharCode(code), SIZE_PX);
    expect(d).toMatch(/^(?:M-?[0-9]+ -?[0-9]+(?:[HV]-?[0-9]+)*Z)+$/u);
    expect(width).toBe(12);
  }
});
