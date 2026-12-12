import { test, expect } from "@playwright/test";

test("create, copy, download QR, retain history and delete on mobile", async ({
  page,
  context,
}) => {
  const alias = "browser-" + Date.now();
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("http://localhost:5173");
  for (const width of [1280, 768, 375]) {
    await page.setViewportSize({ width, height: 850 });
    await expect(page.getByLabel("Destination URL")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (width === 1280 && process.env.CAPTURE_SCREENS)
      await page.screenshot({ path: "docs/desktop.png", fullPage: true });
  }
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await page
    .getByLabel("Destination URL")
    .fill("https://example.org/portfolio");
  await page.getByRole("button", { name: "Link options" }).click();
  await page.getByLabel("Custom alias").fill(alias);
  await page.getByLabel("Expiration").selectOption("7");
  await page.getByRole("button", { name: "Shorten URL" }).click();
  await expect(page.getByText("Link created")).toBeVisible();
  await page
    .locator(".result")
    .getByRole("button", { name: /Copy http/ })
    .click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    alias,
  );
  await page.getByRole("button", { name: "QR code" }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download PNG" }).click();
  expect((await downloading).suggestedFilename()).toBe(alias + ".png");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Switch to light mode" }),
  ).toBeVisible();
  await expect(page.getByText("https://example.org/portfolio")).toBeVisible();
  if (process.env.CAPTURE_SCREENS)
    await page.screenshot({ path: "docs/mobile-dark.png", fullPage: true });
  await page.getByRole("button", { name: "Delete " + alias }).click();
  await page.getByRole("button", { name: "Delete link", exact: true }).click();
  await expect(page.getByText("No links yet")).toBeVisible();
});
