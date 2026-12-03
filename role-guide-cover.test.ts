import { expect, test } from "bun:test";
import { createRoleGuideCollections } from "./role-guide-collections.ts";

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X9uoAAAAASUVORK5CYII=", "base64");

test("guide collections retain cover-only static artwork and skip empty and animated posts", async () => {
  for (const game of ["gs", "sr", "zzz"] as const) {
    const cover = "https://upload-bbs.miyoushe.com/cover-only.png";
    const urls: string[] = [];
    const collections = createRoleGuideCollections({ fetch: async url => {
      urls.push(url.href);
      if (url.hostname === "upload-bbs.miyoushe.com") return new Response(png);
      const post = { subject: "角色攻略" };
      return Response.json({ retcode: 0, data: { posts: [
        { post, image_list: [] },
        { post, image_list: [{ url: "https://upload-bbs.miyoushe.com/animated.gif", format: "GIF" }] },
        { post, cover: { url: cover }, image_list: [{ url: cover, format: "png", size: 10, height: 800 }] },
      ] } });
    } });
    const result = await collections.image({ name: "角色" }, { source: "fixture", collection_id: [123] }, false, game);
    expect(result).toEqual(png);
    expect(urls.filter(url => url.startsWith(cover))).toHaveLength(1);
    expect(urls.some(url => url.includes("animated.gif"))).toBe(false);
  }
});
