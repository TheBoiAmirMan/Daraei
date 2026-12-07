import { it, expect } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { buildXlsx } from "../src/lib/xlsx";
import { csvReport, exportTables } from "../src/data/exports";
import { fixture } from "./fixtures";
it("exports separate Excel sheets with text-safe strings and actual numeric cells", () => {
  const tables = exportTables(fixture());
  tables[0].rows[0][0] = '=HYPERLINK("x") & <test>';
  const files = unzipSync(buildXlsx(tables));
  expect(strFromU8(files["xl/workbook.xml"])).toContain("گزارش ماهانه");
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  expect(sheet).toContain('t="inlineStr"');
  expect(sheet).toContain("&amp; &lt;test&gt;");
  expect(sheet).not.toContain("<f>");
  expect(sheet).toContain("<v>85000000</v>");
  expect(sheet).toContain('rightToLeft="1"');
  expect(files["[Content_Types].xml"]).toBeTruthy();
});
it("exports Persian CSV with BOM and unknown values", () => {
  const csv = csvReport(fixture());
  expect(csv.startsWith("\uFEFF")).toBe(true);
  expect(csv).toContain("نامشخص");
  expect(csv).toContain("30000000");
});
