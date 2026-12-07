import { invoke, isTauri } from "@tauri-apps/api/core";
import { stateSchema, emptyState, type State } from "../domain/model";
export type Envelope = {
  data: State;
  revision: number;
  path: string;
  warning?: string;
};
async function call<T>(
  command: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  if (isTauri()) return invoke<T>(command, args);
  if (!import.meta.env.DEV)
    throw new Error("برای ذخیره اطلاعات، نسخه دسکتاپ دارایی را اجرا کنید.");
  const r = await fetch("/__daraei/" + command, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  const result: unknown = await r.json();
  if (!r.ok)
    throw new Error(
      (result as { error?: string })?.error || "خطا در ذخیره اطلاعات",
    );
  return result as T;
}
export const repository = {
  async exportBytes(name: string, bytes: Uint8Array) {
    if (isTauri()) {
      const { save } = await import("@tauri-apps/plugin-dialog");
      const path = await save({
        defaultPath: name,
        filters: [{ name: "Excel", extensions: ["xlsx"] }],
      });
      if (path) await call("write_excel", { path, bytes: Array.from(bytes) });
      return Boolean(path);
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([new Uint8Array(bytes)], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    );
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return true;
  },
  async load() {
    const e = await call<Envelope>("load_state");
    e.data = stateSchema.parse(e.data ?? emptyState());
    return e;
  },
  async save(data: State, revision: number, restore = false) {
    return call<Envelope>("commit_state", {
      data: stateSchema.parse(data),
      revision,
      restore,
    });
  },
  async chooseBackupDirectory() {
    if (!isTauri())
      throw new Error("انتخاب پوشه فقط در نسخه دسکتاپ در دسترس است.");
    const { open } = await import("@tauri-apps/plugin-dialog");
    return open({
      directory: true,
      multiple: false,
      title: "پوشه پشتیبان‌های محلی",
    });
  },
  async exportFile(name: string, contents: string) {
    if (isTauri()) {
      const { save } = await import("@tauri-apps/plugin-dialog");
      const path = await save({
        defaultPath: name,
        filters: [
          {
            name: "JSON / CSV",
            extensions: [name.endsWith(".csv") ? "csv" : "json"],
          },
        ],
      });
      if (path) await call("write_export", { path, contents });
      return Boolean(path);
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([contents], { type: "application/octet-stream" }),
    );
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return true;
  },
};
