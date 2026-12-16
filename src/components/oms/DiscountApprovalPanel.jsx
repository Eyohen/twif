import { useState } from 'react';
import { BadgePercent, CheckCircle, XCircle } from 'lucide-react';
import { api } from '../../lib/api';
import { formatMoment } from '../../utils/oms';

// A manual discount waits for an Owner or Admin. They see Approve and Reject (each
// is two taps: choose it, then confirm it, so a slip cannot decide it). The Store
// Manager and everyone else see where the discount stands, read-only.
const box = (tone) => ({
  display: 'flex', flexDirection: 'column', gap: 10, padding: '14px 16px', borderRadius: 10, fontSize: 13,
  border: `1px solid ${tone.border}`, background: tone.bg, color: tone.text,
});
const TONES = {
  Pending: { border: '#f0d9a8', bg: '#fffbf0', text: '#7a6030' },
  Rejected: { border: '#f0c8b8', bg: '#fff5f0', text: '#8a3520' },
  Approved: { border: '#cfe8d8', bg: '#f0faf4', text: '#2a7d4f' },
};
const action = { display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', border: '1px solid #1a1611', background: '#1a1611', color: '#fff' };
const quiet = { ...action, background: '#fff', color: '#1a1611', border: '1px solid #ddd5c8' };

export function discountIsOpen(invoice) {
  const status = invoice?.discountApproval?.status;
  return Boolean(status) && status !== 'Approved';
}

export default function DiscountApprovalPanel({ invoice, canDecide, onChanged }) {
  const record = invoice?.discountApproval;
  const [choice, setChoice] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!record) return null;

  const decide = async () => {
    setBusy(true);
    setError('');
    try {
      const response = await api.patch(`/oms/invoices/${encodeURIComponent(invoice.invoiceNumber)}/discount-approval`, { decision: choice, signature: record.signature, note: choice === 'reject' ? note : '' });
      setChoice(null);
      setNote('');
      onChanged?.(response.data?.data?.invoice);
    } catch (failure) {
      setError(failure.response?.data?.message || 'That could not be saved. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Discount approval" data-testid="discount-approval" style={box(TONES[record.status] || TONES.Pending)}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 700 }}>
        <BadgePercent size={16} />
        {record.status === 'Pending' && 'Discount waiting for approval'}
        {record.status === 'Rejected' && 'Discount rejected'}
        {record.status === 'Approved' && 'Discount approved'}
      </div>
      <p style={{ margin: 0 }}>
        {record.status === 'Pending' && `Entered by ${record.requestedBy || 'the Store Manager'}${record.requestedAt ? ` on ${formatMoment(record.requestedAt)}` : ''}. This invoice cannot be sent or downloaded until an Owner or Admin approves it.`}
        {record.status === 'Rejected' && `Rejected by ${record.decidedBy || 'an Owner or Admin'}${record.decidedAt ? ` on ${formatMoment(record.decidedAt)}` : ''}.${record.note ? ` Note: ${record.note}` : ''} The invoice stays locked. Change the discount to ask again.`}
        {record.status === 'Approved' && `Approved by ${record.decidedBy || 'an Owner or Admin'}${record.decidedAt ? ` on ${formatMoment(record.decidedAt)}` : ''}. Changing the discount sends it back for approval.`}
      </p>
      {canDecide && record.status === 'Pending' ? (
        choice ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {choice === 'reject' ? (
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600 }}>
                Note for the Store Manager (optional)
                <textarea value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} rows={2} style={{ fontFamily: 'inherit', fontSize: 13, padding: 8, borderRadius: 6, border: '1px solid #ddd5c8' }} />
              </label>
            ) : null}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" style={action} disabled={busy} onClick={decide}>
                {busy ? 'Saving…' : choice === 'approve' ? 'Confirm approval' : 'Confirm rejection'}
              </button>
              <button type="button" style={quiet} disabled={busy} onClick={() => { setChoice(null); setNote(''); }}>Cancel</button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" style={action} onClick={() => setChoice('approve')}><CheckCircle size={14} /> Approve discount</button>
            <button type="button" style={quiet} onClick={() => setChoice('reject')}><XCircle size={14} /> Reject discount</button>
          </div>
        )
      ) : null}
      {error ? <p role="alert" style={{ margin: 0, color: '#8a3520' }}>{error}</p> : null}
    </section>
  );
}
