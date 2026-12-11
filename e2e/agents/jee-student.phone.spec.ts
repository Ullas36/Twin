import { expect, test } from "@playwright/test";
import { PHONE, watchTraffic } from "./lib";

// Persona: Priya, 17, preparing for JEE Main on her phone. She practises a chapter, then sits a
// silent full mock test where Twin must not interrupt her.
test("JEE student: chapter practice, then a silent mock test", async ({ page }) => {
  const traffic = watchTraffic(page);
  await page.goto(PHONE);
  await page.getByRole("button", { name: "JEE prep" }).click();
  await expect(page.getByText(/days to JEE Main/).first()).toBeVisible();
  await page.getByRole("button", { name: "Chemistry" }).click();
  await page.getByRole("button", { name: "PYQs" }).click();
  await page.getByRole("button", { name: "Give me the first step" }).click();
  await expect(page.getByText(/JEE Chemistry/)).toBeVisible();
  await page.getByRole("button", { name: "Change task" }).click();

  await page.getByRole("button", { name: "JEE prep" }).click();
  await page.getByRole("button", { name: "Mock test" }).click();
  await page.getByRole("button", { name: "Give me the first step" }).click();
  await expect(page.getByText(/stay completely silent for 3 hours/)).toBeVisible();
  await page.getByRole("button", { name: "Start together" }).click();
  await expect(page.getByText("Mock test: silent, no check-ins")).toBeVisible();
  await expect(page.getByText(/^(2:59|3:00):\d\d$|^1[78]\d:\d\d$/)).toBeVisible();
  for (const nag of ["I'm stuck", "Break", "Done, next step"]) await expect(page.getByRole("button", { name: nag, exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Pens down" }).click();
  await expect(page.getByText("Here's what moved")).toBeVisible();
  await expect(page.getByText("Review the 3 questions you lost most marks on")).toBeVisible();
  expect(traffic.csp).toEqual([]);
});
