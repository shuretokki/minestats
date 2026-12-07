import { expect, test } from "@playwright/test";
import { parseLabel } from "../../src/index";

test("displays the parsed label", async ({ page }) => {
  await page.setContent("<h1>Example</h1>");
  const label = parseLabel(" Example ").unwrapOr("");
  await expect(
    page.getByRole("heading", { name: label, exact: true }),
  ).toBeVisible();
});
