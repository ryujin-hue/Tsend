import { test, expect } from "@playwright/test";
import { expectNoRuntimeErrors, trackRuntimeErrors } from "./helpers";

const routes: Array<[string, string]> = [
  ["/", "Selamat datang ke Tsend"],
  ["/upload/", "Muat Naik Media"],
  ["/gallery/", "Gallery"],
  ["/send/", "Hantar ke Group"],
  ["/zip-studio/", "ZIP Studio"],
  ["/arcade/", "Arcade Center"],
  ["/groups/", "Groups & Channels"],
  ["/history/", "Sejarah Penghantaran"],
  ["/settings/", "Tetapan"],
];

test.describe("Navigasi teras", () => {
  test("semua halaman utama dimuatkan tanpa ralat konsol atau rangkaian", async ({ page }) => {
    const errors = trackRuntimeErrors(page);
    for (const [path, heading] of routes) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    }
    await expectNoRuntimeErrors(errors);
  });

  test("sidebar menavigasi antara halaman dan menanda halaman aktif", async ({ page }) => {
    const errors = trackRuntimeErrors(page);
    await page.goto("/");
    const sidebar = page.locator("aside");
    await sidebar.getByRole("link", { name: "Galeri" }).click();
    await expect(page).toHaveURL(/\/gallery\/$/);
    await expect(page.getByRole("heading", { level: 1, name: "Gallery" })).toBeVisible();
    await expect(sidebar.locator('a[aria-current="page"]')).toContainText("Galeri");

    await sidebar.getByRole("link", { name: "Tetapan" }).click();
    await expect(page).toHaveURL(/\/settings\/$/);
    await expect(sidebar.locator('a[aria-current="page"]')).toContainText("Tetapan");
    await expectNoRuntimeErrors(errors);
  });

  test("halaman 404 memaparkan mesej mesra", async ({ page }) => {
    const response = await page.goto("/halaman-yang-tidak-wujud/");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Halaman Tidak Ditemui" })).toBeVisible();
    await page.getByRole("link", { name: "Laman Utama" }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});
