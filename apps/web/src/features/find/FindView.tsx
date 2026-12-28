import { FEW_SEARCHES, parseLink, withWord } from "@pqu/shared";
import { useQuery } from "@tanstack/react-query";
import { Captions, MicVocal, Search, X } from "lucide-react";
import { useDeferredValue, useEffect, useRef, type FormEvent } from "react";
import { searchesLeftQuery } from "../../app/queries";
import Button from "../../ui/Button";
import Chip from "../../ui/Chip";
import IconButton from "../../ui/IconButton";
import Message from "../../ui/Message";
import { setFind, useFind } from "./findStore";
import LibraryList from "./LibraryList";
import LinkResult from "./LinkResult";
import SearchResults from "./SearchResults";

/** Added to what is typed, in one tap (F9). */
const WORDS = [
  { word: "karaoke", label: "Karaoke", icon: MicVocal },
  { word: "lyrics", label: "Lyrics", icon: Captions },
];

/** One box: typing filters the library, Enter searches YouTube, and links are opened. */
export default function FindView() {
  const { text, search, view, sort, order } = useFind();
  const link = parseLink(text);
  const filter = useDeferredValue(text.trim());
  const { data: left } = useQuery(searchesLeftQuery);

  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLInputElement>(null);
  // Something else is shown, so start at its top. Not on opening the page.
  const shows = [filter, search, view, sort, order].join("\n");
  const shown = useRef(shows);
  useEffect(() => {
    if (shown.current === shows) return;
    shown.current = shows;
    if (box.current!.getBoundingClientRect().top > root.current!.getBoundingClientRect().top + 20)
      root.current!.scrollIntoView();
  }, [shows]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!link && text.trim()) setFind({ search: text.trim() });
  };

  return (
    <div ref={root} className="space-y-2">
      <form onSubmit={submit} role="search" className="stick -mx-2 flex gap-2 px-2 py-2">
        <div className="relative min-w-0 flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-3 left-3 size-5 text-muted"
          />
          <input
            ref={box}
            type="search"
            aria-label="Search, or paste a YouTube link"
            placeholder="Search or paste a link"
            maxLength={2000}
            enterKeyHint="search"
            value={text}
            onChange={(event) => setFind({ text: event.target.value, search: null })}
            className="search-box min-h-11 w-full rounded-lg border border-muted bg-transparent pr-11 pl-10 text-base [&::-webkit-search-cancel-button]:hidden"
          />
          {text && (
            <IconButton
              icon={X}
              label="Clear the search"
              className="absolute top-0 right-0"
              onClick={() => {
                setFind({ text: "", search: null });
                box.current!.focus();
              }}
            />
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
      {!link && text.trim() && (
        <div role="group" aria-label="Search YouTube for" className="flex flex-wrap gap-2">
          {WORDS.map(({ word, label, icon: Icon }) => {
            const wanted = withWord(text, word);
            return (
              <Chip
                key={word}
                aria-pressed={search === wanted}
                onClick={() => setFind({ search: wanted })}
              >
                <Icon aria-hidden className="size-4" />
                {label}
              </Chip>
            );
          })}
        </div>
      )}
      {left !== undefined && left <= FEW_SEARCHES && (
        <Message look="info">
          {left === 0
            ? "No YouTube searches are left for today."
            : `Only ${left} YouTube ${left === 1 ? "search is" : "searches are"} left for today.`}{" "}
          Pasting a YouTube link always works.
        </Message>
      )}
      {link ? (
        <LinkResult key={text} text={text.trim()} />
      ) : search ? (
        <SearchResults q={search} />
      ) : (
        <LibraryList q={filter} />
      )}
    </div>
  );
}
