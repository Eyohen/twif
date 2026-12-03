import { useMemo, useState } from 'react';
import { ArrowLeft, Package, ChevronRight, Check } from 'lucide-react';
import { api } from '../../lib/api';
import { formatMoment, isInvoiceApproved, useStores, useDepartments, fabricEntryLabel, fabricRequirementOf } from '../../utils/oms';
import { formatInventoryNumber } from './item';

const th = { textTransform: 'uppercase', fontSize: 10, color: '#8a7a6a', letterSpacing: '0.08em', padding: '9px 14px', background: '#faf7f3', fontWeight: 700, textAlign: 'left', borderBottom: '1px solid #eee5da' };
const td = { padding: '10px 14px', fontSize: 13, borderBottom: '1px solid #f3ede5' };

const READY = ['Ready', 'Ready for Collection'];
const storeKeyOf = (invoice) => String(invoice.storeKey || invoice.store || '').trim().toLowerCase().replace(/\s+store$/i, '').replace(/[^a-z0-9]+/g, '-');

// How much of a fabric the order's own store holds. A store with no per-store
// figures falls back to the total, which is how the server reads it too.
const availableAt = (fabric, storeKey) => {
  const balances = fabric.stockByStore || {};
  return Object.keys(balances).length ? Number(balances[storeKey] || 0) : Number(fabric.quantity || 0);
};

// Stock can sit in several places — each store, and Storage. These are the
// ones holding any of a fabric; a fabric with no per-place figures is one lump.
const locationsOf = (fabric) => Object.entries(fabric?.stockByStore || {})
  .map(([key, amount]) => [key, Number(amount) || 0])
  .filter(([, amount]) => amount > 0);

// Where a line is taken from: the order's own store when it holds enough,
// otherwise the first place that does. Inventory can still pick another.
const defaultSource = (fabric, storeKey, quantity) => {
  if (!fabric || !Object.keys(fabric.stockByStore || {}).length) return '';
  if (availableAt(fabric, storeKey) >= quantity && availableAt(fabric, storeKey) > 0) return storeKey;
  return (locationsOf(fabric).find(([, amount]) => amount >= quantity) || [storeKey])[0];
};

// What still needs doing on an order: the garments whose fabric has not yet
// been released. A garment with client-supplied fabric needs nothing from stock.
const garmentsOf = (invoice) => {
  const sheet = invoice.orderSheet || {};
  return Array.isArray(sheet.items) ? sheet.items : [];
};
// A fabric matches when every word typed appears in its SKU, name, type or
// colour, so "navy wool" and "fab-014" both find it.
const matchesSearch = (fabric, term) => {
  const words = String(term || '').toLowerCase().split(/\s+/).filter(Boolean);
  const text = `${fabric.sku || ''} ${fabric.name || ''} ${fabric.type || ''} ${fabric.colour || ''}`.toLowerCase();
  return words.every((word) => text.includes(word));
};

// The Store Manager's notes on a garment — the materials and instructions to
// choose fabric from. An older one-garment order keeps them on the sheet itself.
const designNotesOf = (item, index, sheet) => String(item.designNotes || (index === 0 ? sheet.designNotes : '') || '').trim();
export const ordersNeedingFabric = (invoices) => invoices.filter((invoice) => {
  const sheet = invoice.orderSheet || {};
  return isInvoiceApproved(invoice) && sheet.status && !READY.includes(sheet.status)
    && garmentsOf(invoice).some((item) => !item.fabricAllocated);
});

