import { test, expect } from "@playwright/test";
import { emptyState } from "../src/domain/model";
import { previousMonth } from "../src/domain/finance";
import { currentMonth } from "../src/lib/format";
import type { State } from "../src/domain/model";
let original: State;
test.beforeAll(async ({ request }) => {
  const r = await request.post("/__daraei/load_state", { data: {} });
  original = (await r.json()).data;
});
test.afterAll(async ({ request }) => {
  if (!original) return;
  const r = await request.post("/__daraei/load_state", { data: {} });
  const e = await r.json();
  await request.post("/__daraei/commit_state", {
    data: { data: original, revision: e.revision, restore: false },
  });
});
test("complete local finance workflow, restore, exports and offline assets", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const external: string[] = [];
  page.on("request", (r) => {
    if (
      !r.url().startsWith("http://127.0.0.1:1430") &&
      !r.url().startsWith("data:") &&
      !r.url().startsWith("blob:")
    )
      external.push(r.url());
  });
  const current = await (
    await request.post("/__daraei/load_state", { data: {} })
  ).json();
  await request.post("/__daraei/commit_state", {
    data: { data: emptyState(), revision: current.revision, restore: false },
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "داشبورد" })).toBeVisible();
  await page.screenshot({
    path: ".dev/dashboard-empty.png",
    fullPage: true,
    animations: "disabled",
  });
  const navigate = async (name: string) => {
    const names: Record<string, string> = {
      "حساب‌های من": "خانه",
      "ثبت ماهانه": "ماهانه",
      "خریدهای من": "خریدها",
      "بدهی‌ها و طلب‌ها": "بدهی و طلب",
      درآمدها: "ماهانه",
      گزارش‌ها: "خانه",
    };
    await page
      .locator(".sidebar nav")
      .getByRole("button", { name: names[name] ?? name, exact: true })
      .click();
    if (name === "درآمدها")
      await page.getByText("سوابق و مدیریت درآمدها", { exact: true }).click();
    if (name === "گزارش‌ها") {
      await page.locator(".reports-entry").click();
      await page
        .getByText("تاریخچه مالی و مقایسه سال‌ها", { exact: true })
        .click();
    }
  };
  await navigate("حساب‌های من");
  await page.getByRole("button", { name: "افزودن حساب", exact: true }).click();
  let dialog = page.getByRole("dialog");
  await dialog.locator("[name=name]").fill("بانک سامان");
  await dialog.locator("[name=balance]").fill("۷۰٬۰۰۰٬۰۰۰");
  await dialog.locator("[name=liquid]").check();
  await dialog.locator("[name=spendable]").check();
  await dialog.getByRole("button", { name: "ذخیره حساب" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "بانک سامان" })).toBeVisible();
  await navigate("ثبت ماهانه");
  const key = currentMonth(),
    prev = previousMonth(key);
  await page
    .getByLabel("سال مالی", { exact: true })
    .selectOption(prev.slice(0, 4));
  await page
    .getByRole("combobox", { name: "ماه", exact: true })
    .selectOption(prev.slice(5));
  await page.locator("input[name^=balance-]").fill("70000000");
  await page.getByRole("button", { name: "محاسبه پیش‌نمایش" }).click();
  await page
    .getByRole("button", { name: "ثبت نهایی ماه", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "ذخیره ویرایش ماه" }),
  ).toBeVisible();
  await page
    .getByLabel("سال مالی", { exact: true })
    .selectOption(key.slice(0, 4));
  await page
    .getByRole("combobox", { name: "ماه", exact: true })
    .selectOption(key.slice(5));
  await page.locator("input[name^=balance-]").fill("85000000");
  await page.locator("[name=salary]").fill("25000000");
  await page.locator("[name=other]").fill("5000000");
  await page.getByRole("button", { name: "محاسبه پیش‌نمایش" }).click();
  await expect(page.locator(".monthly-preview")).toContainText("۱۵٬۰۰۰٬۰۰۰");
  await page
    .getByRole("button", { name: "ثبت نهایی ماه", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "ذخیره ویرایش ماه" }),
  ).toBeVisible();
  await navigate("خانه");
  await expect(page.locator(".hero-value")).toContainText("۸۵٬۰۰۰٬۰۰۰");
  await expect(page.locator(".stats-grid")).toContainText("۳۰٬۰۰۰٬۰۰۰");
  await page.screenshot({
    path: ".dev/dashboard-populated.png",
    fullPage: true,
    animations: "disabled",
  });
  await navigate("خریدهای من");
  await page.getByRole("button", { name: "افزودن به لیست خرید" }).click();
  dialog = page.getByRole("dialog");
  await dialog.locator("[name=name]").fill("هدفون");
  await dialog.locator("[name=price]").fill("40000000");
  await dialog.getByRole("button", { name: "ذخیره خرید" }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("checkbox", { name: "انتخاب هدفون" }).check();
  await expect(page.locator(".simulator")).toContainText("۴۵٬۰۰۰٬۰۰۰");
  await navigate("بدهی‌ها و طلب‌ها");
  await page.getByRole("button", { name: "ثبت بدهی یا طلب" }).click();
  dialog = page.getByRole("dialog");
  await dialog.locator("[name=title]").fill("وام شخصی");
  await dialog.locator("[name=initial]").fill("10000000");
  await dialog.getByRole("button", { name: "ذخیره", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "تسویه", exact: true }).click();
  dialog = page.getByRole("dialog");
  await dialog.locator("[name=amount]").fill("3000000");
  await dialog.getByRole("button", { name: "ثبت تسویه" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator("table")).toContainText("۷٬۰۰۰٬۰۰۰");
  await navigate("درآمدها");
  await expect(page.locator("table:visible tbody tr")).toHaveCount(2);
  await page
    .locator("table:visible tbody")
    .getByRole("button", { name: /ویرایش/ })
    .first()
    .click();
  dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "باز کردن تقویم شمسی" }).click();
  await dialog
    .getByRole("combobox", { name: "سال تقویم" })
    .selectOption("1403");
  await dialog.getByRole("combobox", { name: "ماه تقویم" }).selectOption("12");
  await dialog
    .locator(".calendar-grid")
    .getByRole("button", { name: "۳۰", exact: true })
    .click();
  await expect(dialog.locator("[name=date]")).toHaveValue("1403/12/30");
  await dialog.getByRole("button", { name: "بستن", exact: true }).click();
  await navigate("گزارش‌ها");
  await expect(page.locator("table").first()).toContainText("۱۵٬۰۰۰٬۰۰۰");
  await navigate("تنظیمات");
  await page.locator("[name=reserve]").fill("10000000");
  await page.getByRole("button", { name: "ذخیره قواعد مالی" }).click();
  await page.getByRole("button", { name: "روشن", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.screenshot({
    path: ".dev/settings-light.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.getByRole("button", { name: "تاریک", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  let download = page.waitForEvent("download");
  await page.getByRole("button", { name: "خروجی اکسل" }).click();
  expect((await download).suggestedFilename()).toBe("daraei.xlsx");
  download = page.waitForEvent("download");
  await page.getByRole("button", { name: "پشتیبان کامل JSON" }).click();
  const backup = await download;
  const path = await backup.path();
  expect(path).toBeTruthy();
  await page.locator("input[type=file]").setInputFiles(path!);
  await expect(page.getByRole("dialog")).toContainText(
    "بازیابی اطلاعات از پشتیبان",
  );
  await page.getByRole("button", { name: "تأیید جایگزینی و بازیابی" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await navigate("حساب‌های من");
  await expect(page.locator(".account-balance")).toContainText("۸۵٬۰۰۰٬۰۰۰");
  await navigate("تنظیمات");
  await page.getByLabel("ارز پایه").selectOption("USD");
  await page.getByRole("button", { name: "ذخیره واحد پول" }).click();
  await page.getByRole("button", { name: "تأیید تغییر واحد پول" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await navigate("حساب‌های من");
  await expect(page.locator(".account-balance")).toContainText(
    "۸۵٬۰۰۰٬۰۰۰ دلار",
  );
  await page.getByRole("button", { name: "موجودی جدید" }).click();
  const balance = page.getByRole("dialog").locator("[name=balance]");
  await expect(balance).toHaveValue("85,000,000");
  await balance.fill("");
  await balance.pressSequentially("1234567.89");
  await expect(balance).toHaveValue("1,234,567.89");
  await page.getByRole("button", { name: "ذخیره موجودی" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await navigate("حساب‌های من");
  await expect(page.locator(".account-balance")).toContainText(
    "۱٬۲۳۴٬۵۶۷٫۸۹ دلار",
  );
  await page.setViewportSize({ width: 850, height: 900 });
  await navigate("خانه");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: ".dev/dashboard-compact.png",
    fullPage: true,
    animations: "disabled",
  });
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});
