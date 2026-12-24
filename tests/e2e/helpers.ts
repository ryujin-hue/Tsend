import { expect, type Page } from "@playwright/test";

export function trackRuntimeErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console: ${msg.text()}`);
  });
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("requestfailed", (req) => {
    const reason = req.failure()?.errorText ?? "";
    // Prefetch / in-flight requests aborted by navigation are not failures.
    if (reason.includes("ERR_ABORTED")) return;
    errors.push(`requestfailed: ${req.method()} ${req.url()} ${reason}`);
  });
  page.on("response", (res) => {
    if (res.status() >= 400) errors.push(`response ${res.status()}: ${res.url()}`);
  });
  return errors;
}

export async function expectNoRuntimeErrors(errors: string[]) {
  expect(errors, `Runtime errors:\n${errors.join("\n")}`).toEqual([]);
}

/** Intercept the Telegram proxy and return deterministic successful responses. */
export async function mockTelegram(page: Page) {
  await page.route("**/api/telegram/**", async (route) => {
    const url = new URL(route.request().url());
    const method = url.pathname.split("/").filter(Boolean).pop() ?? "";
    let result: unknown = true;
    if (method === "getMe") {
      result = { id: 1, is_bot: true, username: "test_bot", first_name: "Test Bot" };
    } else if (method === "getUpdates") {
      result = [];
    } else if (method === "sendMediaGroup") {
      result = [{ message_id: 101 }];
    } else if (["sendPhoto", "sendVideo", "sendDocument", "sendMessage"].includes(method)) {
      result = { message_id: 101 };
    } else if (method === "createForumTopic") {
      result = { message_thread_id: 77, name: "Topic" };
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, result }),
    });
  });
}

export const TEST_TOKEN = "123456789:AAHabcdefghijklmnopqrstuvwxyz123456";

export async function uploadSampleImage(page: Page, file = "sample.png") {
  await page.goto("/upload/");
  const fileInput = page.locator('input[type="file"]:not([webkitdirectory])');
  await fileInput.setInputFiles(`tests/fixtures/${file}`);
  await expect(page.getByRole("button", { name: /Simpan \(1\)/ })).toBeVisible();
  await page.getByRole("button", { name: /Simpan \(1\)/ }).click();
  await expect(page.getByText(/berjaya disimpan dalam pelayar anda/)).toBeVisible({ timeout: 15_000 });
}

export async function addGroupViaUi(page: Page, title: string, chatId: string) {
  await page.goto("/groups/");
  await page.getByRole("button", { name: /Tambah Group/ }).click();
  await page.getByLabel("Nama Group / Channel").fill(title);
  await page.getByLabel("Chat ID").fill(chatId);
  await page.getByRole("button", { name: "Simpan Group" }).click();
  await expect(page.getByText("Group disimpan")).toBeVisible();
  await expect(page.getByText(title)).toBeVisible();
}

export async function saveTokenViaUi(page: Page) {
  await page.goto("/settings/");
  await page.locator("#bot-token-input").fill(TEST_TOKEN);
  await page.getByRole("button", { name: "Simpan & Semak" }).click();
  await expect(page.getByText(/Berjaya disambungkan ke @test_bot/)).toBeVisible();
}
