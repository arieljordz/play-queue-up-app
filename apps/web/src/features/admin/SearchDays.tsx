import type { UsageReport } from "@pqu/shared";
import { useState } from "react";

type Props = Pick<UsageReport, "days" | "perDay">;

/** The day is one in California, so it is not turned into the device's own. */
const dayText = (day: string) =>
  new Date(day).toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" });
const searchesText = (count: number) =>
  `${count.toLocaleString("en")} ${count === 1 ? "search" : "searches"}`;

/** Searches per day against the daily limit, as bars and as a table (A7). */
export default function SearchDays({ days, perDay }: Props) {
  const [shown, setShown] = useState<number | null>(null);
  const last = days.length - 1;
  const nameOf = (index: number) => (index === last ? "Today" : dayText(days[index]!.day));
  // The limit may have been higher on earlier days.
  const top = Math.max(perDay, ...days.map(({ searches }) => searches));
  const picked = shown ?? last;

  return (
    <div className="space-y-2">
      <p className="text-sm">
        <span className="font-medium">{nameOf(picked)}</span>
        <span className="text-muted">: {searchesText(days[picked]!.searches)}</span>
      </p>
      {/* The table below says the same. */}
      <div aria-hidden>
        <div className="relative h-32 border-b border-muted" onPointerLeave={() => setShown(null)}>
          <div
            className="absolute inset-x-0 border-t border-dashed border-muted"
            style={{ bottom: `${(perDay / top) * 100}%` }}
          />
          <div className="absolute inset-0 flex">
            {days.map(({ day, searches }, index) => (
              // The whole column can be pointed at or tapped, not only its bar.
              <div
                key={day}
                onPointerEnter={() => setShown(index)}
                onPointerDown={() => setShown(index)}
                className="flex h-full flex-1 items-end justify-center px-px hover:bg-hover"
              >
                <div
                  className={`w-full max-w-6 rounded-t ${index === picked ? "bg-ink" : "bg-muted"}`}
                  style={{
                    height: `${(searches / top) * 100}%`,
                    minHeight: searches > 0 ? 2 : 0,
                  }}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-1 flex justify-between text-xs text-muted">
          <span>{nameOf(0)}</span>
          <span>Today</span>
        </div>
      </div>
      <p className="text-xs text-muted">
        Dashed line: the limit of {perDay.toLocaleString("en")} a day. Days are those of California,
        as YouTube counts them.
      </p>
      <details className="text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center underline">
          Show as a table
        </summary>
        <table className="w-full">
          <thead>
            <tr className="border-b border-line text-left">
              <th className="py-1 font-medium">Day</th>
              <th className="py-1 text-right font-medium">Searches</th>
            </tr>
          </thead>
          <tbody>
            {days.map(({ day, searches }, index) => (
              <tr key={day} className="border-b border-line">
                <td className="py-1">{nameOf(index)}</td>
                <td className="py-1 text-right tabular-nums">{searches.toLocaleString("en")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
