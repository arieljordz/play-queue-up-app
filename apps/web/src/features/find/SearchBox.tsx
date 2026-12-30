import { parseLink } from "@pqu/shared";
import { Search, X } from "lucide-react";
import { useEffect, useRef, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router";
import Button from "../../ui/Button";
import IconButton from "../../ui/IconButton";
import { setFind, useFind } from "./findStore";

const FIND = "/room/find";
const KEYS = /Mac/.test(navigator.platform) ? "⌘ K" : "Ctrl K";

/** One box: typing filters the library, Enter searches YouTube, and links are opened. */
export default function SearchBox({ className = "" }: { className?: string }) {
  const text = useFind((state) => state.text);
  const link = parseLink(text);
  const box = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const openFind = () => {
    if (pathname !== FIND) void navigate(FIND);
  };

  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      if (event.key.toLowerCase() !== "k" || document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      box.current?.select();
    };
    document.addEventListener("keydown", focus);
    return () => document.removeEventListener("keydown", focus);
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (link || !text.trim()) return;
    setFind({ search: text.trim() });
    openFind();
  };

  return (
    <form onSubmit={submit} role="search" className={`flex gap-2 py-2 ${className}`}>
      <div className="relative min-w-0 flex-1 lg:max-w-xl">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-3.5 left-4 size-5 text-muted"
        />
        <input
          ref={box}
          type="search"
          aria-label="Search, or paste a YouTube link"
          aria-keyshortcuts="Control+K Meta+K"
          placeholder="Search or paste a YouTube link"
          maxLength={2000}
          enterKeyHint="search"
          value={text}
          onChange={(event) => {
            // What is typed on another page looks through everything.
            setFind({
              text: event.target.value,
              search: null,
              ...(pathname !== FIND && { view: "all" as const }),
            });
            openFind();
          }}
          className="search-box min-h-12 w-full rounded-full border border-transparent bg-raised pr-12 pl-12 text-base text-ellipsis [&::-webkit-search-cancel-button]:hidden"
        />
        {text ? (
          <IconButton
            icon={X}
            label="Clear the search"
            className="absolute top-0.5 right-1"
            onClick={() => {
              setFind({ text: "", search: null });
              box.current!.focus();
            }}
          />
        ) : (
          <kbd
            aria-hidden
            className="pointer-events-none absolute top-2.5 right-3 rounded-md bg-surface px-2 py-1 font-sans text-xs text-muted max-lg:hidden touch:hidden"
          >
            {KEYS}
          </kbd>
        )}
      </div>
      {text.trim() && !link && (
        <Button type="submit" icon={Search} className="max-[22rem]:[&>svg]:hidden">
          <span>
            <span className="max-sm:sr-only">Search </span>YouTube
          </span>
        </Button>
      )}
    </form>
  );
}
