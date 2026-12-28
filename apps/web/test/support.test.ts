import { readFileSync } from "node:fs";
import jpeg from "jpeg-js";
import jsQR from "jsqr";
import { expect, it } from "vitest";

/** The checksum at the end of every payment QR code (CRC-16/CCITT-FALSE). */
function checksum(text: string) {
  let crc = 0xffff;
  for (const byte of Buffer.from(text)) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1)
      crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

// It cannot tell whose account it is: scan a new picture with a bank app too.
it("shows a QR code that bank apps can read (T11)", () => {
  const file = new URL("../src/features/support/instapay-qr.jpg", import.meta.url);
  const { data, width, height } = jpeg.decode(readFileSync(file), { useTArray: true });
  const text = jsQR(new Uint8ClampedArray(data), width, height)?.data ?? "";
  // Only yes or no, so that a failing test never prints the account.
  expect(text.startsWith("000201")).toBe(true);
  expect(text.includes("5802PH")).toBe(true);
  expect(checksum(text.slice(0, -4)) === text.slice(-4)).toBe(true);
});
