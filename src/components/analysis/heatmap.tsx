import { Card } from "@/components/ui/card";
import type { Analysis, RatedTopic } from "@/lib/analysis/analyse";
import { cn, plural } from "@/lib/utils";

const HEAT = ["", "bg-heat-1", "bg-heat-2", "bg-heat-3"];
/** One question stays pale, even where no topic has more. */
const heat = (count: number, most: number) =>
  HEAT[Math.ceil((count / Math.max(most, 3)) * 3)];

/** A real table, so it also works without seeing the colours. */
export function Heatmap({
  topics,
  years,
}: {
  topics: RatedTopic[];
  years: Analysis["years"];
}) {
  const asked = topics.filter(({ sources }) => sources.length > 0);
  if (asked.length === 0) return null;
  const rows = asked.map(({ id, title, sources }) => ({
    id,
    title,
    cells: years.map(
      ({ year }) => sources.filter((source) => source.year === year).length,
    ),
  }));
  const most = Math.max(...rows.flatMap(({ cells }) => cells));
  return (
    <section aria-labelledby="heatmap" className="flex flex-col gap-4">
      <h2 id="heatmap" className="text-2xl font-semibold">
        Topics by year
      </h2>
      <Card solid className="flex flex-col gap-4 p-4 sm:p-6">
        <p className="text-muted">
          The number of questions on each topic. A stronger color means more.
          Topics that were never asked are left out.
        </p>
        <div
          role="region"
          aria-label="Table of topics by year"
          tabIndex={0}
          className="max-h-[32rem] overflow-auto"
        >
          <table className="w-full border-separate border-spacing-0.5 text-base">
            <thead>
              <tr>
                <th
                  scope="col"
                  className="sticky top-0 left-0 z-20 min-w-32 bg-surface p-2 text-left"
                >
                  Topic
                </th>
                {years.map(({ year, papers }) => (
                  <th
                    key={year}
                    scope="col"
                    className="sticky top-0 z-10 min-w-16 bg-surface p-2 tabular-nums"
                  >
                    {year ?? "No year"}
                    {papers > 1 && (
                      <span className="block text-sm font-normal whitespace-nowrap text-muted">
                        {plural(papers, "paper")}
                      </span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ id, title, cells }) => (
                <tr key={id}>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 max-w-40 bg-surface p-2 text-left font-medium sm:max-w-72"
                  >
                    {title}
                  </th>
                  {cells.map((count, i) => (
                    <td
                      key={years[i]!.year}
                      title={`${title}, ${years[i]!.year ?? "no year"}: ${plural(count, "question")}`}
                      className={cn(
                        "h-11 rounded-sm text-center tabular-nums",
                        count === 0 ? "text-muted" : heat(count, most),
                      )}
                    >
                      {count}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </section>
  );
}
