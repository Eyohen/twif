import { useState } from 'react';
import { Camera, Image as ImageIcon, Check } from 'lucide-react';
import { api } from '../../lib/api';
import { compressedImageDataUrl } from '../../utils/image';
import { todayIso, money } from '../../utils/oms';

const PAYMENT_METHODS = ['transfer', 'cash', 'card', 'pos', 'check'];
const paymentMethodLabel = (method) => (method === 'pos' ? 'POS' : `${method.charAt(0).toUpperCase()}${method.slice(1)}`);

// Recording a payment against an invoice, wherever that needs doing —
// Accounts' Payments screen, the invoice review screen, and Edit Invoice all
// need the same amount/method/evidence form and the same cumulative-balance
// behaviour, so it lives here once rather than three times.
// `fixedAmount` is for the Fully Paid choice on Edit Invoice: the figure is the
// whole balance and is not typed.
export default function RecordPaymentForm({ invoiceNumber, balance, defaultMethod = 'transfer', onRecorded, fixedAmount }) {
  const [amount, setAmount] = useState(fixedAmount !== undefined ? String(fixedAmount) : '');
  const [method, setMethod] = useState(defaultMethod);
  // The day the money actually arrived. It goes on the invoice beside the amount.
  const [paymentDate, setPaymentDate] = useState(() => todayIso());
  const [evidenceList, setEvidenceList] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // A customer completing an instalment plan can hand over proof more than
  // once for the same payment — a bank alert and a counter receipt, say — so
  // each picker adds to the list rather than replacing what's already there.
  const selectEvidence = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Payment evidence must be an image or screenshot.'); return; }
    if (file.size > 5 * 1024 * 1024) { setError('Payment evidence must be smaller than 5 MB.'); return; }
    setError('');
    compressedImageDataUrl(file, { maxEdge: 1800, quality: 0.85 })
      .then((dataUrl) => setEvidenceList((current) => [
        ...current,
        { name: file.name, type: file.type, size: file.size, dataUrl, uploadedAt: new Date().toISOString() },
      ]))
      .catch(() => setError('That image could not be read. Try another one.'));
  };

  const removeEvidence = (index) => setEvidenceList((current) => current.filter((_, position) => position !== index));

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    // Said in words, whatever the browser does with min and max: a negative or odd
    // figure used to be refused (or silently ignored) with no notice on the form.
    const typed = Number(amount);
    if (amount === '' || !Number.isFinite(typed)) { setError('Enter the amount received as a number.'); return; }
    if (typed < 0) { setError('A payment cannot be a negative amount.'); return; }
    if (typed === 0) { setError('Enter an amount greater than zero.'); return; }
    if (Math.round(typed * 100) !== typed * 100 && Math.abs(Math.round(typed * 100) - typed * 100) > 1e-6) { setError('Use at most two decimal places (kobo).'); return; }
    if (Number.isFinite(Number(balance)) && typed > Number(balance) + 0.001) { setError(`That is more than the ${money.format(Number(balance))} still owing.`); return; }
    // A payment recorded with nothing behind it left Accounts nowhere to
    // check the figure against — the same reason evidence is required when
    // an invoice is first raised as paid or partially paid.
    if (!evidenceList.length) { setError('Attach a receipt screenshot or payment photo before recording this payment.'); return; }
    setSaving(true);
    try {
      const response = await api.patch(`/oms/invoices/${invoiceNumber}/payment`, {
        amountReceived: Number(amount),
        method,
        ...(paymentDate ? { paymentDate } : {}),
        ...(evidenceList.length ? { paymentEvidence: evidenceList } : {}),
      });
      const updated = response.data?.data?.invoice;
      if (updated) onRecorded?.(updated);
      setAmount(fixedAmount !== undefined ? String(fixedAmount) : '');
      setPaymentDate(todayIso());
      setEvidenceList([]);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'That payment could not be recorded.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="record-payment" noValidate>
      <div>
        <label className="os-field">
          <span>Amount received</span>
          <input
            type="number"
            min="0"
            max={balance}
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder={String(balance)}
            readOnly={fixedAmount !== undefined}
            required
          />
        </label>
        <label className="os-field">
          <span>Method</span>
          <select value={method} onChange={(event) => setMethod(event.target.value)}>
            {PAYMENT_METHODS.map((option) => (
              <option key={option} value={option}>{paymentMethodLabel(option)}</option>
            ))}
          </select>
        </label>
        <label className="os-field">
          <span>Payment date</span>
          <input type="date" value={paymentDate} max={todayIso()} onChange={(event) => setPaymentDate(event.target.value)} aria-label="Date the payment was received" />
        </label>
      </div>

      <div style={{ border: '1px dashed #ddd5c8', borderRadius: 8, padding: 14, background: '#faf7f3', marginTop: 10 }}>
        {/* iOS offers Take Photo alongside the library from a single input;
            Android often shows only the library, so two explicit choices
            behave the same way on both — same pattern as invoice creation. */}
        <div className="evidence-picker">
          <label>
            <Camera size={14} strokeWidth={1.8} />
            Take a photo
            <input type="file" accept="image/*" capture="environment" onChange={selectEvidence} />
          </label>
          <label>
            <ImageIcon size={14} strokeWidth={1.8} />
            Choose a file
            <input type="file" accept="image/*" onChange={selectEvidence} />
          </label>
        </div>
        {evidenceList.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
            {evidenceList.map((item, index) => (
              <div key={`${item.name}-${index}`} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <img src={item.dataUrl} alt="Payment evidence preview" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 6, border: '1px solid #eee5da' }} />
                <span style={{ fontSize: 12, color: '#5a4e42', flex: 1 }}>{item.name}</span>
                <button type="button" onClick={() => removeEvidence(index)} style={{ padding: '4px 10px', border: '1px solid #f3d5cc', borderRadius: 6, background: '#fff5f0', color: '#8a3520', fontSize: 11, cursor: 'pointer' }}>Remove</button>
              </div>
            ))}
          </div>
        )}
        <p style={{ fontSize: 12, color: '#8a7a6a', marginTop: evidenceList.length ? 8 : 6, marginBottom: 0 }}>
          {evidenceList.length ? 'Add another receipt screenshot or payment photo, if there is one.' : 'Required: attach a receipt screenshot or payment photo (max 5 MB). You can add more than one.'}
        </p>
      </div>

      <button type="submit" disabled={saving || amount === '' || !evidenceList.length}>
        <Check size={14} /> {saving ? 'Recording…' : 'Record payment'}
      </button>
      {error ? <p className="record-payment-error">{error}</p> : null}
    </form>
  );
}
