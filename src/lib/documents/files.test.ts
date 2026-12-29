import { describe, expect, it } from "vitest";
import { checkFile, detectFileType, MAX_FILE_BYTES, sha256Hex } from "./files";

const bytes = (...parts: (string | number)[]) =>
  Uint8Array.from(
    parts.flatMap((part) =>
      typeof part === "number"
        ? [part]
        : [...part].map((char) => char.charCodeAt(0)),
    ),
  );

describe("detectFileType", () => {
  it.each([
    ["application/pdf", bytes("%PDF-1.7")],
    ["application/pdf", bytes(0xef, 0xbb, 0xbf, "\n%PDF-1.4")],
    ["image/jpeg", bytes(0xff, 0xd8, 0xff, 0xe0)],
    ["image/png", bytes(0x89, "PNG\r\n\x1a\n")],
    ["image/webp", bytes("RIFF", 1, 2, 3, 4, "WEBPVP8 ")],
  ])("knows %s by its content", (type, content) => {
    expect(detectFileType(content)).toBe(type);
  });

  it.each([
    ["nothing", bytes()],
    ["plain text", bytes("hello")],
    ["a Word file", bytes("PK", 3, 4)],
    ["a sound file, which also starts with RIFF", bytes("RIFF1234WAVE")],
    ["a page that mentions PDF late", bytes(" ".repeat(2000), "%PDF-1.4")],
  ])("refuses %s", (_name, content) => {
    expect(detectFileType(content)).toBeNull();
  });
});

it("names the first problem of a file", () => {
  expect(checkFile(0, null)).toBe("empty");
  expect(checkFile(MAX_FILE_BYTES + 1, "image/png")).toBe("too_large");
  expect(checkFile(5, null)).toBe("wrong_type");
  expect(checkFile(MAX_FILE_BYTES, "image/png")).toBeNull();
});

it("hashes like every other SHA-256", async () => {
  expect(await sha256Hex(bytes("abc"))).toBe(
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
});
