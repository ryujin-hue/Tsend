import { test, expect } from "@playwright/test";

const viewports = [
  { name: "mobile-kecil", width: 320, height: 720 },
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1280, height: 800 },
];

const pages = ["/", "/upload/", "/send/", "/gallery/", "/groups/", "/settings/"];

for (const viewport of viewports) {
  test(`tiada limpahan mendatar pada ${viewport.name} (${viewport.width}px)`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    for (const path of pages) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Limpahan mendatar pada ${path}`).toBeLessThanOrEqual(1);
    }
  });
}

test("navigasi bawah mudah alih dan sheet Lagi berfungsi", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await expect(page.locator("aside")).toBeHidden();
  const bottomNav = page.getByRole("navigation", { name: "Navigasi mudah alih" });
  await expect(bottomNav).toBeVisible();
  await expect(bottomNav.locator('a[aria-current="page"]')).toContainText("Utama");

  await page.getByRole("button", { name: "Buka menu Lagi" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("radiogroup", { name: "Pilih tema paparan" })).toBeVisible();
  await sheet.getByRole("link", { name: "Galeri" }).click();
  await expect(page).toHaveURL(/\/gallery\/$/);
  await expect(page.getByRole("heading", { level: 1, name: "Gallery" })).toBeVisible();

  await bottomNav.getByRole("link", { name: "Hantar" }).click();
  await expect(page).toHaveURL(/\/send\/$/);
  await expect(bottomNav.locator('a[aria-current="page"]')).toContainText("Hantar");
});

test("desktop menunjukkan sidebar dan menyembunyikan navigasi bawah", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await expect(page.locator("aside")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Navigasi mudah alih" })).toBeHidden();
});
