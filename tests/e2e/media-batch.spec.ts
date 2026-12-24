import { test, expect, type Page, type Route } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  addGroupViaUi,
  expectNoRuntimeErrors,
  saveTokenViaUi,
  trackRuntimeErrors,
} from "./helpers";

const FIXTURE_FILES = ["sample.png", "second.png", "third.png", "clip-a.mp4", "clip-b.mp4"];
const UUID_FILE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(png|jpg|mp4|webm|mov|gif|webp)$/i;
const SAMPLE_PNG = readFileSync(resolve("tests/fixtures/sample.png"));

/** Telegram mock that delays media calls and records how many run at once. */
async function mockTelegramConcurrent(page: Page) {
  let inFlight = 0;
  let maxInFlight = 0;
  const calls: string[] = [];

  await page.route("**/api/telegram/**", async (route: Route) => {
    const url = new URL(route.request().url());
    const method = url.pathname.split("/").filter(Boolean).pop() ?? "";
    let result: unknown = true;

    if (method === "getMe") {
      result = { id: 1, is_bot: true, username: "test_bot", first_name: "Test Bot" };
    } else if (method === "getUpdates") {
      result = [];
    } else if (["sendPhoto", "sendVideo", "sendDocument", "sendMediaGroup"].includes(method)) {
      calls.push(method);
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((done) => setTimeout(done, 300));
      inFlight -= 1;
      result = method === "sendMediaGroup" ? [{ message_id: 101 }] : { message_id: 101 };
    } else if (method === "sendMessage") {
      result = { message_id: 1 };
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, result }),
    });
  });

  return { calls, getMaxInFlight: () => maxInFlight };
}

async function readStoredMedia(page: Page) {
  return page.evaluate(
    async () =>
      await new Promise<Array<Record<string, unknown>>>((resolveRecords, rejectRecords) => {
        const req = indexedDB.open("tsend_media_db", 1);
        req.onerror = () => rejectRecords(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("images", "readonly");
          const all = tx.objectStore("images").getAll();
          all.onsuccess = () => {
            db.close();
            resolveRecords(
              (all.result as Array<Record<string, unknown>>).map((record) => ({
                id: record.id,
                batchId: record.batchId,
                safeFileName: record.safeFileName,
                originalName: record.originalName,
                fileName: record.fileName,
                fileType: record.fileType,
                mimeType: record.mimeType,
                fileSize: record.fileSize,
                width: record.width,
                height: record.height,
                duration: record.duration,
                createdAt: record.createdAt,
                expiresAt: record.expiresAt,
              }))
            );
          };
          all.onerror = () => rejectRecords(all.error);
        };
      })
  );
}

