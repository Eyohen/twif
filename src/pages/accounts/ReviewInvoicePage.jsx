import { useState } from 'react';
import { ArrowLeft, CheckCircle, Flag, XCircle, User, FileText, CreditCard, Clock, AlertCircle } from 'lucide-react';
import { money, roleName, reviewPayment, invoiceApprovalStatus, invoiceReviewLabel, paymentReviewLabel, amountReceived, invoicePayable, isFullyPaid, isAwaitingPayment, formatMoment, paidPercent, DEFAULT_RELEASE_PERCENT, productionApprovalException, discountHoldsApproval } from '../../utils/oms';
import { Status } from '../../components/oms/Common';
import InvoiceActionConfirmModal from '../../components/oms/InvoiceActionConfirmModal';
import RecordPaymentForm from '../../components/oms/RecordPaymentForm';
import PaymentEvidenceGallery from '../../components/oms/PaymentEvidenceGallery';
import ClarificationImages from '../../components/oms/ClarificationImages';

export default function ReviewInvoicePage({ invoice, roleId, releasePercent = DEFAULT_RELEASE_PERCENT, onBack, onReview, onPaymentRecorded }) {
  const [pendingAction, setPendingAction] = useState(null);
  const [pendingTitle, setPendingTitle] = useState('');
  const [actionError, setActionError] = useState('');
  const [paymentAction, setPaymentAction] = useState(null);

  const requestAction = (action, title) => {
    setActionError('');
    setPendingAction(action);
    setPendingTitle(title || '');
  };

  // Everything below reads from the invoice. It previously applied a flat 5%
  // discount to every invoice, invented a ₦25,000 part-payment, and listed
  // three fixed garments — so Accounts were reviewing figures that had no
  // relationship to the invoice in front of them.
  const total = Number(invoice.total || 0);
  const discount = Number(invoice.eliteDiscountAmount || 0);
  const invoiceDiscount = Number(invoice.invoiceDiscountAmount || 0);
  const credit = Number(invoice.storeCreditApplied || 0);
  const payable = invoicePayable(invoice);
  // A part payment's amount is never recorded anywhere, so it is shown as
  // unrecorded rather than guessed at.
  const paid = amountReceived(invoice);
  const balance = paid === null ? null : Math.max(0, payable - paid);
  const asMoney = (value) => (value === null ? 'Not recorded' : money.format(value));
  const submittedOn = formatMoment(invoice.createdAt);
  const daysSince = invoice.createdAt
    ? Math.max(0, Math.floor((Date.now() - new Date(invoice.createdAt).getTime()) / 86400000))
    : null;
  const status = invoiceApprovalStatus(invoice) === 'Pending Accounts' ? 'Awaiting Review' : invoiceApprovalStatus(invoice);
  // Once an invoice is both Approved and fully paid, the decision is final —
  // re-flagging or rejecting a settled invoice after the fact isn't a real
  // workflow, it was just an oversight that every action button stayed live.
  const locked = status === 'Approved' && isFullyPaid(invoice);
  // An unpaid invoice hasn't been settled, so there is nothing here for
  // Accounts to approve, reject, or flag yet — it exists only as a record
  // until a payment comes in.
  const unpaidRecordOnly = !locked && isAwaitingPayment(invoice);
  // Invoices approved before the payment gate existed can be both Approved
  // and Unpaid at once — a real, inconsistent state, not a rendering bug —
  // so it gets its own message rather than the plain "not yet reviewed" one.
  const approvedButUnpaid = unpaidRecordOnly && status === 'Approved';
  // "Approve" used to mean two different things depending on how much had been
  // paid, so it is now two buttons, each only live for the case it names. A
  // partial payment under the release threshold is a call only an Admin or
  // Owner may make.
  const percentPaid = paidPercent(invoice);
  const settled = isFullyPaid(invoice) || percentPaid >= 100;
  const mayApproveShortfall = ['owner', 'admin'].includes(roleId);
  const belowThreshold = !settled && percentPaid < releasePercent;
  const discountHold = discountHoldsApproval(invoice);
  const completeBlocked = discountHold || (settled ? null : 'Only available once the invoice is fully paid');
  const partialBlocked = discountHold ? discountHold : settled
    ? 'This invoice is fully paid — use Approve Completed Payment'
    : status === 'Approved'
      ? 'This partial payment has already been approved'
    : belowThreshold && !mayApproveShortfall
      ? `Only ${Math.floor(percentPaid)}% paid — under ${releasePercent}%, so only an Admin or Owner can approve it`
      : null;
  const evidence = invoice.paymentEvidence || [];
  const mayReviewPayments = ['accounts', 'owner', 'admin'].includes(roleId);
  // Kept apart rather than merged into one field — a note left on an item and
  // the invoice's own notes answer different questions, and folding them
  // together with `||` used to mean only one of them was ever shown.
  const invoiceNotes = Array.isArray(invoice.notes) ? invoice.notes.filter(Boolean) : (invoice.notes ? [invoice.notes] : []);
  // A line's `amount` is its total after any discount on it; `rate` is the unit
  // price. The unit price is shown as the unit price and the total as the line's
  // own amount, so quantity is applied once and a discount once. (The amount used
  // to be shown as the unit price and then multiplied by the quantity again.)
  const items = (invoice.items?.length ? invoice.items : []).map((line) => {
    const quantity = Number(line.quantity || 1);
    const hasAmount = line.amount !== undefined && line.amount !== null && line.amount !== '';
    const hasRate = line.rate !== undefined && line.rate !== null && line.rate !== '';
    const total = hasAmount ? Number(line.amount) : Number(line.rate || 0) * quantity;
    const unitPrice = hasRate ? Number(line.rate) : (quantity ? total / quantity : total);
    return {
      name: line.description || line.name || 'Item',
      quantity,
      unitPrice,
      total,
      // Only when the line's own total is less than unit price times quantity.
      discount: Math.max(0, Number((unitPrice * quantity - total).toFixed(2))),
      note: line.note || '',
    };
  });

  return (
    <div className="os-page" style={{ maxWidth: 1200 }}>
      {/* Page Header */}
      <div className="os-page-header">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <button
            onClick={onBack}
            type="button"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', padding: '4px 0', color: '#8a7a6a', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}
          >
            <ArrowLeft size={14} />
            Back to Invoices
          </button>
          <nav style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#8a7a6a' }}>
            <span>Accounts</span>
            <span>›</span>
            <span>Invoices</span>
            <span>›</span>
            <strong style={{ color: '#1a1611' }}>Review Invoice</strong>
          </nav>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 2 }}>
            <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 22, color: '#1a1611' }}>
              Review Invoice {invoice.invoiceNumber}
            </h2>
            <Status>{invoiceReviewLabel(invoice)}</Status>
          </div>
          <p style={{ margin: 0, fontSize: 13, color: '#8a7a6a' }}>Review payment evidence and invoice details before approving.</p>
        </div>
      </div>

      {discountHold ? (
        <div role="status" data-testid="discount-hold-banner" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', background: '#fff5f0', border: '1px solid #f0c8b8', borderRadius: 8, color: '#8a3520', fontSize: 13, fontWeight: 600 }}>
          <AlertCircle size={15} />
          <span><strong>{invoice.discountApproval?.status === 'Rejected' ? 'Discount Rejected' : 'Discount Awaiting Approval'}.</strong> {discountHold}{invoice.discountApproval?.status === 'Rejected' && invoice.discountApproval?.note ? ` Note: ${invoice.discountApproval.note}` : ''}</span>
        </div>
      ) : null}

      {/* Status notice. Review decisions live in the Review Actions sidebar;
          duplicating them here made the top of the page an ambiguous shortcut
          bar with two different sets of controls for the same decision. */}
      {locked ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', background: '#f0faf4', border: '1px solid #b8e4cb', borderRadius: 8, color: '#2a7d4f', fontSize: 13, fontWeight: 700 }}>
          <CheckCircle size={15} /> Approved &amp; fully paid — this decision is final
        </div>
      ) : unpaidRecordOnly ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', background: approvedButUnpaid ? '#fff5f0' : '#f5f0e8', border: `1px solid ${approvedButUnpaid ? '#f0c8b8' : '#ddd5c8'}`, borderRadius: 8, color: approvedButUnpaid ? '#8a3520' : '#5a4e42', fontSize: 13, fontWeight: 700 }}>
          <AlertCircle size={15} />
          {approvedButUnpaid
            ? 'This invoice shows Approved but is still Unpaid — record the payment received below to correct it.'
            : 'Unpaid — record the payment received in the sidebar before this can be reviewed.'}
        </div>
      ) : null}

      {invoice.storeManagerClarification ? (
        <div style={{ padding: '12px 14px', background: '#f0faf4', border: '1px solid #b8e4cb', borderRadius: 8, color: '#245f40' }}>
          <strong style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Store Manager clarification</strong>
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55 }}>{invoice.storeManagerClarification}</p>
          <ClarificationImages invoiceNumber={invoice.invoiceNumber} count={(invoice.storeManagerClarificationImages || []).length} />
          <small style={{ display: 'block', marginTop: 6, color: '#568069' }}>
            {invoice.clarifiedBy || 'Store Manager'}{invoice.clarifiedAt ? ` · ${formatMoment(invoice.clarifiedAt)}` : ''}
          </small>
        </div>
      ) : null}

      {actionError ? (
        <p style={{ margin: 0, fontSize: 13, color: '#8a3520', background: '#fff5f0', border: '1px solid #f0c8b8', borderRadius: 8, padding: '10px 14px' }}>
          {actionError}
        </p>
      ) : null}

      {/* A `1fr` column will not shrink below its own content, so the order
          summary table pushed the first column to 818px, squeezed the evidence
          column to 135px — a strip of one-letter-per-line text — and pushed the
          actions off the right edge. minmax(0, 1fr) lets them share the room. */}
      <div className="review-invoice-grid">

        {/* Column 1: Invoice & Order Summary */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="os-card">
            <div className="os-card-head">
              <FileText size={16} style={{ color: '#c0a87a' }} />
              <div>
                <strong>Invoice &amp; Order Summary</strong>
                <p>Invoice details and customer info</p>
              </div>
            </div>
            <div className="os-card-body">
              {/* Invoice facts */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {[
                  ['Invoice Number', invoice.invoiceNumber],
                  ['Invoice Date', formatMoment(invoice.invoiceDate || invoice.createdAt)],
                  ['Store', invoice.store || 'Not assigned'],
                ].map(([label, val]) => (
                  <div key={label}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#8a7a6a', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 3 }}>{label}</div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#1a1611' }}>{val}</div>
                  </div>
                ))}
              </div>
              {/* Divider */}
              <div style={{ borderTop: '1px solid #f3ede5' }} />
              {/* Customer facts */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#f3ede5', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <User size={18} style={{ color: '#8a7a6a' }} />
                </div>
                <div>
                  <div style={{ fontWeight: 700, color: '#1a1611', fontSize: 14 }}>{invoice.customer}</div>
                  {discount ? <span style={{ fontSize: 9, fontWeight: 800, letterSpacing: '0.06em', color: '#c97b08', background: '#fff8ee', padding: '1px 5px', borderRadius: 4, border: '1px solid #f0ddb0' }}>ELITE CUSTOMER</span> : null}
                </div>
              </div>
              <div className="os-grid-2" style={{ gap: 10 }}>
                {[
                  ['Phone', invoice.phone || '—'],
                  ['Email', invoice.email || '—'],
                ].map(([label, val]) => (
                  <div key={label}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#8a7a6a', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 3 }}>{label}</div>
                    <div style={{ fontSize: 12, color: '#1a1611' }}>{val}</div>
                  </div>
                ))}
              </div>
              {/* Divider */}
              <div style={{ borderTop: '1px solid #f3ede5' }} />
              {/* Order summary table */}
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#5a4e42', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>Order Summary</div>
                <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 320 }}>
                  <thead>
                    <tr>
                      {['Item', 'Qty', 'Unit Price', 'Total'].map((col) => (
                        <th key={col} style={{ textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#8a7a6a', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '6px 0', borderBottom: '1px solid #f3ede5' }}>{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((line, index) => (
                      <tr key={`${line.name}-${index}`}>
                        <td style={{ padding: '8px 0', borderBottom: '1px solid #f3ede5', color: '#1a1611' }}>
                          {line.name}
                          {line.note ? <div style={{ marginTop: 3, fontSize: 12, fontWeight: 400, color: '#8a7a6a' }}>{line.note}</div> : null}
                        </td>
                        <td style={{ padding: '8px 0', borderBottom: '1px solid #f3ede5', color: '#5a4e42' }}>{line.quantity}</td>
                        <td style={{ padding: '8px 0', borderBottom: '1px solid #f3ede5', color: '#5a4e42' }}>{money.format(line.unitPrice)}</td>
                        <td style={{ padding: '8px 0', borderBottom: '1px solid #f3ede5', fontWeight: 600, color: '#1a1611' }}>
                          {money.format(line.total)}
                          {line.discount >= 0.5 ? <div style={{ fontSize: 11, fontWeight: 400, color: '#2a7d4f' }}>after − {money.format(line.discount)} discount</div> : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>
              {/* Totals */}
              <div style={{ background: '#faf7f3', borderRadius: 8, padding: '12px 14px' }}>
                {[
                  ['Subtotal', money.format(Number(invoice.subtotal || total)), false],
                  // Discount and credit lines only appear when they apply.
                  ...(invoiceDiscount ? [[`Invoice Discount${invoice.invoiceDiscountMode === 'percent' && Number(invoice.invoiceDiscountPercent) > 0 ? ` (${Number(Number(invoice.invoiceDiscountPercent).toFixed(2))}%)` : ''}`, `− ${money.format(invoiceDiscount)}`, true]] : []),
                  ...(discount ? [['Elite Discount', `− ${money.format(discount)}`, true]] : []),
                  ...(credit ? [['Store Credit Used', `− ${money.format(credit)}`, true]] : []),
                  ['Total Amount', money.format(payable), false],
                ].map(([label, val, isGreen]) => (
                  <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 0', borderBottom: '1px solid #eee5da', fontSize: 13 }}>
                    <span style={{ color: '#5a4e42' }}>{label}</span>
                    <span style={{ fontWeight: 700, color: isGreen ? '#2a7d4f' : '#1a1611' }}>{val}</span>
                  </div>
                ))}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0 0', fontSize: 14 }}>
                  <span style={{ fontWeight: 700, color: '#1a1611' }}>Amount Payable</span>
                  <span style={{ fontWeight: 800, color: '#1a1611', fontSize: 16 }}>{money.format(balance === null ? payable : balance)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Payment History */}
          <div className="os-card">
            <div className="os-card-head">
              <CreditCard size={16} style={{ color: '#c0a87a' }} />
              <div>
                <strong>Payment &amp; History</strong>
                <p>Payment status and timeline</p>
              </div>
            </div>
            <div className="os-card-body">
              <div className="os-grid-2" style={{ gap: 10 }}>
                {[
                  ['Payment Status', <Status>{invoice.paymentStatus}</Status>],
                  ['Amount Received', <span style={{ fontWeight: 700, color: paid === null ? '#8a7a6a' : '#2a7d4f' }}>{asMoney(paid)}</span>],
                  ['Balance Due', <span style={{ fontWeight: 700, color: balance === null ? '#8a7a6a' : '#8a3520' }}>{asMoney(balance)}</span>],
                  ['Payment Method', invoice.paymentMethod || '—'],
                  ['Submitted By', invoice.createdBy ? `${invoice.createdBy} (${roleName(invoice.createdByRole, 'Store Manager')})` : '—'],
                ].map(([label, val]) => (
                  <div key={label}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#8a7a6a', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 3 }}>{label}</div>
                    <div style={{ fontSize: 13, color: '#1a1611' }}>{val}</div>
                  </div>
                ))}
              </div>
              <div style={{ borderTop: '1px solid #f3ede5' }} />
              <div style={{ fontSize: 12, fontWeight: 700, color: '#5a4e42', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Payment History</div>
              {invoice.paymentHistory?.length ? (
                invoice.paymentHistory.map((entry, index) => (
                  <div key={`${entry.recordedAt}-${index}`} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '8px 0', borderBottom: '1px solid #f3ede5' }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: entry.reviewStatus === 'Flagged' ? '#c97b08' : entry.reviewStatus === 'Pending Accounts' ? '#c0a87a' : '#2a7d4f', marginTop: 4, flexShrink: 0 }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 11, color: '#8a7a6a' }}>Payment {index + 1} · {formatMoment(entry.recordedAt)}</div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: '#1a1611', marginTop: 2 }}>{entry.method}{entry.note ? ` · ${entry.note}` : ''}</div>
                      <div style={{ fontSize: 12, color: '#5a4e42' }}>{entry.recordedBy || 'Accounts'}</div>
                      {/* Each payment after the first is reviewed on its own, so
                          it carries its own status, receipts and decision. */}
                      {entry.reviewStatus ? (
                        <div style={{ marginTop: 6, display: 'grid', gap: 6 }}>
                          <div><Status>{paymentReviewLabel(entry)}</Status></div>
                          {entry.reviewStatus === 'Flagged' && entry.reviewNote ? <div style={{ fontSize: 12, color: '#7a6030' }}>Flagged: {entry.reviewNote}</div> : null}
                          {entry.clarification ? <div style={{ fontSize: 12, color: '#5a4e42' }}>Store Manager: {entry.clarification}</div> : null}
                          {entry.id && (entry.clarificationImages || []).length ? <ClarificationImages invoiceNumber={invoice.invoiceNumber} paymentId={entry.id} count={entry.clarificationImages.length} /> : null}
                          {entry.reviewStatus === 'Approved' && entry.reviewedBy ? <div style={{ fontSize: 11, color: '#8a7a6a' }}>Approved by {entry.reviewedBy}{entry.reviewedAt ? ` · ${formatMoment(entry.reviewedAt)}` : ''}</div> : null}
                          {entry.id && evidence.some((item) => item.paymentId === entry.id) ? (
                            <PaymentEvidenceGallery invoiceNumber={invoice.invoiceNumber} evidence={evidence} paymentId={entry.id} emptyMessage="No receipt attached to this payment." />
                          ) : null}
                          {mayReviewPayments && entry.id && entry.reviewStatus !== 'Approved' ? (
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                              <button type="button" disabled={Boolean(discountHold)} title={discountHold || undefined} style={{ padding: '6px 12px', border: '1px solid #ddd5c8', borderRadius: 8, background: '#fff', color: '#1a1611', fontSize: 12, fontWeight: 700, fontFamily: 'inherit', cursor: discountHold ? 'not-allowed' : 'pointer', opacity: discountHold ? 0.5 : 1 }} onClick={() => { setActionError(''); setPaymentAction({ entry, status: 'PaymentApproved' }); }}>Approve payment</button>
                              {entry.reviewStatus === 'Pending Accounts' ? <button type="button" style={{ padding: '6px 12px', border: '1px solid #ddd5c8', borderRadius: 8, background: '#fff', color: '#1a1611', fontSize: 12, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }} onClick={() => { setActionError(''); setPaymentAction({ entry, status: 'PaymentFlagged' }); }}>Flag for clarification</button> : null}
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                    <div style={{ fontWeight: 700, color: '#2a7d4f', fontSize: 13 }}>{money.format(Number(entry.amount || 0))}</div>
                  </div>
                ))
              ) : (
                <p style={{ margin: 0, fontSize: 12, color: '#8a7a6a' }}>No payments recorded yet.</p>
              )}
            </div>
          </div>
        </div>

        {/* Column 2: Payment Evidence */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* This panel used to render an invented GTBank transfer receipt —
              fixed reference number, account numbers and a "Successful" badge —
              regardless of what the Store Manager had actually attached, or
              whether they had attached anything at all. Accounts would have
              been confirming payments against a picture of nothing. */}
          <div className="os-card">
            <div className="os-card-head">
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: evidence.length ? '#2a7d4f' : '#c07a1e', flexShrink: 0 }} />
              <div>
                <strong>Payment Evidence</strong>
                <p style={{ color: evidence.length ? '#2a7d4f' : '#c07a1e' }}>
                  {evidence.length ? 'Uploaded by the Store Manager' : 'Nothing uploaded'}
                </p>
              </div>
            </div>
            <div className="os-card-body">
              <PaymentEvidenceGallery
                invoiceNumber={invoice.invoiceNumber}
                evidence={evidence}
                emptyMessage="No proof of payment was attached to this invoice. Flag it back to the Store Manager if evidence is required before you confirm."
              />
              {evidence.length ? (
                <dl className="review-evidence-meta" style={{ marginTop: 12 }}>
                  <div><dt>Amount recorded</dt><dd>{asMoney(paid)}</dd></div>
                </dl>
              ) : null}
            </div>
          </div>

          {/* Invoice Notes — separate from the notes left on individual items,
              which show against their own line in the Order Summary above. */}
          <div className="os-card">
            <div className="os-card-head">
              <FileText size={15} style={{ color: '#c0a87a' }} />
              <div>
                <strong>Invoice Notes</strong>
                <p>From Store Manager</p>
              </div>
            </div>
            <div className="os-card-body">
              {invoiceNotes.length ? (
                <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 8 }}>
                  {invoiceNotes.map((entry, index) => (
                    <li key={index} style={{ fontSize: 13, color: '#5a4e42', lineHeight: 1.6, background: '#faf7f3', padding: '10px 12px', borderRadius: 8, border: '1px solid #eee5da' }}>
                      {entry}
                    </li>
                  ))}
                </ul>
              ) : (
                <p style={{ margin: 0, fontSize: 13, color: '#8a7a6a', lineHeight: 1.6, background: '#faf7f3', padding: '10px 12px', borderRadius: 8, border: '1px solid #eee5da' }}>
                  No note was left with this invoice.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Column 3: Sidebar */}
        <aside className="os-sidebar">
          {/* Review Actions */}
          <div className="os-card">
            <div className="os-card-head">
              <div>
                <strong>Review Actions</strong>
                <p>{locked ? 'This decision is final' : unpaidRecordOnly ? 'Record a payment to continue' : 'Choose a decision below'}</p>
              </div>
            </div>
            {locked ? (
              <div className="os-card-body" style={{ padding: '12px' }}>
                <p style={{ margin: 0, fontSize: 12, color: '#8a7a6a', lineHeight: 1.5 }}>
                  Approved and fully paid invoices can no longer be flagged, rejected, or re-approved from here.
                </p>
              </div>
            ) : unpaidRecordOnly ? (
              <div className="os-card-body" style={{ padding: '12px' }}>
                <p style={{ margin: '0 0 10px', fontSize: 12, color: '#8a7a6a', lineHeight: 1.5 }}>
                  {approvedButUnpaid
                    ? 'This invoice was approved with nothing recorded against it. Record what was actually received to bring its payment status in line.'
                    : 'There is nothing to approve, reject, or flag until a payment is recorded. Once enough has been paid, the usual decisions open up here.'}
                </p>
                <RecordPaymentForm
                  invoiceNumber={invoice.invoiceNumber}
                  balance={balance === null ? payable : balance}
                  defaultMethod={invoice.paymentMethodKey || 'transfer'}
                  onRecorded={(updated) => onPaymentRecorded?.(updated)}
                />
              </div>
            ) : (
            <div className="os-card-body" style={{ gap: 8, padding: '12px' }}>
              {[
                [<CheckCircle size={15} />, 'Approve Completed Payment', 'Payment received in full — release to production', 'Approved', '#2a7d4f', '#f0faf4', '#b8e4cb', completeBlocked],
                [<img src="/70-percent-payment.svg" alt="" width="28" height="28" />, 'Approve Partial Payment', status === 'Approved' ? 'Partial payment already approved' : belowThreshold ? `Under ${releasePercent}% — Admin or Owner only` : `At least ${releasePercent}% received — release to production`, 'Approved', '#2f8522', '#f4fbf1', '#cce7c2', partialBlocked],
                [<XCircle size={15} />, 'Reject Invoice', 'Reject and send back to store', 'Rejected', '#8a3520', '#fff5f0', '#f0c8b8'],
                [<Flag size={15} />, 'Flag for Clarification', 'Request more info from store', 'Flagged', '#5a4e42', '#f5f0e8', '#ddd5c8'],
              ].map(([icon, title, detail, action, color, bg, border, blocked]) => (
                <button
                  key={title}
                  type="button"
                  disabled={Boolean(blocked)}
                  title={blocked || undefined}
                  onClick={() => requestAction(action, title)}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: bg, border: `1px solid ${border}`, borderRadius: 8, cursor: blocked ? 'not-allowed' : 'pointer', opacity: blocked ? 0.5 : 1, width: '100%', textAlign: 'left', fontFamily: 'inherit', transition: 'opacity 0.15s', color }}
                >
                  <span style={{ flexShrink: 0 }}>{icon}</span>
                  <span>
                    <span style={{ display: 'block', fontSize: 13, fontWeight: 700 }}>{title}</span>
                    <span style={{ display: 'block', fontSize: 11, marginTop: 2, opacity: 0.8 }}>{detail}</span>
                  </span>
                </button>
              ))}
            </div>
            )}
          </div>

          {/* Review Information */}
          <div className="os-summary-card">
            <header>
              <AlertCircle size={15} />
              <h3>Review Information</h3>
            </header>
            <dl>
              <dt>Submitted By</dt>
              <dd>{invoice.createdBy ? `${invoice.createdBy} (${roleName(invoice.createdByRole, 'Store Manager')})` : '—'}</dd>
              <dt>Submitted On</dt>
              <dd>{submittedOn}</dd>
              <dt>Store</dt>
              <dd>{invoice.store || '—'}</dd>
              <dt>Order Sheet</dt>
              <dd style={{ color: invoice.orderSheet ? '#2a7d4f' : '#8a7a6a' }}>{invoice.orderSheet ? 'Attached' : 'Not attached'}</dd>
              <dt>Production Status</dt>
              <dd style={{ color: invoice.orderStatus === 'Approved' ? '#2a7d4f' : '#8a3520' }}>{invoice.orderStatus || 'Not released'}</dd>
              <dt>Days Since Submitted</dt>
              <dd>{daysSince === null ? '—' : `${daysSince} day${daysSince === 1 ? '' : 's'}`}</dd>
            </dl>
          </div>

          {/* Activity Log */}
          <div className="os-card">
            <div className="os-card-head">
              <Clock size={15} style={{ color: '#c0a87a' }} />
              <div>
                <strong>Activity Log</strong>
              </div>
            </div>
            <div className="os-card-body" style={{ gap: 0, padding: '14px' }}>
              {(() => { const activityEntries = [
                [submittedOn, 'Invoice submitted', invoice.createdBy ? `by ${invoice.createdBy} (${roleName(invoice.createdByRole, 'Store Manager')})` : `${invoice.store || 'Store'} store`, '#2a7d4f'],
                // An Owner or Admin may send an order to production without the
                // payment asked for; the record says who did, when, and why.
                ...(productionApprovalException(invoice.orderSheet) ? [[
                  productionApprovalException(invoice.orderSheet).at ? formatMoment(productionApprovalException(invoice.orderSheet).at) : '—',
                  'Approved for production without meeting the payment requirement',
                  `by ${productionApprovalException(invoice.orderSheet).by}${productionApprovalException(invoice.orderSheet).reason ? ` — ${productionApprovalException(invoice.orderSheet).reason}` : ''}`,
                  '#8a5a00',
                ]] : []),
                // The last two steps describe where the invoice actually stands
                // rather than always reading as though nobody had looked at it.
                ['—', status === 'Awaiting Review' ? 'Under review' : `Marked ${status}`, status === 'Awaiting Review' ? 'Pending your action' : 'Decision recorded', status === 'Awaiting Review' ? '#c97b08' : '#2a7d4f'],
                ['—', status === 'Approved' ? 'Released to production' : 'Awaiting approval', status === 'Approved' ? 'Order sheet can be raised' : 'Will be sent to production', '#8a7a6a'],
              ]; return activityEntries.map(([date, title, note, color], index) => (
                <div key={title} style={{ display: 'flex', gap: 10, paddingBottom: index < activityEntries.length - 1 ? 14 : 0, position: 'relative' }}>
                  {index < activityEntries.length - 1 && (
                    <div style={{ position: 'absolute', left: 5, top: 16, width: 1, height: 'calc(100% - 8px)', background: '#f3ede5' }} />
                  )}
                  <div style={{ width: 12, height: 12, borderRadius: '50%', background: color, marginTop: 3, flexShrink: 0, position: 'relative', zIndex: 1 }} />
                  <div>
                    <div style={{ fontSize: 11, color: '#8a7a6a' }}>{date}</div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#1a1611', marginTop: 2 }}>{title}</div>
                    <div style={{ fontSize: 11, color: '#5a4e42', marginTop: 1 }}>{note}</div>
                  </div>
                </div>
              )); })()}
            </div>
          </div>
        </aside>
      </div>

      {/* Footer Note */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '12px 14px', background: '#fffbf0', border: '1px solid #f0ddb0', borderRadius: 10, color: '#7a6030' }}>
        <AlertCircle size={14} style={{ color: '#c97b08', flexShrink: 0, marginTop: 1 }} />
        <p style={{ margin: 0, fontSize: 12, lineHeight: 1.5 }}>
          {locked
            ? 'This invoice is Approved and fully paid. That decision is final and can no longer be changed from here.'
            : unpaidRecordOnly
            ? (approvedButUnpaid
              ? 'This invoice is marked Approved but no payment is on record — record it in the sidebar to correct the payment status.'
              : 'This invoice is Unpaid. Record the payment received in the sidebar before it can be reviewed.')
            : status === 'Awaiting Review'
            ? 'This invoice is currently awaiting your review. Once approved, it will be automatically sent to Production.'
            : `This invoice has been marked ${status}. Choosing another action below will replace that decision.`}
        </p>
      </div>

      {paymentAction && (
        <InvoiceActionConfirmModal
          invoice={invoice}
          payment={paymentAction.entry}
          status={paymentAction.status}
          onCancel={() => setPaymentAction(null)}
          onConfirm={async (note) => {
            try {
              const updated = await reviewPayment(invoice.invoiceNumber, paymentAction.entry.id, paymentAction.status === 'PaymentApproved' ? 'Approved' : 'Flagged', note);
              if (updated) onPaymentRecorded?.(updated);
              setPaymentAction(null);
            } catch (requestError) {
              setActionError(requestError.response?.data?.message || 'That decision could not be saved.');
              setPaymentAction(null);
            }
          }}
        />
      )}

      {pendingAction && (
        <InvoiceActionConfirmModal
          invoice={invoice}
          status={pendingAction === 'Approved' && pendingTitle === 'Approve Partial Payment' ? 'ApprovedPartial' : pendingAction === 'Approved' ? 'ApprovedComplete' : pendingAction}
          onCancel={() => setPendingAction(null)}
          onConfirm={async (note) => {
                        try {
              await onReview(invoice, pendingAction, note);
              setPendingAction(null);
            } catch (requestError) {
              // The decision never landed — most often an Approve rejected for
              // being under the payment threshold — so it stays visible here
              // rather than the modal just closing as if it had worked.
              setActionError(requestError.response?.data?.message || 'That decision could not be saved.');
              setPendingAction(null);
            }
          }}
        />
      )}

    </div>
  );
}
