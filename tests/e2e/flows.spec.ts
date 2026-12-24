import { test, expect } from "@playwright/test";
import {
  addGroupViaUi,
  expectNoRuntimeErrors,
  mockTelegram,
  saveTokenViaUi,
  TEST_TOKEN,
  trackRuntimeErrors,
  uploadSampleImage,
} from "./helpers";

test.describe("Aliran teras pengguna", () => {
  test("muat naik, tambah group, sambung bot, hantar dan rekod sejarah", async ({ page }) => {
    const errors = trackRuntimeErrors(page);
    await mockTelegram(page);

    await uploadSampleImage(page, "sample.png");
    await addGroupViaUi(page, "Kumpulan Ujian", "-1001234567890");
    await saveTokenViaUi(page);

    await page.goto("/send/");
    await page.locator('button:has(img[alt="sample.png"])').click();
    await page.locator('button:has-text("Kumpulan Ujian")').click();
    const desktopSend = page.locator("button:visible", { hasText: "Hantar Sekarang" }).first();
    await expect(desktopSend).toBeEnabled();

    await desktopSend.click();
    await expect(page.getByText(/Selesai: 1 berjaya dihantar/)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("dialog").getByText("Penghantaran selesai")).toBeVisible();
    await page.getByRole("button", { name: "Tutup" }).click();

    await page.goto("/history/");
    await expect(page.getByText("Tiada rekod sejarah")).toHaveCount(0);
    await page.getByRole("button", { name: "Butiran" }).first().click();
    const details = page.getByRole("dialog");
    await expect(details.getByText("sample.png").first()).toBeVisible();
    await expect(details.getByText(/Ke Kumpulan Ujian/)).toBeVisible();
    await expect(details.getByText("sent", { exact: true })).toBeVisible();
    await expectNoRuntimeErrors(errors);
  });

  test("borang group: pengesahan, tambah, cari dan padam", async ({ page }) => {
    const errors = trackRuntimeErrors(page);
    await page.goto("/groups/");

    await page.getByRole("button", { name: /Tambah Group/ }).click();
    await page.getByRole("button", { name: "Simpan Group" }).click();
    await expect(page.getByText("Sila isi nama dan Chat ID")).toBeVisible();

    await page.getByLabel("Nama Group / Channel").fill("Saluran Promo");
    await page.getByLabel("Chat ID").fill("-1009999999999");
    await page.getByRole("button", { name: /channel/i }).click();
    await page.getByRole("button", { name: "Simpan Group" }).click();
    await expect(page.getByText("Group disimpan")).toBeVisible();
    await expect(page.getByText("Saluran Promo")).toBeVisible();

    const search = page.getByPlaceholder("Cari nama group atau Chat ID...");
    await search.fill("tidak-wujud");
    await expect(page.getByText("Belum ada group")).toBeVisible();
    await search.fill("");

    await page.getByRole("button", { name: "Padam Saluran Promo" }).click();
    await page.getByRole("button", { name: "Padam group" }).click();
    await expect(page.getByText("Group dipadam")).toBeVisible();
    await expect(page.getByText("Saluran Promo")).toHaveCount(0);
    await expect(page.getByText("Belum ada group")).toBeVisible();
    await expectNoRuntimeErrors(errors);
  });

  test("settings: simpan token, matikan mod album, padam token dan eksport sandaran", async ({ page }) => {
    const errors = trackRuntimeErrors(page);
    await mockTelegram(page);
    await page.goto("/settings/");

    await page.locator("#bot-token-input").fill(TEST_TOKEN);
    await page.getByRole("button", { name: "Simpan & Semak" }).click();
    await expect(page.getByText(/Berjaya disambungkan ke @test_bot/)).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("tsend_bot_token"))).toBe(TEST_TOKEN);

    await page.getByRole("switch", { name: "Mod Album secara lalai" }).click();
    await page.getByRole("button", { name: "Simpan Tetapan Lalai" }).click();
    await expect(page.getByText("Tetapan penghantaran disimpan")).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Eksport Sandaran (.json)" }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^tsend-workspace-backup-.*\.json$/);

    await page.getByRole("button", { name: "Padam", exact: true }).click();
    await expect(page.getByText("Bot token dipadam dari pelayar ini")).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("tsend_bot_token"))).toBeNull();
    await expectNoRuntimeErrors(errors);
  });

  test("settings: kesan chat automatik menggunakan token bot", async ({ page }) => {
    const errors = trackRuntimeErrors(page);
    await mockTelegram(page);
    await page.goto("/settings/");
    await page.locator("#bot-token-input").fill(TEST_TOKEN);
    await page.getByRole("button", { name: "Simpan & Semak" }).click();
    await expect(page.getByText(/Berjaya disambungkan/)).toBeVisible();

    await page.goto("/groups/");
    await page.getByRole("button", { name: /Tambah Group/ }).click();
    await page.getByRole("tab", { name: "Kesan Automatik" }).click();
    await page.getByRole("button", { name: "Imbas Chat Terkini" }).click();
    await expect(page.getByText(/Tiada interaksi terkini/)).toBeVisible();
    await expectNoRuntimeErrors(errors);
  });
});