test.describe("Muatan media serentak & keselamatan", () => {
  test("muat naik dan hantar 3 gambar + 2 video secara serentak dengan data batch lengkap", async ({ page }) => {
    test.setTimeout(90_000);
    const errors = trackRuntimeErrors(page);
    const telegram = await mockTelegramConcurrent(page);

    await page.goto("/upload/");
    const fileInput = page.locator('input[type="file"]:not([webkitdirectory])');
    await fileInput.setInputFiles(FIXTURE_FILES.map((name) => resolve("tests/fixtures", name)));
    await expect(page.getByRole("button", { name: /Simpan \(5\)/ })).toBeVisible();
    await page.getByRole("button", { name: /Simpan \(5\)/ }).click();
    await expect(page.getByText(/5 fail media berjaya disimpan dalam pelayar anda/)).toBeVisible({ timeout: 25_000 });
    await expect(page.getByText("Disimpan", { exact: true })).toHaveCount(5);

    // Stored records use the upgraded data model.
    const records = await readStoredMedia(page);
    expect(records).toHaveLength(5);
    expect(new Set(records.map((r) => r.originalName))).toEqual(new Set(FIXTURE_FILES));
    const batchIds = new Set(records.map((r) => r.batchId));
    expect(batchIds.size).toBe(1);
    for (const record of records) {
      expect(record.safeFileName).toMatch(UUID_FILE);
      expect(record.fileName).toBe(record.originalName);
      expect(new Date(String(record.expiresAt)).getTime()).toBeGreaterThan(new Date(String(record.createdAt)).getTime());
      expect(["image", "video"]).toContain(record.fileType);
    }
    const imageRecords = records.filter((r) => r.fileType === "image");
    const videoRecords = records.filter((r) => r.fileType === "video");
    expect(imageRecords).toHaveLength(3);
    expect(videoRecords).toHaveLength(2);
    for (const image of imageRecords) {
      expect(image.mimeType).toBe("image/png");
      expect(image.width).toBe(64);
      expect(image.height).toBe(48);
    }
    for (const video of videoRecords) {
      expect(video.mimeType).toBe("video/mp4");
      expect(video.duration === null || typeof video.duration === "number").toBe(true);
    }

    await addGroupViaUi(page, "Batch Group", "-1005550001111");
    await saveTokenViaUi(page);

    await page.goto("/send/");
    await page.getByRole("button", { name: "Pilih semua" }).first().click();
    await page.locator('button:has-text("Batch Group")').click();

    // Single-send mode exercises the concurrent queue (3 in flight).
    const albumSwitch = page.getByRole("switch", { name: "Mod Album" });
    await albumSwitch.click();
    await expect(albumSwitch).not.toBeChecked();

    await page.locator("button:visible", { hasText: "Hantar Sekarang" }).first().click();
    await expect(page.getByText(/Selesai: 5 berjaya dihantar/)).toBeVisible({ timeout: 30_000 });
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Penghantaran selesai")).toBeVisible();
    await expect(dialog.getByText(/Media dalam batch \(5\/5 selesai\)/)).toBeVisible();
    await expect(dialog.getByText("success · 100%")).toHaveCount(5);

    // Concurrency and per-media method selection.
    expect(telegram.calls.filter((m) => m === "sendPhoto")).toHaveLength(3);
    expect(telegram.calls.filter((m) => m === "sendVideo")).toHaveLength(2);
    expect(telegram.calls).toHaveLength(5);
    expect(telegram.getMaxInFlight()).toBeGreaterThanOrEqual(3);

    // Batch job stores the full media array with status and progress.
    const job = await page.evaluate(() => {
      const jobs = JSON.parse(localStorage.getItem("tsend_jobs_v1") || "[]");
      return jobs[0];
    });
    expect(job).toBeTruthy();
    expect(job.batchId).toBeTruthy();
    expect(job.media).toHaveLength(5);
    const requiredKeys = [
      "id", "batchId", "safeFileName", "originalName", "fileType", "mimeType",
      "fileSize", "dimensions", "duration", "secureUrl", "thumbnailUrl",
      "status", "progress", "createdAt", "expiresAt",
    ];
    for (const media of job.media) {
      for (const key of requiredKeys) expect(media).toHaveProperty(key);
      expect(media.batchId).toBe(job.batchId);
      expect(media.safeFileName).toMatch(UUID_FILE);
      expect(media.status).toBe("success");
      expect(media.progress).toBe(100);
      expect(media.secureUrl === null || typeof media.secureUrl === "string").toBe(true);
      expect(media.thumbnailUrl === null || typeof media.thumbnailUrl === "string").toBe(true);
      expect(new Date(media.expiresAt).getTime()).toBeGreaterThan(new Date(media.createdAt).getTime());
    }
    expect(job.media.filter((m: { fileType: string }) => m.fileType === "image")).toHaveLength(3);
    expect(job.media.filter((m: { fileType: string }) => m.fileType === "video")).toHaveLength(2);
    const sentImage = job.media.find((m: { originalName: string }) => m.originalName === "sample.png");
    expect(sentImage.dimensions).toEqual({ width: 64, height: 48 });

    // All media are shown again in the gallery without errors.
    await dialog.getByRole("button", { name: "Tutup" }).click();
    await page.goto("/gallery/");
    await expect(page.getByRole("button", { name: "Images (3)" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Videos (2)" })).toBeVisible();
    for (const name of FIXTURE_FILES) {
      await expect(page.getByText(name, { exact: true })).toBeVisible();
    }
    await expectNoRuntimeErrors(errors);
  });

  test("server validate: fail menyamar disekat (415) dan media sah diterima", async ({ request }) => {
    const headers = {
      "Content-Type": "application/octet-stream",
      "x-workspace-id": randomUUID(),
    };
    const disguised = Buffer.from("<!doctype html><html><script>alert(1)</script></html>");
    const blocked = await request.post("/api/media/validate", { headers, data: disguised });
    expect(blocked.status()).toBe(415);
    const blockedBody = await blocked.json();
    expect(blockedBody.ok).toBe(false);
    expect(blockedBody.code).toBe("UNSUPPORTED_MEDIA");

    const accepted = await request.post("/api/media/validate", {
      headers: { ...headers, "x-workspace-id": randomUUID() },
      data: SAMPLE_PNG,
    });
    expect(accepted.status()).toBe(200);
    const acceptedBody = await accepted.json();
    expect(acceptedBody.ok).toBe(true);
    expect(acceptedBody.media).toMatchObject({
      fileType: "image",
      mimeType: "image/png",
      extension: "png",
      fileSize: SAMPLE_PNG.byteLength,
    });
  });

  test("server validate: fail melebihi had saiz ditolak (413)", async ({ request }) => {
    const oversized = Buffer.alloc(10 * 1024 * 1024 + 1);
    SAMPLE_PNG.copy(oversized, 0, 0, 24);
    const response = await request.post("/api/media/validate", {
      headers: {
        "Content-Type": "application/octet-stream",
        "x-workspace-id": randomUUID(),
      },
      data: oversized,
      timeout: 30_000,
    });
    expect(response.status()).toBe(413);
    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(body.code).toBe("FILE_TOO_LARGE");
  });

  test("server validate: rate limit mengembalikan 429 dengan Retry-After", async ({ request }) => {
    const workspace = `rl-${randomUUID()}`;
    const headers = { ...{ "Content-Type": "application/octet-stream", "x-workspace-id": workspace } };
    for (let i = 0; i < 60; i++) {
      const res = await request.post("/api/media/validate", { headers, data: SAMPLE_PNG });
      expect(res.status()).toBe(200);
    }
    const limited = await request.post("/api/media/validate", { headers, data: SAMPLE_PNG });
    expect(limited.status()).toBe(429);
    expect(limited.headers()["retry-after"]).toBeTruthy();
  });

  test("UI menyekat fail menyamar dan fail terlalu besar tanpa ralat konsol", async ({ page }) => {
    const errors = trackRuntimeErrors(page);
    await page.goto("/upload/");
    const input = page.locator('input[type="file"]:not([webkitdirectory])');

    await input.setInputFiles({
      name: "malware.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("<script>alert('xss')</script>"),
    });
    await expect(page.getByText(/Fail tidak sah disekat: malware\.jpg/)).toBeVisible();
    await expect(page.getByText(/magic bytes tidak sah/)).toBeVisible();
    await expect(page.getByRole("button", { name: /Simpan \(0\)/ })).toBeDisabled();

    await page.getByRole("button", { name: /Kosongkan/ }).click();
    const optimizeSwitch = page.getByRole("switch", { name: "Optimumkan gambar besar secara automatik" });
    await optimizeSwitch.click();
    await expect(optimizeSwitch).not.toBeChecked();

    const oversized = Buffer.alloc(10 * 1024 * 1024 + 1);
    SAMPLE_PNG.copy(oversized, 0, 0, 24);
    await input.setInputFiles({ name: "terlalu-besar.png", mimeType: "image/png", buffer: oversized });
    await expect(page.getByText(/Saiz gambar melebihi 10MB: terlalu-besar\.png/)).toBeVisible();
    await expect(page.getByRole("button", { name: /Simpan \(/ })).toHaveCount(0);

    await expectNoRuntimeErrors(errors);
  });
});
