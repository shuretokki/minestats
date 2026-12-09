import { expect, test } from "bun:test";
import { ok } from "neverthrow";
import {
  parseRenderConfig,
  parseRenderOptions,
  selectCards,
} from "../../../src/cli/render-options";

test("parses help, repeatable card flags, and spaced paths", () => {
  expect(parseRenderOptions(["-h"])).toEqual(ok("help"));
  expect(
    parseRenderOptions([
      "--offline",
      "--out",
      "dist/card previews",
      "--card=repo-stats",
      "--card=profile",
      "--date=2026-07-12T12:00:00Z",
    ])._unsafeUnwrap(),
  ).toMatchObject({
    offline: true,
    out: "dist/card previews",
    card: ["repo-stats", "profile"],
    date: new Date("2026-07-12T12:00:00Z"),
  });
});

test("rejects invalid arguments", () => {
  const cases = [
    ["--unknown"],
    ["profile"],
    ["--config"],
    ["--out= "],
    ["--date=2026-02-30T12:00:00Z"],
    ["--date=2026-07-12T12:00:00"],
    ["--card=profile", "--card=profile"],
  ];
  for (const args of cases) {
    expect(parseRenderOptions(args).isErr()).toBe(true);
  }
});

test("rejects unsupported and invalid config entries", () => {
  const githubLogin = "octocat";
  const error = parseRenderConfig({ githubLogin, cards: ["calendar"] });
  expect(error._unsafeUnwrapErr()).toContain("calendar has no card layout yet");
  expect(parseRenderConfig({ githubLogin, cards: [] }).isErr()).toBe(true);
  const unknown = parseRenderConfig({ githubLogin, cards: ["unknown"] });
  expect(unknown.isErr()).toBe(true);
  const extra = parseRenderConfig({
    githubLogin,
    cards: ["profile"],
    token: true,
  });
  expect(extra.isErr()).toBe(true);
});

test("keeps config order and rejects unconfigured cards", () => {
  const config = parseRenderConfig({
    githubLogin: "octocat",
    cards: ["languages", "profile"],
  })._unsafeUnwrap();
  const configured = config.cards;
  expect(selectCards(configured, undefined)).toEqual(ok(configured));
  const chosen = selectCards(configured, ["profile", "languages"]);
  expect(chosen).toEqual(ok(configured));
  const absent = selectCards(["languages"], ["profile"]);
  expect(absent._unsafeUnwrapErr()).toContain("profile");
});
