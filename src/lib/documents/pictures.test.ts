import { readFileSync } from "node:fs";
import sharp from "sharp";
import { expect, it } from "vitest";
import { toPictures } from "./pictures";

const fixture = (name: string) =>
  new Uint8Array(readFileSync(`tests/fixtures/${name}`));

it("draws the pages of a PDF, with the print on them", async () => {
  const [page] = await toPictures(
    fixture("bangla-paper.pdf"),
    "application/pdf",
    1,
  );
  const { format, height } = await sharp(page).metadata();
  expect({ format, height }).toEqual({ format: "jpeg", height: 1600 });
  const { channels } = await sharp(page).stats();
  // Neither blank nor black: a missing font would leave an empty page.
  expect(channels[0]?.min).toBeLessThan(80);
  expect(channels[0]?.mean).toBeGreaterThan(200);
  // Drawing is heavy work, and verify runs other checks at the same time.
}, 30_000);

it("makes a photo smaller, upright, and free of hidden details", async () => {
  const photo = await sharp({
    create: { width: 4000, height: 2000, channels: 3, background: "white" },
  })
    .jpeg()
    .withExif({ IFD0: { Artist: "A private name" } })
    .withMetadata({ orientation: 6 })
    .toBuffer();
  const [picture] = await toPictures(new Uint8Array(photo), "image/jpeg", 1);
  const { width, height, exif } = await sharp(picture).metadata();
  expect({ width, height, exif }).toEqual({
    width: 800,
    height: 1600,
    exif: undefined,
  });
});

it("names a damaged picture", async () => {
  const damaged = new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]);
  await expect(toPictures(damaged, "image/jpeg", 1)).rejects.toThrow("corrupt");
});
