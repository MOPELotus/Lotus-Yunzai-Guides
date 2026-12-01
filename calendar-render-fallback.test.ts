import { expect, test } from "bun:test";

// Compatibility coverage in a fresh process; hardware rendering acceptance is separate.
test.skipIf(process.platform !== "linux")("calendar and list for all games render on CPU without a Vulkan driver", async () => {
  const source = `
    import assert from "node:assert/strict";
    import { renderCalendar } from ${JSON.stringify(new URL("./calendar-card.ts", import.meta.url).href)};
    import { setImageRenderPreset, ImageSizeLimitError } from ${JSON.stringify(new URL("../../packages/skia/index.ts", import.meta.url).href)};
    setImageRenderPreset("low");
    const now = Date.UTC(2026, 10, 28);
    const table = { now, start: now, end: now + 14 * 86400000, updated: now,
      stale: false, detailsAvailable: true,
      rows: [{ title: "Fixture event", kind: "activity", start: now, end: now + 86400000 }] };
    for (const game of ["genshin", "starrail", "zzz"]) {
      for (const mode of ["calendar", "list"]) {
        const result = await renderCalendar(table, mode, { game });
        assert.equal(result.engine.renderer, "CPU");
        assert.ok(result.fallbackReason);
        assert.equal(result.png.readUInt32BE(16), mode === "calendar" ? 996 : 740);
        assert.ok(result.png.readUInt32BE(20) > 50);
      }
    }
    await assert.rejects(renderCalendar(table, "calendar", { game: "genshin", inlineImageByteLimit: 1 }), ImageSizeLimitError);
    const cancelled = new AbortController(); cancelled.abort();
    await assert.rejects(renderCalendar(table, "calendar", { game: "genshin", signal: cancelled.signal }),
      error => error === cancelled.signal.reason);
    console.log("calendar-fallback-ok");
  `;
  const child = Bun.spawn([process.execPath, "--no-env-file", "--eval", source], {
    env: { ...process.env, VK_ICD_FILENAMES: "/nonexistent/lotus-calendar-vulkan-test.json",
      VK_DRIVER_FILES: "/nonexistent/lotus-calendar-vulkan-test.json" },
    stdout: "pipe", stderr: "pipe",
  });
  const [code, stdout, stderr] = await Promise.all([child.exited, new Response(child.stdout).text(), new Response(child.stderr).text()]);
  expect({ code, stderr: code === 0 ? "" : stderr }).toEqual({ code: 0, stderr: "" });
  expect(stdout).toContain("calendar-fallback-ok");
}, 15_000);
