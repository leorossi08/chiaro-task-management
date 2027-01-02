import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useWrites } from "../useWrites";

describe("useWrites", () => {
  it("waits for pending writes before executing readSettled", async () => {
    const { result } = renderHook(() => useWrites());
    const events: string[] = [];
    let finishWrite!: () => void;

    const writing = result.current.write(
      () =>
        new Promise<void>((resolve) => {
          finishWrite = () => {
            events.push("write-done");
            resolve();
          };
        }),
    );

    const reading = result.current.readSettled(async () => {
      events.push("read");
      return "fresh";
    });

    await Promise.resolve();
    expect(events).toEqual([]);

    finishWrite();
    await writing;
    await expect(reading).resolves.toBe("fresh");
    expect(events).toEqual(["write-done", "read"]);
  });

  it("retries readSettled if a new write starts while the read is in flight", async () => {
    const { result } = renderHook(() => useWrites());
    let readCount = 0;
    let resolveFirstRead!: (value: string) => void;
    let finishSecondWrite!: () => void;

    const read = vi.fn(() => {
      readCount += 1;
      if (readCount === 1) {
        return new Promise<string>((resolve) => {
          resolveFirstRead = resolve;
        });
      }
      return Promise.resolve("after-second-write");
    });

    const settled = result.current.readSettled(read);
    await Promise.resolve();
    expect(read).toHaveBeenCalledTimes(1);

    const secondWrite = result.current.write(
      () =>
        new Promise<void>((resolve) => {
          finishSecondWrite = resolve;
        }),
    );

    resolveFirstRead("stale");
    await Promise.resolve();
    finishSecondWrite();
    await secondWrite;

    await expect(settled).resolves.toBe("after-second-write");
    expect(read).toHaveBeenCalledTimes(2);
  });
});
