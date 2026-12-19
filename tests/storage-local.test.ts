import { afterAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { LocalStorageAdapter } from "@/lib/storage/local";

const tempRoot = await mkdtemp(path.join(os.tmpdir(), "idarah-storage-test-"));
const adapter = new LocalStorageAdapter(tempRoot);

afterAll(async () => {
  await rm(tempRoot, { recursive: true, force: true });
});

describe("LocalStorageAdapter", () => {
  test("put, getStream, and delete round-trip", async () => {
    const key = "mosque-1/private/sample.txt";
    const payload = new TextEncoder().encode("halo idarah");

    await adapter.put(key, payload, "text/plain");
    const stream = await adapter.getStream(key);
    expect(stream).not.toBeNull();
    const text = await new Response(stream!).text();
    expect(text).toBe("halo idarah");

    await adapter.delete(key);
    const afterDelete = await adapter.getStream(key);
    expect(afterDelete).toBeNull();
  });

  test("rejects path traversal and absolute paths", async () => {
    const payload = new TextEncoder().encode("bad");
    await expect(
      adapter.put("../escape.txt", payload, "text/plain")
    ).rejects.toThrow();
    await expect(
      adapter.put("a/../../escape.txt", payload, "text/plain")
    ).rejects.toThrow();
    await expect(
      adapter.getStream(path.resolve(tempRoot, "abs.txt"))
    ).rejects.toThrow();
  });
});
