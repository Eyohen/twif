import { useEffect, useState } from 'react';
import { ArrowLeft, Edit2, Undo2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useStores } from '../../utils/oms';

// The Inventory Manager's own list of stock adjustments sent for approval: what was asked,
// where it stands, and, until the Owner or Admin decides, a way to change it or take it back.
const PENDING = 'Pending Owner Approval';
const STATUS_LABEL = { [PENDING]: 'Pending approval', Approved: 'Approved', Rejected: 'Rejected', Recalled: 'Recalled' };
const TABS = ['Pending', 'All'];

// What a request is, for the list. A movement recorded with it is used; one sent before movements were
// recorded is read from its reason ("Add 20 yards at Lekki: ..."), and anything else is an item change.
const movementOf = (request) => {
  if (request.adjustment) return { ...request.adjustment, recorded: true };
  const match = /^(Add|Deduct)\s+([\d.,]+)\s+\S+\s+at\s+(.+?):/i.exec(request.reason || '');
  if (match) return { action: match[1].toLowerCase() === 'add' ? 'add' : 'deduct', amount: Number(match[2].replace(/,/g, '')), storeLabel: match[3], recorded: false };
  return null;
};

const when = (value) => {
  const at = new Date(value);
  return Number.isNaN(at.getTime()) ? '—' : at.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export default function StockAdjustmentsPage({ onBack, onChanged }) {
  const stores = useStores();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('Pending');
  const [message, setMessage] = useState({ text: '', tone: 'success' });
  const [editing, setEditing] = useState(null);
  const [recalling, setRecalling] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    return api.get('/oms/inventory-edit-requests')
      .then((response) => setRequests(response.data?.data?.requests || []))
      .catch((error) => setMessage({ text: error.response?.data?.message || 'Your adjustments could not be loaded.', tone: 'error' }))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const storeName = (key) => (key === 'storage' ? 'Storage' : stores.find((store) => store.key === key)?.name || key);
  const shown = tab === 'Pending' ? requests.filter((request) => request.status === PENDING) : requests;
  const pendingCount = requests.filter((request) => request.status === PENDING).length;

  const finish = async (text) => { setMessage({ text, tone: 'success' }); await load(); onChanged?.(); };
  const fail = async (error, fallback) => { setMessage({ text: error.response?.data?.message || fallback, tone: 'error' }); await load(); onChanged?.(); };

  const saveEdit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.patch(`/oms/inventory-edit-requests/${editing.id}`, { action: editing.action, amount: Number(editing.amount), store: editing.store, note: editing.note });
      setEditing(null);
      await finish('The adjustment was updated and is still waiting for approval.');
    } catch (error) {
      setEditing(null);
      await fail(error, 'The adjustment could not be updated.');
    } finally { setBusy(false); }
  };
  const recall = async () => {
    setBusy(true);
    try {
      await api.post(`/oms/inventory-edit-requests/${recalling.id}/recall`);
      setRecalling(null);
      await finish('The adjustment was recalled. It is no longer waiting for approval.');
    } catch (error) {
      setRecalling(null);
      await fail(error, 'The adjustment could not be recalled.');
    } finally { setBusy(false); }
  };

  return (
    <div className="os-page stock-adjustments-page">
      <div className="os-page-header">
        <div className="os-page-title">
          <Edit2 size={22} />
          <div>
            <h2>My Stock Adjustments</h2>
            <p>Additions and deductions you have sent for the Owner or Admin to approve. Until they decide, you can change one or take it back.</p>
          </div>
        </div>
        <button type="button" onClick={onBack} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 14px', background: '#fff', border: '1px solid #ddd5c8', borderRadius: 8, color: '#5a4e42', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
          <ArrowLeft size={14} /> Inventory
        </button>
      </div>

      <div role="tablist" aria-label="Adjustment list" style={{ display: 'flex', gap: 8, margin: '4px 0 12px' }}>
        {TABS.map((name) => (
          <button key={name} type="button" role="tab" aria-selected={tab === name} onClick={() => setTab(name)}
            style={{ padding: '7px 14px', borderRadius: 999, border: '1px solid #ddd5c8', background: tab === name ? '#1a1611' : '#fff', color: tab === name ? '#fff' : '#5a4e42', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
            {name === 'Pending' ? `Pending (${pendingCount})` : 'All'}
          </button>
        ))}
      </div>

      {message.text ? <div className="invoice-message" role="status" style={message.tone === 'error' ? { color: '#8a3520' } : undefined}>{message.text}</div> : null}

      <div className="os-card" style={{ overflowX: 'auto' }}>
        <table className="os-table sa-table" aria-label="Stock adjustments">
          <thead>
            <tr>{['Item', 'Type', 'Quantity', 'Store', 'Submitted', 'Status', 'Actions'].map((heading) => <th key={heading}>{heading}</th>)}</tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={7} style={{ color: '#8a7a6a' }}>Loading…</td></tr> : null}
            {!loading && !shown.length ? <tr><td colSpan={7} style={{ color: '#8a7a6a' }}>{tab === 'Pending' ? 'Nothing is waiting for approval.' : 'You have not sent any stock adjustments yet.'}</td></tr> : null}
            {shown.map((request) => {
              const move = movementOf(request);
              const pending = request.status === PENDING;
              const unit = request.fabric?.unit || '';
              return (
                <tr key={request.id} data-testid="adjustment-row">
                  <td>{request.fabric?.name || 'Inventory item'}</td>
                  <td>{move ? (move.action === 'add' ? 'Addition' : 'Deduction') : 'Item details change'}</td>
                  <td>{move ? `${move.action === 'add' ? '+' : '−'}${move.amount} ${unit}` : '—'}</td>
                  <td>{move ? (move.store ? storeName(move.store) : move.storeLabel) : '—'}</td>
                  <td>{when(request.createdAt)}</td>
                  <td data-testid="adjustment-status">{STATUS_LABEL[request.status] || request.status}{request.status === 'Rejected' && request.reviewNote ? ` — ${request.reviewNote}` : ''}</td>
                  <td>
                    {pending ? (
                      <span style={{ display: 'inline-flex', gap: 6 }}>
                        {move?.recorded ? <button type="button" onClick={() => setEditing({ id: request.id, item: request.fabric?.name, unit: request.fabric?.unit, action: move.action, amount: String(move.amount), store: move.store, note: move.note || '' })} className="sa-btn sa-edit"><Edit2 size={12} /> Edit</button> : null}
                        <button type="button" className="sa-btn sa-recall" onClick={() => setRecalling(request)}><Undo2 size={12} /> Recall</button>
                      </span>
                    ) : <span style={{ color: '#8a7a6a' }}>Locked</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editing ? (
        <div className="approvals-confirm-backdrop" onClick={() => setEditing(null)}>
          <form className="approvals-confirm sa-form" role="dialog" aria-modal="true" aria-label="Edit stock adjustment" onSubmit={saveEdit} onClick={(event) => event.stopPropagation()}>
            <h3>Edit adjustment · {editing.item}</h3>
            <label>Type
              <select value={editing.action} onChange={(event) => setEditing({ ...editing, action: event.target.value })} aria-label="Adjustment type">
                <option value="add">Addition</option>
                <option value="deduct">Deduction</option>
              </select>
            </label>
            <label>Quantity ({editing.unit})
              <input type="number" min="0.01" step="0.01" value={editing.amount} onChange={(event) => setEditing({ ...editing, amount: event.target.value })} aria-label="Adjustment quantity" required />
            </label>
            <label>Store
              <select value={editing.store} onChange={(event) => setEditing({ ...editing, store: event.target.value })} aria-label="Adjustment store">
                <option value="storage">Storage</option>
                {stores.filter((store) => store.status === 'active').map((store) => <option key={store.key} value={store.key}>{store.name}</option>)}
              </select>
            </label>
            <label>Reason
              <input value={editing.note} onChange={(event) => setEditing({ ...editing, note: event.target.value })} aria-label="Adjustment reason" />
            </label>
            <div>
              <button type="button" className="sa-btn" onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" className="sa-btn sa-primary" disabled={busy || !(Number(editing.amount) > 0)}>{busy ? 'Saving…' : 'Save changes'}</button>
            </div>
          </form>
        </div>
      ) : null}

      {recalling ? (
        <div className="approvals-confirm-backdrop" onClick={() => setRecalling(null)}>
          <div className="approvals-confirm" role="alertdialog" aria-modal="true" aria-label="Recall stock adjustment" onClick={(event) => event.stopPropagation()}>
            <h3>Recall this adjustment?</h3>
            <p>{movementOf(recalling) ? `${movementOf(recalling).action === 'add' ? 'Adding' : 'Deducting'} ${movementOf(recalling).amount} ${recalling.fabric?.unit || ''} of ${recalling.fabric?.name}.` : `The change to ${recalling.fabric?.name}.`} It will leave the approval queue and no stock will change.</p>
            <div>
              <button type="button" className="sa-btn" onClick={() => setRecalling(null)}>Keep it</button>
              <button type="button" className="sa-btn sa-danger" onClick={recall} disabled={busy}>{busy ? 'Recalling…' : 'Recall adjustment'}</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
