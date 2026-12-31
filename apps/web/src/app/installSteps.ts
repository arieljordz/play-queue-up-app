/** How to install the app by hand, in the browser that sent this user agent (T13). */
export function installSteps(userAgent: string, touchPoints: number): string[] {
  const isAndroid = /Android/.test(userAgent);
  // An iPad says it is a Mac, but no Mac has a touch screen.
  const isApple =
    /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1);
  // Pages opened inside these apps cannot be installed.
  if ((isAndroid || isApple) && /FBAN|FBAV|FB_IAB|Instagram|Line\/|; wv\)/.test(userAgent)) {
    return [
      "Open the menu of this window.",
      `Choose “Open in browser”, or open this page in ${isApple ? "Safari" : "Chrome"} yourself.`,
      "Choose “Install app” in this menu again.",
    ];
  }
  if (isApple) {
    return [
      "Tap the browser's Share button. It may be behind the ⋯ button.",
      "Choose “Add to Home Screen”. You may need to scroll down.",
      "Tap “Add”.",
    ];
  }
  if (isAndroid) {
    return [
      "Open the browser's menu.",
      "Choose “Install app” or “Add to Home screen”.",
      "Confirm with “Install” or “Add”.",
    ];
  }
  if (/Firefox\//.test(userAgent)) {
    return ["Open this page in Chrome or Edge.", "Choose “Install app” in this menu again."];
  }
  if (/Macintosh/.test(userAgent) && !/Chrome\//.test(userAgent)) {
    return [
      "Open the File menu at the top of the screen.",
      "Choose “Add to Dock”.",
      "Click “Add”.",
    ];
  }
  return [
    "Look for the install icon at the end of the address bar, or for “Install” in the browser's menu.",
    "Confirm with “Install”.",
  ];
}
