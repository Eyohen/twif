import { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';
import { api } from '../../lib/api';
import { reportRange } from './ReportPeriodFilter';

// The choices of the Production Manager's own filter: the standard ones, with All Time before Custom.
const OWN_PERIODS = [['lastMonth', 'Last Month'], ['lastWeek', 'Last Week'], ['yesterday', 'Yesterday'], ['today', 'Today'], ['week', 'This Week'], ['month', 'This Month'], ['year', 'This Year'], ['all', 'All Time'], ['custom', 'Custom']];

// How well stores keep the delivery date their Store Manager chose: an order
// marked ready on or before it is On Time, after it is Delayed. The server works
// it out and answers only for the stores the signed-in person may see, so a Store
// Manager gets their own store and nobody else's.
// "22 Dec 2026", from a YYYY-MM-DD day.
const dayLabel = (iso) => {
  const at = new Date(`${iso}T12:00:00`);
  return Number.isNaN(at.getTime()) ? iso : at.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};
// The period a report section is showing, in words.
const periodWords = (from, to) => {
  if (from && to) return from === to ? `on ${dayLabel(from)}` : `from ${dayLabel(from)} to ${dayLabel(to)}`;
  if (from) return `from ${dayLabel(from)}`;
  if (to) return `up to ${dayLabel(to)}`;
  return '';
};
const percent = (value) => (value === null || value === undefined ? '—' : `${value}%`);

export default function LeadTimePerformance({ mode = 'own', from: reportFrom = '', to: reportTo = '', audience = 'store', followPage = false, ownFilter: selfFiltered = false }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  // On a Store Manager's own Overview the section has a range of its own: all
  // time, or the orders marked Ready between two dates. In the Reports the page's
  // own filters are used, so there is no second filter there.
  const [scope, setScope] = useState('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const own = mode === 'own';
  // A Store Manager's section follows the Overview's own period filter, so it has none of its own.
  // The Production Manager's per-store report keeps a filter of its own, as production
  // is not tied to the Overview's period; the Owner's and Admin's follow the page.
  const ownFilter = (own && !followPage) || (!own && selfFiltered);
  const usesOwnRange = ownFilter;
  const picked = scope === 'all' ? { from: '', to: '' } : reportRange(scope, customFrom, customTo);
  const from = usesOwnRange ? (scope === 'custom' ? customFrom : picked.from) : reportFrom;
  const to = usesOwnRange ? (scope === 'custom' ? customTo : picked.to) : reportTo;

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setFailed(false);
    api.get('/oms/stats/lead-time', { params: { ...(from ? { from } : {}), ...(to ? { to } : {}) } })
      .then((response) => { if (!cancelled) setData(response.data?.data || null); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [from, to]);

  const head = (
    <div className="os-card-head">
      <Timer size={16} strokeWidth={1.5} style={{ color: '#c97b08' }} />
      <div>
        <strong>{own ? 'Lead-Time Performance' : 'Store Manager Lead-Time Performance'}</strong>
        <p data-testid="lead-time-period">{!own || followPage
          ? `Orders marked Ready ${periodWords(from, to)}, against the delivery date the Store Manager chose.`.replace('Ready ,', 'Ready,')
          : audience === 'production'
          ? `Orders Production marked Ready${scope === 'custom' && (customFrom || customTo) ? ` ${customFrom ? `from ${customFrom} ` : ''}${customTo ? `to ${customTo}` : ''}` : ''}, against the delivery date the Store Manager chose. All stores.`
          : own && scope === 'custom' && (customFrom || customTo)
            ? `Orders marked Ready ${customFrom ? `from ${customFrom} ` : ''}${customTo ? `to ${customTo} ` : ''}against the delivery date you chose.`
            : 'Orders marked Ready, against the delivery date the Store Manager chose.'}</p>
      </div>
      {ownFilter ? (
        <div className="lead-time-range" style={{ marginLeft: 'auto', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <select value={scope} onChange={(event) => setScope(event.target.value)} aria-label="Lead-time period">
            {OWN_PERIODS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          {scope === 'custom' ? (
            <>
              <input type="date" value={customFrom} max={customTo || undefined} onChange={(event) => setCustomFrom(event.target.value)} aria-label="Lead-time from" />
              <span>→</span>
              <input type="date" value={customTo} min={customFrom || undefined} onChange={(event) => setCustomTo(event.target.value)} aria-label="Lead-time to" />
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  const label = mode === 'own' ? 'Lead-Time Performance' : 'Store Manager Lead-Time Performance';
  if (failed) return <div className="os-card lead-time-panel" aria-label={label}>{head}<p className="os-card-body" style={{ color: '#8a3520' }}>Lead-time performance could not be loaded.</p></div>;
  if (!data) return <div className="os-card lead-time-panel" aria-label={label}>{head}<p className="os-card-body" style={{ color: '#8a7a6a' }}>Loading…</p></div>;

  if (mode === 'own') {
    const { total } = data;
    const cards = [
      ['Orders marked Ready', total.ready],
      ['On Time', total.onTime],
      ['Delayed', total.delayed],
      ['On-Time', percent(total.onTimePercent)],
      ['Delayed', percent(total.delayedPercent)],
    ];
    return (
      <div className="os-card lead-time-panel" aria-label="Lead-Time Performance">
        {head}
        <div className="os-card-body lead-time-cards">
          {cards.map(([label, value], index) => (
            <div key={`${label}-${index}`} className={`lead-time-card${label === 'On Time' || (label === 'On-Time') ? ' is-on-time' : ''}${label === 'Delayed' ? ' is-delayed' : ''}`}>
              <strong>{value}</strong>
              <span>{index >= 3 ? `${label} completion` : label}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="os-card lead-time-panel" aria-label="Store Manager Lead-Time Performance">
      {head}
      <div className="os-card-body" style={{ overflowX: 'auto' }}>
        <table className="lead-time-table">
          <thead>
            <tr>{['Store', 'Orders marked Ready', 'On Time', 'Delayed', 'On-Time %', 'Delayed %'].map((heading) => <th key={heading}>{heading}</th>)}</tr>
          </thead>
          <tbody>
            {data.stores.map((row) => (
              <tr key={row.store}>
                <td>{row.name}</td>
                <td>{row.ready}</td>
                <td className="is-on-time">{row.onTime}</td>
                <td className="is-delayed">{row.delayed}</td>
                <td className="is-on-time">{percent(row.onTimePercent)}</td>
                <td className="is-delayed">{percent(row.delayedPercent)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>All stores</td><td>{data.total.ready}</td><td className="is-on-time">{data.total.onTime}</td><td className="is-delayed">{data.total.delayed}</td>
              <td className="is-on-time">{percent(data.total.onTimePercent)}</td><td className="is-delayed">{percent(data.total.delayedPercent)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
