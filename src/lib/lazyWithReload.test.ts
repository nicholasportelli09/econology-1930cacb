import { afterEach, describe, expect, it, vi } from "vitest";
import { loadOrReload } from "./lazyWithReload";

describe("loadOrReload", () => {
  afterEach(() => window.sessionStorage.clear());

  it("returns the page when its code loads", async () => {
    const reload = vi.fn();
    await expect(loadOrReload(() => Promise.resolve("page"), reload)).resolves.toBe("page");
    expect(reload).not.toHaveBeenCalled();
  });

  it("reloads once when the code is gone, then lets a second failure through", async () => {
    const reload = vi.fn();
    const missing = () => Promise.reject(new TypeError("Failed to fetch dynamically imported module"));
    void loadOrReload(missing, reload);
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    await expect(loadOrReload(missing, reload)).rejects.toThrow(/dynamically imported module/);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("never reloads when it cannot remember having reloaded", async () => {
    const reload = vi.fn();
    const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Storage is full", "QuotaExceededError");
    });
    try {
      await expect(loadOrReload(() => Promise.reject(new Error("gone")), reload)).rejects.toThrow("gone");
      expect(reload).not.toHaveBeenCalled();
    } finally {
      full.mockRestore();
    }
  });

  it("can reload again after a later successful load", async () => {
    const reload = vi.fn();
    window.sessionStorage.setItem("econology_chunk_reloaded", "1");
    await loadOrReload(() => Promise.resolve("page"), reload);
    void loadOrReload(() => Promise.reject(new Error("gone")), reload);
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
  });
});
