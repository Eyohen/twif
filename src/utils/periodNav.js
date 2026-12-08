import { reportRange } from '../components/oms/ReportPeriodFilter';
import { initialCustomRange } from '../components/oms/PeriodFilter';

// The date range an Overview is showing, in the form a banner carries to the page
// it opens: the choice (today, yesterday, week, month, year, custom) and the days
// it covers, so a page that has no such choice can still open on exactly them.
export const periodParams = (period, customFrom, customTo) => {
  const { from, to } = reportRange(period, customFrom, customTo);
  return { period, from, to };
};

// What a page opens on. A choice the page offers is used as it is; one it does
// not offer (This Year on a page without it, Yesterday on another) becomes a custom
// range over the same days. With nothing carried over the page keeps its own default.
export const periodFromParams = (search, supported, fallback = 'all') => {
  const params = new URLSearchParams(typeof search === 'string' ? search : search?.toString?.() || '');
  const requested = params.get('period');
  const from = params.get('from');
  const to = params.get('to');
  const range = from && to ? { from, to } : initialCustomRange();
  if (!requested) return { period: fallback, range };
  if (supported.includes(requested)) return { period: requested, range };
  if (from && to) return { period: 'custom', range };
  return { period: fallback, range };
};
