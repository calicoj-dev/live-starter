import type { Option } from "@/lib/polls";

// A poll's results. `large` is for the room's screen.
export function Bars({ options, total, large }: { options: Option[]; total: number; large?: boolean }) {
  return (
    <ul className={large ? `grid gap-x-10 gap-y-5 tall:gap-y-8 ${options.length > 4 ? "lg:grid-cols-2" : ""}` : "space-y-4"}>
      {options.map((o) => {
        const share = total ? Math.round((o.votes / total) * 100) : 0;
        return (
          <li key={o.id}>
            <div className={`flex items-baseline justify-between gap-4 ${large ? "text-2xl tall:text-4xl" : ""}`}>
              <span className="min-w-0 break-words">{o.text}</span>
              <span className="shrink-0 font-semibold tabular-nums">{o.votes} <span className="font-normal opacity-70">({share}%)</span></span>
            </div>
            <div className={`mt-2 overflow-hidden rounded-full ${large ? "h-5 bg-white/15 tall:h-8" : "h-3 bg-stone-200"}`}>
              <div className="h-full rounded-full bg-accent transition-[width] duration-700 ease-out motion-reduce:transition-none" style={{ width: `${share}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
