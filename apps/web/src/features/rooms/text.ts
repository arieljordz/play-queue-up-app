export function devicesText(count: number) {
  if (count === 0) return "Nobody here";
  return count === 1 ? "1 device" : `${count} devices`;
}
