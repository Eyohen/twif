import { todayIso } from '../../utils/oms';

// The Owner's and Admin's Reports filter. It looks and behaves like the one on
// the Overview, with the options in this order: Yesterday first, Custom last.
export const REPORT_PERIODS = [
  ['lastMonth', 'Last Month'],
  ['lastWeek', 'Last Week'],
  ['yesterday', 'Yesterday'],
  ['today', 'Today'],
  ['week', 'This Week'],
  ['month', 'This Month'],
  ['year', 'This Year'],
  ['custom', 'Custom'],
];

const isoOf = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

// The first and last calendar day of each choice: yesterday is the day before
// today, the week runs Monday to Sunday, the month and year to their last day.
export const reportRange = (period, customFrom, customTo) => {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const at = (year, month, day) => isoOf(new Date(year, month, day, 12));
  const y = today.getFullYear();
  const m = today.getMonth();
  if (period === 'yesterday') { const day = at(y, m, today.getDate() - 1); return { from: day, to: day }; }
  if (period === 'week' || period === 'lastWeek') {
    const monday = today.getDate() - ((today.getDay() + 6) % 7) - (period === 'lastWeek' ? 7 : 0);
    return { from: at(y, m, monday), to: at(y, m, monday + 6) };
  }
  if (period === 'month') return { from: at(y, m, 1), to: at(y, m + 1, 0) };
  if (period === 'lastMonth') return { from: at(y, m - 1, 1), to: at(y, m, 0) };
  if (period === 'year') return { from: at(y, 0, 1), to: at(y, 11, 31) };
  if (period === 'custom') return { from: customFrom, to: customTo || customFrom };
  const day = isoOf(today);
  return { from: day, to: day };
};

export default function ReportPeriodFilter({ period, onPeriod, from, to, onFrom, onTo }) {
  return (
    <div className="owner-period-filter" role="group" aria-label="Report period">
      {REPORT_PERIODS.map(([key, label]) => (
        <button key={key} type="button" className={period === key ? 'active' : ''} aria-pressed={period === key} onClick={() => onPeriod(key)}>{label}</button>
      ))}
      {period === 'custom' && (
        <div className="owner-custom-range">
          <input type="date" aria-label="From date" value={from} max={to} onChange={(event) => onFrom(event.target.value)} />
          <span>→</span>
          <input type="date" aria-label="To date" value={to} min={from} max={todayIso()} onChange={(event) => onTo(event.target.value)} />
        </div>
      )}
    </div>
  );
}
