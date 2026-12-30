import { ListMusic } from "lucide-react";

/** Four pictures, or one when there are fewer. */
export default function Cover({ urls }: { urls: string[] }) {
  if (urls.length === 0) {
    return (
      <span className="flex aspect-square items-center justify-center bg-raised text-muted">
        <ListMusic aria-hidden className="size-8" />
      </span>
    );
  }
  const shown = urls.length < 4 ? urls.slice(0, 1) : urls;
  return (
    <span className={`grid aspect-square bg-raised ${shown.length > 1 ? "grid-cols-2" : ""}`}>
      {shown.map((url) => (
        <img
          key={url}
          src={url}
          alt=""
          loading="lazy"
          className="aspect-square w-full object-cover"
        />
      ))}
    </span>
  );
}
