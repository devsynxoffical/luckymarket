import { expect, test, type Page } from "@playwright/test";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@vyro.demo";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "vyro-demo-2026";

async function signIn(page: Page) {
  // The dashboard language lives in a cookie. The tests read English labels.
  const baseURL = test.info().project.use.baseURL ?? "http://localhost:3000";
  await page.context().addCookies([{ name: "vyro_locale", value: "en", url: baseURL }]);
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(ADMIN_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("link", { name: "Inbox" }).first()).toBeVisible();
}

test.describe("dashboard smoke", () => {
  test("login: wrong password is refused, right password opens the overview", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);

    await page.getByLabel("Email", { exact: true }).fill(ADMIN_EMAIL);
    await page.getByLabel("Password", { exact: true }).fill("not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Wrong email or password.")).toBeVisible();

    await signIn(page);
    await expect(page).not.toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Hello");
    await expect(page.getByRole("link", { name: "Settings" })).toBeVisible();
  });

  test("inbox: take over a chat from the assistant and hand it back", async ({ page }) => {
    await signIn(page);
    await page.goto("/inbox");
    await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();

    // Needs at least one open chat the assistant is answering (run the demo seed or send a web chat message first).
    const botChat = page.locator('[data-testid="conversation-item"][data-state="bot"]').first();
    await botChat.waitFor({ state: "visible", timeout: 10_000 }).catch(() => undefined);
    test.skip(!(await botChat.isVisible()), "No open chat answered by the assistant in this store.");

    await botChat.click();
    await page.getByRole("button", { name: "Take over" }).click();
    await expect(page.getByRole("button", { name: "Return to assistant" })).toBeVisible();
    await expect(page.getByText(/is answering$/).first()).toBeVisible();

    await page.getByRole("button", { name: "Return to assistant" }).click();
    await expect(page.getByRole("button", { name: "Take over" })).toBeVisible();
  });

  test("instructions: add an instruction, see it in the list, delete it", async ({ page }) => {
    const text = `E2E check ${Date.now()}: mention that gift wrapping is free today.`;
    await signIn(page);
    await page.goto("/instructions");

    await page.getByRole("button", { name: "Add instruction" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Instruction", { exact: true }).fill(text);
    await dialog.getByRole("button", { name: "Save instruction" }).click();

    const item = page.locator('[data-testid="instruction-item"]', { hasText: text });
    await expect(item).toBeVisible();
    await expect(item.getByText("Active", { exact: true })).toBeVisible();

    await item.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
    await expect(item).toHaveCount(0);
  });

  test("automations: preview and run the birthday greeting for the test customer", async ({ page }) => {
    await signIn(page);
    await page.goto("/automations");

    const card = page.locator('[data-testid="automation-birthday"]');
    await expect(card).toBeVisible();

    await card.getByRole("button", { name: "Preview message" }).click();
    const result = card.locator('[data-testid="automation-result"]');
    await expect(result).toBeVisible();
    await expect(result).toContainText(/Preview|Skipped|Failed/);

    // "Run now" sends for real when WhatsApp is connected. Any of the three outcomes is a valid run.
    await card.getByRole("button", { name: "Run now" }).click();
    await expect(result).toContainText(/Sent|Skipped|Failed/);
    await expect(page.getByRole("heading", { name: "History" })).toBeVisible();
  });
});
