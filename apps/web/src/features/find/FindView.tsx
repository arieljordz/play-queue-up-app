import { FEW_SEARCHES, parseLink, withWord } from "@pqu/shared";
import { useQuery } from "@tanstack/react-query";
import { Captions, MicVocal } from "lucide-react";
import { useDeferredValue, useEffect, useRef } from "react";
import { searchesLeftQuery } from "../../app/queries";
import Chip from "../../ui/Chip";
import Message from "../../ui/Message";
import { useIsWide } from "../../ui/useIsWide";
import { setFind, useFind } from "./findStore";
import LibraryList from "./LibraryList";
import LinkResult from "./LinkResult";
import SearchBox from "./SearchBox";
import SearchResults from "./SearchResults";

/** Added to what is typed, in one tap (F9). */
const WORDS = [
  { word: "karaoke", label: "Karaoke", icon: MicVocal },
  { word: "lyrics", label: "Lyrics", icon: Captions },
];

/** The library, or what the search box asks for. On wide screens that box is above it. */
export default function FindView() {
  const { text, search, view, sort, order } = useFind();
  const link = parseLink(text);
  const filter = useDeferredValue(text.trim());
  const { data: left } = useQuery(searchesLeftQuery);

  const isWide = useIsWide();
  const root = useRef<HTMLDivElement>(null);
  // Something else is shown, so start at its top. Not on opening the page.
  const shows = [filter, search, view, sort, order].join("\n");
  const shown = useRef(shows);
  useEffect(() => {
    if (shown.current === shows) return;
    shown.current = shows;
    const top = root.current!.getBoundingClientRect().top;
    const box = root.current!.querySelector('[role="search"]');
    if (!box) root.current!.closest("[data-scroll]")!.scrollTop = 0;
    else if (box.getBoundingClientRect().top > top + 20) root.current!.scrollIntoView();
  }, [shows]);

  return (
    <div ref={root} className="space-y-2">
      {!isWide && <SearchBox className="stick -mx-2 px-2" />}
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
