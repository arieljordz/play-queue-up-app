let loading: Promise<typeof YT> | undefined;

/** Loads YouTube's IFrame API once. A failed load can be tried again. */
export function loadYouTube(): Promise<typeof YT> {
  loading ??= new Promise<typeof YT>((resolve, reject) => {
    const target = window as Window & { onYouTubeIframeAPIReady?: () => void };
    target.onYouTubeIframeAPIReady = () => resolve(YT);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      script.remove();
      loading = undefined;
      reject(new Error("YouTube's player could not be loaded"));
    };
    document.head.append(script);
  });
  return loading;
}
