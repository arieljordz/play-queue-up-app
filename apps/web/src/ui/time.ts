/** 754 seconds as "12:34", an hour and more as "1:02:03". */
export function formatTime(seconds: number) {
  const s = String(seconds % 60).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${s}` : `${minutes}:${s}`;
}
