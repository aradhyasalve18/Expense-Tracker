import { useEffect, useMemo, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { currentMonthKey, fmtMonth, monthDays, shiftMonth, todayISO } from "../lib/utils";

// Month header with arrows and a scrollable row of days. Days that have expenses show a dot.
export default function DayStrip({ month, onMonthChange, selected, onSelect, activeDates }) {
  const days = useMemo(() => monthDays(month), [month]);
  const today = todayISO();
  const isCurrent = month === currentMonthKey();
  const listRef = useRef(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const target = list.querySelector("[data-focus='true']");
    if (target) list.scrollLeft = target.offsetLeft - list.clientWidth / 2 + target.clientWidth / 2;
  }, [month, selected]);

  return (
    <div className="strip">
      <div className="strip-head">
        <button type="button" className="icon-btn" onClick={() => onMonthChange(shiftMonth(month, -1))} aria-label="Previous month">
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <h2 className="strip-title">{fmtMonth(month, true)}</h2>
        <button type="button" className="icon-btn" onClick={() => onMonthChange(shiftMonth(month, 1))} disabled={isCurrent} aria-label="Next month">
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="strip-days" ref={listRef}>
        {days.map((d) => {
          const on = selected === d.date;
          const focus = on || (!selected && isCurrent && d.date === today);
          return (
            <button
              key={d.date}
              type="button"
              data-focus={focus}
              className={`strip-day ${on ? "strip-day-on" : ""} ${d.date === today ? "strip-day-today" : ""}`}
              aria-pressed={on}
              aria-label={`${d.weekday} ${d.day}${activeDates.has(d.date) ? ", has expenses" : ""}`}
              onClick={() => onSelect(on ? null : d.date)}
            >
              <span className="strip-wd">{d.weekday}</span>
              <span className="strip-num">{d.day}</span>
              <span className={`strip-dot ${activeDates.has(d.date) ? "strip-dot-on" : ""}`} aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
