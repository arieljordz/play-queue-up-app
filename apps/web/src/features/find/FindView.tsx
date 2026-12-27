import { parseLink, withWord } from "@pqu/shared";
import { useQuery } from "@tanstack/react-query";
import { Captions, MicVocal, Search } from "lucide-react";
import { useDeferredValue, type FormEvent } from "react";
import { searchesLeftQuery } from "../../app/queries";
import Button from "../../ui/Button";
import Chip from "../../ui/Chip";
import Message from "../../ui/Message";
import { setFind, useFind } from "./findStore";
import LibraryList from "./LibraryList";
import LinkResult from "./LinkResult";
import SearchResults from "./SearchResults";

const FEW = 10;
/** Added to what is typed, in one tap (F9). */
const WORDS = [
  { word: "karaoke", label: "Karaoke", icon: MicVocal },
  { word: "lyrics", label: "Lyrics", icon: Captions },
];

/** One box: typing filters the library, Enter searches YouTube, and links are opened. */
export default function FindView() {
  const { text, search } = useFind();
  const link = parseLink(text);
  const filter = useDeferredValue(text.trim());
  const { data: left } = useQuery(searchesLeftQuery);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!link && text.trim()) setFind({ search: text.trim() });
  };

  return (
    <div className="space-y-4">
      <form onSubmit={submit} role="search" className="flex gap-2">
        <input
          type="search"
          aria-label="Search, or paste a YouTube link"
          placeholder="Search or paste a link"
          maxLength={2000}
          enterKeyHint="search"
          value={text}
          onChange={(event) => setFind({ text: event.target.value, search: null })}
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-muted bg-transparent px-3 text-base"
        />
        <Button
          type="submit"
          icon={Search}
          className="max-[22rem]:[&>svg]:hidden"
          disabled={!text.trim() || link !== null}
        >
          <span>
            <span className="max-sm:sr-only">Search </span>YouTube
          </span>
        </Button>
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
      {left !== undefined && left <= FEW && (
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
