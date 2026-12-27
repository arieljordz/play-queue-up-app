import { parseLink } from "@pqu/shared";
import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, type FormEvent } from "react";
import { searchesLeftQuery } from "../../app/queries";
import Button from "../../ui/Button";
import Message from "../../ui/Message";
import { setFind, useFind } from "./findStore";
import LibraryList from "./LibraryList";
import LinkResult from "./LinkResult";
import SearchResults from "./SearchResults";

const FEW = 10;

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
      <form onSubmit={submit} role="search" className="flex flex-wrap gap-2">
        <input
          type="search"
          aria-label="Search, or paste a YouTube link"
          placeholder="Search, or paste a YouTube link"
          maxLength={2000}
          enterKeyHint="search"
          value={text}
          onChange={(event) => setFind({ text: event.target.value, search: null })}
          className="min-h-11 min-w-56 flex-1 rounded-lg border border-neutral-500 bg-transparent px-3 text-base"
        />
        <Button type="submit" disabled={!text.trim() || link !== null}>
          Search YouTube
        </Button>
      </form>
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
