import { useState } from 'react';
import { CheckCircle, Mail, PackageCheck } from 'lucide-react';
import { api } from '../../lib/api';
import { formatMoment } from '../../utils/oms';

// What the Store Manager does once Production has marked an order Ready:
// tell the customer it is ready (an email, and a place on the collection
// to-do), then mark it collected when they come for it. Nobody else sees the
// buttons; everyone sees where the order has got to.
const button = {
  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 16px', border: '1px solid #1a1611',
  borderRadius: 8, fontSize: 13, fontWeight: 700, background: '#1a1611', color: '#fff', cursor: 'pointer', fontFamily: 'inherit',
};
const quiet = { ...button, background: '#fff', color: '#1a1611', border: '1px solid #ddd5c8' };

export default function CollectionActions({ invoiceNumber, sheet = {}, canAct, onChanged }) {
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState({ text: '', tone: 'ok' });
  const ready = ['Ready', 'Ready for Collection'].includes(sheet.status);
  const collected = sheet.status === 'Completed' && sheet.collectedAt;
  if (!ready && !collected) return null;

  const run = async (kind, path, body = {}) => {
    setBusy(kind);
    setMessage({ text: '', tone: 'ok' });
    try {
      const response = await api.post(`/oms/jobs/${encodeURIComponent(invoiceNumber)}/${path}`, body);
      const next = response.data?.data?.orderSheet;
      if (next) onChanged?.(next);
      setMessage({ text: response.data?.message || 'Saved', tone: 'ok' });
    } catch (error) {
      setMessage({ text: error.response?.data?.message || 'That could not be saved. Try again.', tone: 'error' });
    } finally {
      setBusy('');
    }
  };

  return (
    <section className="os-card" aria-label="Collection" data-testid="collection-actions">
      <div className="os-card-head">
        <PackageCheck size={18} strokeWidth={1.6} />
        <div>
          <strong>Collection</strong>
          <p>{collected
            ? `Collected ${formatMoment(sheet.collectedAt)}${sheet.collectedBy ? ` · marked by ${sheet.collectedBy}` : ''}`
            : sheet.collectionNotifiedAt
              ? `Customer told ${formatMoment(sheet.collectionNotifiedAt)}${sheet.collectionNotifiedBy ? ` by ${sheet.collectionNotifiedBy}` : ''}. Waiting for them to collect.`
              : 'Production has finished this order. Tell the customer it is ready.'}</p>
        </div>
      </div>
      <div className="os-card-body" style={{ gap: 10 }}>
        {canAct && !collected ? (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {!sheet.collectionNotifiedAt ? (
              <button type="button" style={button} disabled={!!busy} onClick={() => run('notify', 'ready-for-collection')}>
                <Mail size={14} /> {busy === 'notify' ? 'Sending…' : 'Ready for Collection'}
              </button>
            ) : (
              <button type="button" style={quiet} disabled={!!busy} onClick={() => run('notify', 'ready-for-collection', { resend: true })}>
                <Mail size={14} /> {busy === 'notify' ? 'Sending…' : 'Resend email'}
              </button>
            )}
            <button type="button" style={sheet.collectionNotifiedAt ? button : quiet} disabled={!!busy} onClick={() => run('collect', 'collected')}>
              <CheckCircle size={14} /> {busy === 'collect' ? 'Saving…' : 'Mark Collected'}
            </button>
          </div>
        ) : null}
        {message.text ? <p role="status" style={{ margin: 0, fontSize: 13, color: message.tone === 'error' ? '#8a3520' : '#2a7d4f' }}>{message.text}</p> : null}
        {Array.isArray(sheet.collectionLog) && sheet.collectionLog.length ? (
          <ul style={{ margin: 0, padding: 0, listStyle: 'none', fontSize: 12, color: '#5a4e42' }}>
            {sheet.collectionLog.map((entry, index) => (
              <li key={`${entry.at}-${index}`}>{entry.action} · {entry.by} · {formatMoment(entry.at)}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
