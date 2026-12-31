import { describe, expect, test } from "vitest";
import { installSteps } from "../src/app/installSteps";

const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0.0.0";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";

describe("T13: the steps to install fit the browser", () => {
  test.each([
    ["an iPhone", `${IPHONE} Version/18.0 Safari/604.1`, 5, "Add to Home Screen"],
    ["an iPad, which says it is a Mac", `${MAC} Version/18.0 Safari/605.1.15`, 5, "Home Screen"],
    ["Safari on a Mac", `${MAC} Version/18.0 Safari/605.1.15`, 0, "Add to Dock"],
    ["Chrome on a Mac", `${MAC} Chrome/140.0.0.0 Safari/537.36`, 0, "address bar"],
    ["Android", ANDROID, 5, "Add to Home screen"],
    ["Firefox on a computer", `${WINDOWS} Gecko/20100101 Firefox/140.0`, 0, "Chrome or Edge"],
    ["Edge on a touch laptop", `${WINDOWS} Chrome/140.0.0.0 Edg/140.0.0.0`, 10, "address bar"],
    ["Messenger on an iPhone", `${IPHONE} [FBAN/MessengerForiOS]`, 5, "Safari"],
    ["Facebook on Android", `${ANDROID} [FB_IAB/FB4A;FBAV/500.0]`, 5, "in Chrome"],
  ])("%s", (_, userAgent, touchPoints, words) => {
    expect(installSteps(userAgent, touchPoints).join(" ")).toContain(words);
  });
});
