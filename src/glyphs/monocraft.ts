import { z } from "zod";
import fontData from "./monocraft-glyphs.json";

const ASCII_GLYPH_COUNT = 95;
const ASCII_GLYPH = /^[ -~]$/u;
const GLYPH_PATH = /^(?:M-?[0-9]+ -?[0-9]+(?:[HV]-?[0-9]+)*Z)*$/u;
const PATH_COORDINATES = /M-?[0-9]+ -?[0-9]+|[HV]-?[0-9]+/gu;

const glyphSchema = z.object({
  advance: z.int().positive(),
  path: z.string().regex(GLYPH_PATH),
});

const font = z
  .object({
    unitsPerEm: z.int().positive(),
    ascent: z.int().positive(),
    descent: z.int().nonpositive(),
    glyphs: z
      .object({ "?": glyphSchema })
      .catchall(glyphSchema)
      .refine((glyphs) => {
        const characters = Object.keys(glyphs);
        return (
          characters.length === ASCII_GLYPH_COUNT &&
          characters.every((character) => ASCII_GLYPH.test(character))
        );
      }),
  })
  .parse(fontData);

export function renderGlyphs(
  textWithQuestionMarkFallback: string,
  sizePx: number,
  { x = 0, baselineY = 0 }: { x?: number; baselineY?: number } = {},
) {
  const scale = sizePx / font.unitsPerEm;
  let advance = 0;
  let d = "";

  for (const character of textWithQuestionMarkFallback) {
    const glyph = font.glyphs[character] ?? font.glyphs["?"];
    const originX = x + advance * scale;
    d += glyph.path.replaceAll(PATH_COORDINATES, (token) => {
      const [coordinate, y] = token.slice(1).split(" ");
      const value = Number(coordinate) * scale;
      if (y !== undefined) {
        return `M${originX + value} ${baselineY - Number(y) * scale}`;
      }
      return token.startsWith("H")
        ? `H${originX + value}`
        : `V${baselineY - value}`;
    });
    advance += glyph.advance;
  }

  return { d, width: advance * scale };
}
