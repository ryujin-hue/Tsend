import { test, expect } from "@playwright/test";

async function bodyLightness(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const color = getComputedStyle(document.body).backgroundColor;
    const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (!match) return 1;
    const [r, g, b] = [match[1], match[2], match[3]].map((v) => Number(v) / 255);
    return (Math.max(r, g, b) + Math.min(r, g, b)) / 2;
  });
}

test.describe("Togol tema", () => {
  test("togol topbar menukar tema dan kekal selepas muat semula", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).not.toHaveClass(/dark/);

    const toggle = page.getByTestId("theme-toggle");
    await expect(toggle).toHaveAttribute("aria-label", "Tukar ke mod gelap");
    await toggle.click();
    await expect(html).toHaveClass(/dark/);
    await expect(toggle).toHaveAttribute("aria-label", "Tukar ke mod cerah");
    expect(await bodyLightness(page)).toBeLessThan(0.2);

    await page.reload();
    await expect(html).toHaveClass(/dark/);
    expect(await bodyLightness(page)).toBeLessThan(0.2);

    await toggle.click();
    await expect(html).not.toHaveClass(/dark/);
    expect(await bodyLightness(page)).toBeGreaterThan(0.8);
  });

  test("tetapan tema dalam Settings menyokong Cerah, Gelap dan Sistem", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/settings/");
    const html = page.locator("html");

    await page.getByTestId("theme-option-dark").click();
    await expect(html).toHaveClass(/dark/);
    await expect(page.getByTestId("theme-option-dark")).toHaveAttribute("aria-checked", "true");

    await page.getByTestId("theme-option-light").click();
    await expect(html).not.toHaveClass(/dark/);

    await page.emulateMedia({ colorScheme: "dark" });
    await page.getByTestId("theme-option-system").click();
    await expect(html).toHaveClass(/dark/);
    await page.emulateMedia({ colorScheme: "light" });
    await expect(html).not.toHaveClass(/dark/);
  });
});
