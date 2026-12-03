import { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';
import { api } from '../../lib/api';

// How well stores keep the delivery date their Store Manager chose: an order
// marked ready on or before it is On Time, after it is Delayed. The server works
// it out and answers only for the stores the signed-in person may see, so a Store
// Manager gets their own store and nobody else's.
const percent = (value) => (value === null || value === undefined ? '—' : `${value}%`);

export default function LeadTimePerformance({ mode = 'own', from = '', to = '' }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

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
        <strong>{mode === 'own' ? 'Lead-Time Performance' : 'Store Lead-Time Performance'}</strong>
        <p>Orders marked Ready, against the delivery date the Store Manager chose.</p>
      </div>
    </div>
  );

  const label = mode === 'own' ? 'Lead-Time Performance' : 'Store Lead-Time Performance';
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
    <div className="os-card lead-time-panel" aria-label="Store Lead-Time Performance">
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
