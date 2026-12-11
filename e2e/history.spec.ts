import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { emptyState, type State } from "../src/domain/model";
let original: State;
test.beforeAll(async ({ request }) => {
  const saved = await (
    await request.post("/__daraei/load_state", { data: {} })
  ).json();
  original = saved.data;
  await request.post("/__daraei/commit_state", {
    data: { data: emptyState(), revision: saved.revision },
  });
});
test.afterAll(async ({ request }) => {
  const saved = await (
    await request.post("/__daraei/load_state", { data: {} })
  ).json();
  await request.post("/__daraei/commit_state", {
    data: { data: original, revision: saved.revision },
  });
});
test("historical summary entry, year filtering, duplicates, backup and mobile persistence", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(
    page.getByLabel("سال مالی", { exact: true }).locator("option"),
  ).toHaveCount(1);
  await page
    .getByRole("button", { name: "افزودن سال مالی", exact: true })
    .click();
  let yearDialog = page.getByRole("dialog");
  await yearDialog.getByLabel("سال شمسی").fill("۱۴۰۰");
  await yearDialog
    .getByRole("button", { name: "افزودن سال", exact: true })
    .click();
  await expect(yearDialog).toHaveCount(0);
  await expect(page.getByLabel("سال مالی", { exact: true })).toHaveValue(
    "1400",
  );
  const addedYear = await (
    await request.post("/__daraei/load_state", { data: {} })
  ).json();
  expect(addedYear.data.settings.financialYears).toContain(1400);
  expect(addedYear.data.history).toEqual([]);
  expect(addedYear.data.months).toEqual([]);
  await page.reload();
  await page.getByLabel("سال مالی", { exact: true }).selectOption("1400");
  await page
    .locator(".sidebar nav")
    .getByRole("button", { name: "ماهانه", exact: true })
    .click();
  await expect(page.locator(".year-months button")).toHaveCount(12);
  await expect(page.locator(".year-months button").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByLabel("سال مالی", { exact: true })).toHaveValue(
    "1400",
  );
  await page
    .locator(".sidebar nav")
    .getByRole("button", { name: "خانه", exact: true })
    .click();
  await page
    .getByRole("button", { name: "افزودن سال مالی", exact: true })
    .click();
  yearDialog = page.getByRole("dialog");
  await yearDialog.getByLabel("سال شمسی").fill("1400");
  await yearDialog
    .getByRole("button", { name: "افزودن سال", exact: true })
    .click();
  await expect(yearDialog.getByRole("alert")).toContainText("قبلاً");
  await yearDialog.getByRole("button", { name: "بستن", exact: true }).click();
  await page.getByRole("button", { name: "ثبت دارایی گذشته" }).click();
  let dialog = page.getByRole("dialog");
  await dialog.locator("[name=year]").fill("1403");
  await dialog.locator("[name=assets]").fill("120000000");
  await dialog
    .getByRole("button", { name: "ذخیره سابقه", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await page.getByLabel("سال مالی", { exact: true }).selectOption("1403");
  await page.locator(".reports-entry").click();
  await expect(page.locator("table").first()).toContainText("خلاصه سالانه");
  await expect(page.locator("table").first()).toContainText("نامشخص");
  await page.getByRole("button", { name: "ثبت دارایی گذشته" }).click();
  dialog = page.getByRole("dialog");
  await dialog.locator("[name=year]").fill("1403");
  await dialog.locator("[name=assets]").fill("1");
  await dialog
    .getByRole("button", { name: "ذخیره سابقه", exact: true })
    .click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".warning")).toContainText("سابقه وجود دارد");
  await dialog.getByRole("button", { name: "بستن", exact: true }).click();
  await expect(
    page
      .getByLabel("سال مالی", { exact: true })
      .locator('option[value="1403"]'),
  ).toBeAttached();
  await page.getByRole("button", { name: "ثبت چند سال" }).click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("سال 1").fill("1402");
  await dialog.getByLabel("دارایی 1").fill("90000000");
  await dialog.getByRole("button", { name: "افزودن سال", exact: true }).click();
  await dialog.getByLabel("سال 2").fill("1401");
  await dialog.getByLabel("دارایی 2").fill("80000000");
  await dialog.getByRole("button", { name: "ذخیره همه سوابق" }).click();
  await expect(dialog).toHaveCount(0);
  for (const y of ["1403", "1402", "1401"])
    await expect(
      page
        .getByLabel("سال مالی", { exact: true })
        .locator(`option[value="${y}"]`),
    ).toBeAttached();
  await page.getByLabel("سال مالی", { exact: true }).selectOption("1402");
  await expect(page.locator("main")).not.toContainText("۱۲۰٬۰۰۰٬۰۰۰");
  await page.getByLabel("سال مالی", { exact: true }).selectOption("all");
  await expect(page.locator("table").first()).toContainText("۱۲۰٬۰۰۰٬۰۰۰");
  const state = await (
    await request.post("/__daraei/load_state", { data: {} })
  ).json();
  expect(state.data.accounts).toEqual([]);
  expect(state.data.history).toHaveLength(3);
  await page
    .locator(".sidebar nav")
    .getByRole("button", { name: "تنظیمات", exact: true })
    .click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "پشتیبان کامل JSON" }).click();
  const path = await (await download).path();
  const backup = JSON.parse(await readFile(path!, "utf8"));
  expect(backup.schemaVersion).toBe(3);
  expect(backup.data.history[0].income).toBeNull();
  await page.locator("input[type=file]").setInputFiles(path!);
  await page.getByRole("button", { name: "تأیید جایگزینی و بازیابی" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel("سال مالی", { exact: true }).selectOption("1403");
  await expect(page.locator(".historical-summary")).toContainText(
    "۱۲۰٬۰۰۰٬۰۰۰",
  );
  await page.locator(".reports-entry").click();
  await expect(
    page.locator(".mobile-nav button[aria-current=page]"),
  ).toHaveAttribute("aria-label", "خانه");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .locator(".mobile-nav")
    .getByRole("button", { name: "ماهانه", exact: true })
    .click();
  await expect(page.locator(".year-months button")).toHaveCount(12);
  await expect(page.getByLabel("سال مالی", { exact: true })).toHaveValue(
    "1403",
  );
  await page.locator(".year-months button").last().click();
  await expect(
    page.getByRole("combobox", { name: "ماه", exact: true }),
  ).toHaveValue("12");
  await expect(page.locator(".date-chip")).toHaveCount(0);
});
