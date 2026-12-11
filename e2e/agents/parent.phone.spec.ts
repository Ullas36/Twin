import { expect, test } from "@playwright/test";
import { PHONE, watchTraffic } from "./lib";

// Persona: Sunita, a working parent. She gets 25 minutes, then her kid needs her. Twin must hold
// her place with a note and hand it back when she returns.
test("parent: interrupted mid-session, Twin holds her place", async ({ page }) => {
  const traffic = watchTraffic(page);
  await page.goto(PHONE);
  await page.getByLabel("The task").fill("plan the birthday party");
  await page.getByRole("button", { name: "Give me the first step" }).click();
  await expect(page.getByText("Ready when you are")).toBeVisible();
  await page.getByRole("button", { name: "Start together" }).click();
  await expect(page.getByText("Working together")).toBeVisible();

  await page.getByRole("button", { name: "Done, next step" }).click();
  await page.getByRole("button", { name: "Hold on, interruption" }).click();
  await page.getByLabel("I was about to").fill("call the cake shop");
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(page.getByText("Paused. Take your time.")).toBeVisible();
  await page.getByRole("button", { name: "I'm back" }).click();
  await expect(page.getByText("Paused. Take your time.")).toHaveCount(0);

  await page.getByRole("button", { name: "End", exact: true }).click();
  await expect(page.getByText("Here's what moved")).toBeVisible();
  await expect(page.getByText(/You were about to: call the cake shop/)).toBeVisible();
  await page.getByRole("button", { name: "Done for now" }).click();
  await expect(page.getByLabel("The task")).toBeVisible();

  // Private mode is the phone default: nothing but the app's own files was requested.
  expect(traffic.urls.filter((u) => !u.startsWith(PHONE))).toEqual([]);
  expect(traffic.csp).toEqual([]);
});