// The Inventory Officer releases fabric to Production, so this is where they
// choose which fabric each garment takes, how much, and let it go. Releasing
// takes it out of stock and cannot be undone from here.
export default function AssignFabricPage({ invoices, inventory, loading, onBack, onChanged, initialInvoiceNumber = '', backLabel = 'Inventory Overview' }) {
  // Orders Production has already chosen fabric for come first.
  const requested = (invoice) => garmentsOf(invoice).some((item) => !item.fabricAllocated && item.fabricRequest?.status === 'Pending');
  const orders = useMemo(() => [...ordersNeedingFabric(invoices)].sort((a, b) => Number(requested(b)) - Number(requested(a))), [invoices]);
  const [openNumber, setOpenNumber] = useState(initialInvoiceNumber);
  // Opened straight from the dashboard's queue, going back means the dashboard,
  // not a list the person never asked to see.
  const openedDirectly = Boolean(initialInvoiceNumber) && openNumber === initialInvoiceNumber;
  const open = orders.find((invoice) => invoice.invoiceNumber === openNumber)
    || invoices.find((invoice) => invoice.invoiceNumber === openNumber);

  return (
    <div className="os-page">
      <div className="os-page-header">
        <div className="os-page-title">
          <Package size={22} />
          <div>
            <button type="button" onClick={open && !openedDirectly ? () => setOpenNumber('') : onBack} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: 0, marginBottom: 5, border: 'none', background: 'none', color: '#8a7a6a', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}>
              <ArrowLeft size={13} /> {open && !openedDirectly ? 'Assign Fabric' : backLabel}
            </button>
            <h2>{open ? `Assign Fabric · ${open.invoiceNumber}` : 'Assign Fabric'}</h2>
            <p>{open
              ? `${open.customer} · ${open.store || ''}`
              : `Approved orders with fabric still to release · ${orders.length} order${orders.length === 1 ? '' : 's'}`}</p>
          </div>
        </div>
      </div>

      {open ? (
        <OrderFabric invoice={open} inventory={inventory} onChanged={onChanged} />
      ) : (
        <div className="os-card">
          <div className="os-card-head">
            <Package size={15} style={{ color: '#c0a87a' }} />
            <div><strong>Orders Awaiting Fabric</strong><p>Pick an order, choose the fabric for each garment, then release it</p></div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            {orders.length ? (
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 720 }}>
                <thead>
                  <tr>{['Invoice', 'Customer', 'Garments', 'Tailor', 'Delivery', ''].map((col) => <th key={col} style={th}>{col}</th>)}</tr>
                </thead>
                <tbody>
                  {orders.map((invoice) => {
                    const garments = garmentsOf(invoice);
                    const pending = garments.filter((item) => !item.fabricAllocated);
                    const tailors = [...new Set(garments.flatMap((item) => item.tailors || []).filter(Boolean))];
                    return (
                      <tr key={invoice.invoiceNumber}>
                        <td style={{ ...td, fontFamily: 'monospace', color: '#5a4e42' }}>{invoice.invoiceNumber}</td>
                        <td style={{ ...td, fontWeight: 600, color: '#1a1611' }}>{invoice.customer}</td>
                        <td style={{ ...td, color: '#5a4e42' }}>
                          {pending.map((item) => item.item).filter(Boolean).join(', ') || `${pending.length} garment${pending.length === 1 ? '' : 's'}`}
                          {pending.some((item) => item.fabricRequest?.status === 'Pending') ? (
                            <span style={{ marginLeft: 8, padding: '2px 8px', borderRadius: 10, background: '#fffbf0', border: '1px solid #e8d9a0', color: '#7a6030', fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap' }}>Awaiting your approval</span>
                          ) : null}
                        </td>
                        <td style={{ ...td, color: tailors.length ? '#5a4e42' : '#b0a090' }}>{tailors.join(', ') || 'Not assigned yet'}</td>
                        <td style={{ ...td, color: '#8a7a6a', whiteSpace: 'nowrap' }}>{invoice.orderSheet?.delivery ? formatMoment(invoice.orderSheet.delivery) : '—'}</td>
                        <td style={td}>
                          <button type="button" onClick={() => setOpenNumber(invoice.invoiceNumber)} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 12px', border: 'none', borderRadius: 6, background: '#1a1611', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                            Assign Fabric <ChevronRight size={12} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <p style={{ margin: 0, padding: '40px 16px', textAlign: 'center', fontSize: 13, color: '#8a7a6a' }}>
                {loading ? 'Loading orders…' : 'Nothing is waiting for fabric. Orders appear here once Accounts approve them and an order sheet exists.'}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function OrderFabric({ invoice, inventory, onChanged }) {
  const sheet = invoice.orderSheet || {};
  const storeKey = storeKeyOf(invoice);
  const garments = garmentsOf(invoice);
  // What is being typed, per garment, before it is saved.
  const [drafts, setDrafts] = useState(() => Object.fromEntries(garments.map((item, index) => [index, (item.fabrics || []).map((line) => ({ ...line }))])));
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState(null);
  // One search box per garment, matching on SKU, name or type.
  const [searches, setSearches] = useState({});
  // The garment being declined, and why.
  const stores = useStores();
  const departmentList = useDepartments();
  const departmentName = (key) => String((departmentList || []).find((entry) => entry.key === key)?.name || key || '');
  const placeName = (key) => (key === 'storage' ? 'Storage' : String((stores || []).find((store) => store.key === key)?.name || key).replace(/\s+Store$/i, ''));
  const sourceFor = (line, fabric) => line.fromStore || defaultSource(fabric, storeKey, Number(line.quantity) || 0);
  const [declining, setDeclining] = useState(null);
  const [reason, setReason] = useState('');

  const setLine = (index, position, changes) => setDrafts((current) => ({
    ...current,
    [index]: current[index].map((line, at) => (at === position ? { ...line, ...changes } : line)),
  }));
  const removeLine = (index, position) => setDrafts((current) => ({ ...current, [index]: current[index].filter((_, at) => at !== position) }));
  // Fabric that does not come from stock: the client's own, or sourced privately.
  const SUPPLIED = {
    '__client-supplied': { name: 'Client supplied', clientSupplied: true },
    '__private-supplied': { name: 'Private supplied', clientSupplied: true, privateSupplied: true },
  };
  const addLine = (index, fabricId) => {
    if (!fabricId) return;
    if (SUPPLIED[fabricId]) {
      const kind = SUPPLIED[fabricId];
      if ((drafts[index] || []).some((line) => Boolean(line.privateSupplied) === Boolean(kind.privateSupplied) && line.clientSupplied)) return;
      const department = (garments[index].departments || [])[0];
      setDrafts((current) => ({
        ...current,
        [index]: [...(current[index] || []), { fabricId: '', unit: '', quantity: '', ...kind, ...(department ? { departmentKey: department } : {}) }],
      }));
      return;
    }
    const fabric = inventory.find((entry) => String(entry.id) === String(fabricId));
    if (!fabric || (drafts[index] || []).some((line) => String(line.fabricId) === String(fabric.id))) return;
    const department = (garments[index].departments || [])[0];
    setDrafts((current) => ({
      ...current,
      [index]: [...(current[index] || []), { fabricId: fabric.id, name: fabric.name, unit: fabric.unit, quantity: '', ...(department ? { departmentKey: department } : {}) }],
    }));
  };

  const payloadLines = (index) => (drafts[index] || []).map((line) => (line.clientSupplied
    ? { clientSupplied: true, ...(line.privateSupplied ? { privateSupplied: true } : {}), ...(line.departmentKey ? { departmentKey: line.departmentKey } : {}) }
    : { fabricId: line.fabricId, quantity: Number(line.quantity), ...(line.departmentKey ? { departmentKey: line.departmentKey } : {}) }));

  const save = async (index, release = false) => {
    // With nothing to take from stock, releasing is only marking it released.
    const noStock = (drafts[index] || []).length > 0 && (drafts[index] || []).every((line) => line.clientSupplied);
    const response = await api.patch(`/oms/jobs/${invoice.invoiceNumber}/fabrics`, { items: [{ index, fabrics: payloadLines(index), ...(release && noStock ? { release: true } : {}) }] });
    return response.data?.data?.orderSheet;
  };

  const run = async (index, release) => {
    const item = garments[index];
    const lines = (drafts[index] || []);
    const stockLines = lines.filter((line) => !line.clientSupplied);
    setNotice(null);
    if (!lines.length) { setNotice({ error: true, text: `Choose the fabric ${item.item || 'this garment'} needs.` }); return; }
    if (stockLines.some((line) => !(Number(line.quantity) > 0))) { setNotice({ error: true, text: 'Say how much of each fabric is needed.' }); return; }
    // Enough in the place it is being taken from — the order's store, or any
    // other location Inventory chose — and no more than that is needed.
    const short = stockLines.find((line) => {
      const fabric = inventory.find((entry) => String(entry.id) === String(line.fabricId));
      if (!fabric) return false;
      if (!Object.keys(fabric.stockByStore || {}).length) return Number(line.quantity) > Number(fabric.quantity || 0);
      return Number(line.quantity) > availableAt(fabric, sourceFor(line, fabric));
    });
    if (release && short) { setNotice({ error: true, text: `No single location holds ${short.quantity} ${short.unit || ''} of ${short.name} to release that much.`.replace('  ', ' ') }); return; }
    const tailor = (item.tailors || [])[0];

    setBusy(`${release ? 'release' : 'save'}-${index}`);
    try {
      const saved = await save(index, release);
      let allocated = null;
      if (release && stockLines.length) {
        const response = await api.post('/oms/fabrics/allocate', {
          fabrics: stockLines.map((line) => {
            const fabric = inventory.find((entry) => String(entry.id) === String(line.fabricId));
            const from = fabric ? sourceFor(line, fabric) : '';
            return { fabricId: line.fabricId, quantity: Number(line.quantity), ...(from ? { fromStore: from } : {}) };
          }),
          trackingToken: sheet.trackingToken || invoice.trackingToken,
          // Fabric can be released before Production names a tailor.
          ...(tailor ? { tailorName: tailor } : {}),
          itemIndex: index,
          itemName: item.item || `Item ${index + 1}`,
        });
        allocated = response.data?.data?.allocated || [];
      }
      await onChanged?.(invoice.invoiceNumber, saved, allocated);
      setNotice({
        error: false,
        text: release
          ? (allocated ? `${allocated.map((line) => `${line.quantity} ${line.unit} of ${line.name}${line.store ? ` from ${placeName(line.store)}` : ''}${line.remainingAfter !== undefined ? ` (${formatInventoryNumber(line.remainingAfter)} ${line.unit} left there)` : ''}`).join('; ')} released for ${item.item || `item ${index + 1}`}.` : `${lines.map((line) => fabricEntryLabel(line)).join(' and ')} released for ${item.item || `item ${index + 1}`}.`)
          : `Fabric selection saved for ${item.item || `item ${index + 1}`}.`,
      });
    } catch (error) {
      setNotice({ error: true, text: error.response?.data?.message || 'That could not be saved.' });
    } finally {
      setBusy('');
    }
  };

  const decline = async (index) => {
    setBusy(`decline-${index}`);
    setNotice(null);
    try {
      const response = await api.patch(`/oms/jobs/${invoice.invoiceNumber}/fabrics/decline`, { index, reason });
      await onChanged?.(invoice.invoiceNumber, response.data?.data?.orderSheet, null);
      setNotice({ error: false, text: `Declined. Production has been told${reason.trim() ? ' why' : ''}.` });
      setDeclining(null);
      setReason('');
    } catch (error) {
      setNotice({ error: true, text: error.response?.data?.message || 'That could not be declined.' });
    } finally {
      setBusy('');
    }
  };

  // Refreshed from the list once a garment has been released.
  const fresh = garmentsOf(invoice);

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {notice ? (
        <div className={`os-message ${notice.error ? 'os-msg-error' : 'os-msg-success'}`} role="status" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {notice.error ? null : <Check size={15} />}<span>{notice.text}</span>
        </div>
      ) : null}
      {fresh.map((item, index) => {
        const released = Boolean(item.fabricAllocated);
        const lines = drafts[index] || [];
        const tailor = (item.tailors || []).join(', ');
        return (
          <div className="os-card" key={`${item.item}-${index}`}>
            <div className="os-card-head">
              <span className="os-step-num">{index + 1}</span>
              <div>
                <strong>{item.item || `Item ${index + 1}`}</strong>
                <p>{(Number(item.pieces) || 1)} piece{(Number(item.pieces) || 1) === 1 ? '' : 's'}{(item.departments || []).length ? ` · Department${item.departments.length === 1 ? '' : 's'}: ${item.departments.map(departmentName).join(', ')}` : ''} · Tailor: {tailor || 'not assigned yet'}{item.delivery ? ` · Delivery ${formatMoment(item.delivery)}` : ''}</p>
              </div>
              {released ? <span style={{ marginLeft: 'auto', padding: '3px 10px', borderRadius: 10, background: '#f0faf4', color: '#2a7d4f', fontSize: 11, fontWeight: 700 }}>Released</span> : null}
            </div>
            <div className="os-card-body" style={{ display: 'grid', gap: 10 }}>
              {!released && item.fabricRequest?.status === 'Pending' ? (
                <p style={{ margin: 0, padding: '8px 12px', borderRadius: 8, background: '#fffbf0', border: '1px solid #e8d9a0', color: '#7a6030', fontSize: 13, fontWeight: 600 }}>
                  {item.fabricRequest.requestedBy || 'Production'} chose the fabric below and is waiting for your approval. Check it, then approve and release it.
                </p>
              ) : null}
              {!released && item.fabricRequest?.status === 'Declined' ? (
                <p style={{ margin: 0, padding: '8px 12px', borderRadius: 8, background: '#fff5f0', border: '1px solid #f3d5cc', color: '#8a3520', fontSize: 13, fontWeight: 600 }}>
                  Declined{item.fabricRequest.declinedBy ? ` by ${item.fabricRequest.declinedBy}` : ''}{item.fabricRequest.declineReason ? `: ${item.fabricRequest.declineReason}` : ''}. Waiting for Production to choose again.
                </p>
              ) : null}
              {designNotesOf(item, index, sheet) ? (
                <div style={{ padding: '8px 12px', borderRadius: 8, background: '#faf7f3', border: '1px solid #eee5da' }}>
                  <small style={{ display: 'block', color: '#8a7a6a', textTransform: 'uppercase', fontSize: 10, letterSpacing: '0.08em', fontWeight: 700, marginBottom: 3 }}>Design notes from the Store Manager</small>
                  <div style={{ fontSize: 13, color: '#1a1611', whiteSpace: 'pre-wrap' }}>{designNotesOf(item, index, sheet)}</div>
                </div>
              ) : null}
              {fabricRequirementOf(item) ? (
                <div className="fabric-details-card">
                  <small style={{ display: 'block', color: '#8a7a6a', textTransform: 'uppercase', fontSize: 10, letterSpacing: '0.08em', fontWeight: 700, marginBottom: 3 }}>Fabric details from the Store Manager — please provide</small>
                  <div style={{ fontSize: 13, color: '#1a1611', whiteSpace: 'pre-wrap' }}>{fabricRequirementOf(item)}</div>
                </div>
              ) : null}
              {released ? (
                <p style={{ margin: 0, fontSize: 13, color: '#5a4e42' }}>
                  {[
                    ...(item.fabricAllocations || []).map((line) => `${line.quantity} ${line.unit} of ${line.name}${line.store ? ` from ${placeName(line.store)}` : ''}`),
                    ...(item.fabrics || []).filter((line) => line.clientSupplied).map((line) => fabricEntryLabel(line)),
                  ].join(', ') || 'Fabric has been released for this garment.'}
                </p>
              ) : (
                <>
                  {lines.length ? lines.map((line, position) => {
                    const fabric = inventory.find((entry) => String(entry.id) === String(line.fabricId));
                    const places = fabric ? locationsOf(fabric) : [];
                    const source = fabric ? sourceFor(line, fabric) : '';
                    const have = fabric ? (places.length || Object.keys(fabric.stockByStore || {}).length ? availableAt(fabric, source) : Number(fabric.quantity || 0)) : null;
                    return (
                      <div key={`${line.fabricId || 'client'}-${position}`} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                        <strong style={{ minWidth: 160, fontSize: 13 }}>{line.clientSupplied ? fabricEntryLabel(line) : `${fabric?.sku ? `${fabric.sku} · ` : ''}${line.name}`}</strong>
                        {line.clientSupplied ? <span style={{ fontSize: 12, color: '#8a7a6a' }}>Nothing is taken from stock.</span> : (
                          <>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              <input type="number" min="0" step="0.01" value={line.quantity} aria-label={`How much ${line.name} this garment needs`} onChange={(event) => setLine(index, position, { quantity: event.target.value })} style={{ width: 110 }} />
                              <span style={{ fontSize: 12, color: '#8a7a6a' }}>{line.unit || 'units'}</span>
                            </label>
                            {places.length ? (
                              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#8a7a6a' }}>
                                Take from
                                <select value={source} onChange={(event) => setLine(index, position, { fromStore: event.target.value })} aria-label={`Where to take ${line.name} from`}>
                                  {places.map(([key, amount]) => (
                                    <option key={key} value={key} disabled={amount < (Number(line.quantity) || 0)}>
                                      {placeName(key)}: {formatInventoryNumber(amount)} {line.unit}{key === storeKey ? ' (order\u2019s store)' : ''}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            ) : null}
                            {have !== null ? <small style={{ color: Number(line.quantity) > have ? '#8a3520' : '#8a7a6a' }}>{formatInventoryNumber(have)} {line.unit} available{places.length ? ' there' : ''}</small> : null}
                          </>
                        )}
                        {(item.departments || []).length > 1 ? (
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#8a7a6a' }}>
                            For
                            <select value={line.departmentKey || ''} onChange={(event) => setLine(index, position, { departmentKey: event.target.value })} aria-label={`Department this ${line.name || 'fabric'} is for`}>
                              <option value="">Whole garment</option>
                              {item.departments.map((key) => <option key={key} value={key}>{departmentName(key)}</option>)}
                            </select>
                          </label>
                        ) : (line.departmentKey ? <small style={{ color: '#8a7a6a' }}>For {departmentName(line.departmentKey)}</small> : null)}
                        <button type="button" onClick={() => removeLine(index, position)} aria-label={`Remove ${line.name || 'client supplied fabric'}`} style={{ marginLeft: 'auto', padding: '3px 9px', border: '1px solid #f3d5cc', borderRadius: 6, background: '#fff5f0', color: '#8a3520', fontSize: 12, cursor: 'pointer' }}>Remove</button>
                      </div>
                    );
                  }) : <p style={{ margin: 0, fontSize: 13, color: '#b0a090' }}>No fabric chosen for this garment yet.</p>}
                  <label className="os-field" style={{ maxWidth: 360 }}>
                    <span>Add fabric</span>
                    <input
                      type="search"
                      value={searches[index] || ''}
                      onChange={(event) => setSearches((current) => ({ ...current, [index]: event.target.value }))}
                      placeholder="Search fabric by SKU or name…"
                      aria-label={`Search fabric for ${item.item || `item ${index + 1}`}`}
                    />
                    <select value="" onChange={(event) => { addLine(index, event.target.value); setSearches((current) => ({ ...current, [index]: '' })); }} aria-label={`Add fabric for ${item.item || `item ${index + 1}`}`}>
                      <option value="">Choose from stock…</option>
                      <option value="__client-supplied">Client Supplied</option>
                      <option value="__private-supplied">Private Supplied</option>
                      {inventory
                        .filter((fabric) => matchesSearch(fabric, searches[index]))
                        .map((fabric) => {
                          // Held anywhere counts: it can be taken from whichever
                          // location has it.
                          const have = Number(fabric.quantity || 0);
                          return <option key={fabric.id} value={fabric.id} disabled={have <= 0}>{fabric.sku ? `${fabric.sku} · ` : ''}{fabric.name} ({formatInventoryNumber(have)} {fabric.unit}){have <= 0 ? ' · out of stock' : ''}</option>;
                        })}
                    </select>
                  </label>
                  {(searches[index] || '').trim() ? (() => {
                    // The matches are shown as they are typed, to pick from
                    // directly — filtering the closed dropdown alone showed nothing.
                    const found = inventory.filter((fabric) => matchesSearch(fabric, searches[index]));
                    return (
                      <div role="listbox" aria-label={`Fabrics matching ${searches[index].trim()}`} style={{ maxWidth: 360, border: '1px solid #ddd5c8', borderRadius: 8, background: '#fff', maxHeight: 240, overflowY: 'auto' }}>
                        {found.length ? found.slice(0, 20).map((fabric) => {
                          const have = Number(fabric.quantity || 0);
                          return (
                            <button key={fabric.id} type="button" role="option" aria-selected="false" disabled={have <= 0}
                              onClick={() => { addLine(index, fabric.id); setSearches((current) => ({ ...current, [index]: '' })); }}
                              style={{ display: 'flex', width: '100%', justifyContent: 'space-between', gap: 10, padding: '8px 12px', border: 'none', borderBottom: '1px solid #f3ede5', background: 'none', textAlign: 'left', fontSize: 13, color: have > 0 ? '#1a1611' : '#b0a090', cursor: have > 0 ? 'pointer' : 'not-allowed', fontFamily: 'inherit' }}>
                              <span><strong>{fabric.sku ? `${fabric.sku} · ` : ''}{fabric.name}</strong>{fabric.colour ? <small style={{ color: '#8a7a6a' }}> · {fabric.colour}</small> : null}</span>
                              <small style={{ color: '#8a7a6a', whiteSpace: 'nowrap' }}>{have > 0 ? `${formatInventoryNumber(have)} ${fabric.unit}` : 'out of stock'}</small>
                            </button>
                          );
                        }) : <p style={{ margin: 0, padding: '10px 12px', fontSize: 13, color: '#8a7a6a' }}>No fabric matches &ldquo;{searches[index].trim()}&rdquo;.</p>}
                        {found.length > 20 ? <p style={{ margin: 0, padding: '8px 12px', fontSize: 12, color: '#8a7a6a' }}>Showing 20 of {found.length}. Keep typing to narrow it.</p> : null}
                      </div>
                    );
                  })() : null}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button type="button" disabled={Boolean(busy)} onClick={() => run(index, false)} style={{ padding: '8px 16px', border: '1px solid #ddd5c8', borderRadius: 8, background: '#fff', color: '#1a1611', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                      {busy === `save-${index}` ? 'Saving…' : 'Save selection'}
                    </button>
                    <button type="button" disabled={Boolean(busy) || !lines.length} onClick={() => run(index, true)} style={{ padding: '8px 16px', border: 'none', borderRadius: 8, background: '#1a1611', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', opacity: lines.length ? 1 : 0.5 }}>
                      {busy === `release-${index}` ? 'Releasing…' : item.fabricRequest?.status === 'Pending' ? 'Approve & release' : 'Release fabric'}
                    </button>
                  </div>
                  {item.fabricRequest?.status === 'Pending' ? (
                    declining === index ? (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        <input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Why? (optional, Production will see it)" aria-label="Reason for declining" style={{ flex: 1, minWidth: 220 }} maxLength={300} />
                        <button type="button" disabled={Boolean(busy)} onClick={() => decline(index)} style={{ padding: '8px 16px', border: 'none', borderRadius: 8, background: '#8a3520', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                          {busy === `decline-${index}` ? 'Declining…' : 'Confirm decline'}
                        </button>
                        <button type="button" onClick={() => { setDeclining(null); setReason(''); }} style={{ padding: '8px 14px', border: '1px solid #ddd5c8', borderRadius: 8, background: '#fff', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>Cancel</button>
                      </div>
                    ) : (
                      <button type="button" disabled={Boolean(busy)} onClick={() => { setDeclining(index); setReason(''); }} style={{ justifySelf: 'start', padding: '6px 14px', border: '1px solid #f3d5cc', borderRadius: 8, background: '#fff5f0', color: '#8a3520', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Decline request</button>
                    )
                  ) : null}
                  <small style={{ color: '#8a7a6a' }}>Releasing takes the fabric out of this store&apos;s stock and hands it to Production. It cannot be undone from here.</small>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
