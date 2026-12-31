/** 754 seconds as "12:34", an hour and more as "1:02:03". */
export function formatTime(seconds: number) {
  const s = String(seconds % 60).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${s}` : `${minutes}:${s}`;
}

/** For a whole list, such as "4 h 5 min". */
export function formatLong(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours.toLocaleString("en")} h`, (rest || !hours) && `${rest} min`]
    .filter(Boolean)
    .join(" ");
}

export function greeting(hour = new Date().getHours()) {
  return hour < 5 || hour >= 18 ? "Good evening" : hour < 12 ? "Good morning" : "Good afternoon";
}
