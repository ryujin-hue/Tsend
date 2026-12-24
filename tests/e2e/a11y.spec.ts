import { test, expect } from "@playwright/test";

test.describe("Aksesibiliti", () => {
  test("skip link, aria-current, dan fokus papan kekunci", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/gallery/");

    const aside = page.locator("aside");
    await expect(aside.locator('a[aria-current="page"]')).toContainText("Galeri");

    const skip = page.getByRole("link", { name: "Langkau ke kandungan utama" });
    await skip.focus();
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main-content$/);
    await expect(page.locator("#main-content")).toBeVisible();

    const toggle = page.getByTestId("theme-toggle");
    await toggle.focus();
    await expect(toggle).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.keyboard.press("Space");
    await expect(page.locator("html")).not.toHaveClass(/dark/);
  });

  test("label borang dan kawalan utama mempunyai nama yang boleh diakses", async ({ page }) => {
    await page.goto("/settings/");
    await expect(page.getByLabel(/Bot API Token/)).toBeVisible();
    await expect(page.getByLabel("Telegram ID Anda (pilihan)")).toBeVisible();
    await expect(page.getByRole("radiogroup", { name: "Pilih tema paparan" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Tukar ke mod gelap" })).toBeVisible();

    await page.goto("/groups/");
    await page.getByRole("button", { name: /Tambah Group/ }).click();
    await expect(page.getByLabel("Nama Group / Channel")).toBeVisible();
    await expect(page.getByLabel("Chat ID")).toBeVisible();
  });

  test("dropzone muat naik boleh digunakan dengan papan kekunci", async ({ page }) => {
    await page.goto("/upload/");
    const dropzone = page.getByRole("button", {
      name: /Seret dan lepas fail di sini/,
    });
    await expect(dropzone).toBeVisible();
    await dropzone.focus();
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.keyboard.press("Enter"),
    ]);
    expect(chooser).toBeTruthy();
  });
});
