import { useEffect, useState } from 'react';
import { api } from '../lib/api';

export const money = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 0,
});

// The single source of truth for what stores exist, used everywhere a store
// needs to be picked or listed — so adding a store in one place makes it show
// up everywhere else, rather than each screen keeping its own guess.
export const useStores = () => {
  const [stores, setStores] = useState([]);
  useEffect(() => {
    api.get('/oms/stores')
      .then((response) => {
        const list = response.data?.data?.stores;
        if (Array.isArray(list)) setStores(list);
      })
      .catch(() => {});
  }, []);
  return stores;
};

export const useDepartments = () => {
  const [departments, setDepartments] = useState([]);
  useEffect(() => {
    api.get('/oms/departments')
      .then((response) => {
        const list = response.data?.data?.departments;
        if (Array.isArray(list)) setDepartments(list);
      })
      .catch(() => {});
  }, []);
  return departments;
};

// The calendar date here, not in UTC. toISOString() reports the UTC day, so
// between midnight and 01:00 in Lagos this returned yesterday — which set the
// invoice date a day back and capped every date picker a day short.
const localIso = (date) => {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

export const todayIso = () => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
};

// An invoice stands for 48 hours, so its due date is derived from the day it
// was raised rather than typed in.
export const addDaysIso = (iso, days) => {
  const date = new Date(`${iso}T00:00:00`);
  date.setDate(date.getDate() + days);
  // Built from the local parts, not toISOString(). Midnight in Lagos is the
  // previous day in UTC, so serialising through UTC shifted every date back
  // one — a 48-hour due date printed as 24.
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

// Where a customer sits with the shop. Replaces the old Active / Inactive /
// Archived select: archiving is the Archive button's job, not a status, and
// having both meant two fields called Status on the same screen.
export const CUSTOMER_STATUSES = ['Contact', 'Potential', 'Paying', 'Lost', 'Active', 'Periodic'];

// Whether a customer is on the elite tier. The tier is set on the customer's
// profile by an Owner or Admin, and the discount follows from it — it is not
// something a store manager applies by hand on the invoice.
export const isEliteCustomer = (customer) => /elite/i.test(String(customer?.category || ''));

// What to call a customer on a list. The tier they have been given comes first —
// an elite member is an elite member however many orders they have — and the
// order count only decides between New and Returning when nothing was set.
export const customerTierLabel = (customer) => {
  const category = String(customer?.category || '').trim();
  if (category && !['New', 'Returning'].includes(category)) return category;
  return Number(customer?.totalOrders) > 1 ? 'Returning' : 'New';
};
export const invoiceSeed = () => `INV${Math.floor(Math.random() * 90000) + 10000}`;
export const invoiceItemSeed = () => `item-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
export const trackingTokenSeed = () => Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-8);
export const toNumber = (value) => Number(value) || 0;

export const dateInputValue = (value, fallback = todayIso()) => {
  if (!value) return fallback;
  return String(value).slice(0, 10);
};

// What the customer is shown on their tracking page. Anything that was not
// Ready used to read as In Progress, so an order sat there claiming to be on a
// tailor's table from the moment the invoice was sent. Work is only in progress
// once a tailor has started it.
export const customerStatus = (status) => {
  // A collected order is at the last step: the customer has it.
  if (status === 'Ready' || status === 'Ready for Collection' || status === 'Collected' || status === 'Completed') return 'Ready for Collection';
  if (status === 'In Progress') return 'In Progress';
  return 'Order Received';
};

export const CUSTOMER_TRACKING_STEPS = ['Order Received', 'In Progress', 'Ready for Collection'];

export const paymentStatusLabels = {
  unpaid: 'Unpaid',
  partial_paid: 'Partial Paid',
  fully_paid: 'Fully Paid',
};

export const invoiceApprovalStatus = (invoice) => invoice?.accountApprovalStatus || 'Pending Accounts';
export const isInvoiceApproved = (invoice) => invoiceApprovalStatus(invoice) === 'Approved';

// The API only ever labels payment as Unpaid / Partial Paid / Fully Paid, but
// older records were written with looser wording, so both are accepted here.
const UNPAID_LABELS = ['Unpaid', 'Not Paid', 'Awaiting Payment'];
export const isAwaitingPayment = (invoice) => UNPAID_LABELS.includes(invoice?.paymentStatus);
export const isFullyPaid = (invoice) => ['Fully Paid', 'Paid'].includes(invoice?.paymentStatus);
export const isPartiallyPaid = (invoice) => invoice?.paymentStatus === 'Partial Paid';

const PAYMENT_STATUS_KEYS = { 'Fully Paid': 'fully_paid', Paid: 'fully_paid', Unpaid: 'unpaid', 'Not Paid': 'unpaid', 'Awaiting Payment': 'unpaid' };

// Invoice dates arrive either as a full timestamp or as a plain calendar date.
// Formatting the second kind with a time prints a midnight that nobody entered
// — and, once the timezone is applied, one that reads as 01:00.
export const formatMoment = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const dateOnly = typeof value === 'string' && !/\d:\d/.test(value);
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(dateOnly ? {} : { hour: '2-digit', minute: '2-digit' }),
  });
};

// Whole days between now and a delivery date. Order lists were labelling rows
// from their position in the table — the fourth row and beyond read "Overdue"
// whatever its date said, and the first three counted down 4, 3, 2 days.
// Counted in whole days on the calendar, the way a person counts them: an
// invoice raised on the 16th and due on the 18th has two days left, not three.
// Measuring from the current moment to the last second of the due date and
// rounding up added a day to every order on the board.
export const daysUntilDue = (value) => {
  if (!value) return null;
  const due = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(due.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((due.getTime() - today.getTime()) / 86400000);
};

// An order is an invoice somebody has paid for, in full or in part. An invoice
// nobody has paid anything on is only a quote until then.
export const isOrder = (invoice) => ['Fully Paid', 'Paid', 'Partial Paid'].includes(invoice?.paymentStatus);

// How many of an order's departments their tailors have marked ready. Each
// department stands on its own: this is what the Production Manager reviews
// before confirming the order as a whole.
export const departmentReadiness = (job) => {
  const holders = Array.isArray(job?.items) && job.items.length ? job.items : [job || {}];
  let total = 0;
  let ready = 0;
  holders.forEach((holder) => {
    (Array.isArray(holder.departments) ? holder.departments : []).forEach((department) => {
      total += 1;
      if (holder.departmentReady?.[department]) ready += 1;
    });
  });
  return { total, ready };
};

// Work that is done has nothing left to count down to.
export const isFinishedStatus = (status) => ['Ready', 'Ready for Collection', 'Completed'].includes(status);

export const dueDateLabel = (value, status) => {
  if (isFinishedStatus(status)) return '';
  const days = daysUntilDue(value);
  if (days === null) return '';
  if (days < 0) return `${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'} overdue`;
  if (days === 0) return 'Due today';
  return `${days} day${days === 1 ? '' : 's'} left`;
};

// The share of an invoice that has been paid, measured against what is payable
// rather than against the headline total.
export const DEFAULT_RELEASE_PERCENT = 70;

export const paidPercent = (invoice) => {
  const payable = invoicePayable(invoice);
  if (payable <= 0) return 100;
  return (toNumber(invoice?.paid) / payable) * 100;
};

// invoice.total is already net of the elite discount and store credit — both
// are applied once, when the invoice is raised — so this used to subtract
// them a second time and undercount what was actually payable.
// The Store Manager's lead time: On Time when the order was marked ready on or
// before the delivery date they chose, Delayed when after it. Days are Lagos days
// (the server works it out the same way). Nothing until it has been marked ready.
export const leadTimeStatus = (deliveryDate, readyAt) => {
  const due = String(deliveryDate || '').slice(0, 10);
  const at = readyAt ? new Date(readyAt) : null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due) || !at || Number.isNaN(at.getTime())) return null;
  const readyDay = new Date(at.getTime() + 3600000).toISOString().slice(0, 10);
  return readyDay <= due ? 'On Time' : 'Delayed';
};

// On Time or Delayed for a tailor's job: when it was marked ready against the
// date Production gave the tailor. Never the customer's delivery date, which is
// the Store Manager's measure and is worked out separately.
export const tailorTiming = (finishedAt, dueDate) => {
  if (!finishedAt || !dueDate) return null;
  const finished = new Date(finishedAt);
  const due = new Date(`${String(dueDate).slice(0, 10)}T23:59:59`);
  if (Number.isNaN(finished.getTime()) || Number.isNaN(due.getTime())) return null;
  return finished <= due ? 'On Time' : 'Delayed';
};

export const invoicePayable = (invoice) => Math.max(0, toNumber(invoice?.total));

// An invoice carries a payment status but no figure for what was handed over,
// so a part payment's amount is genuinely unknown — null says so rather than
// letting the screens fill the gap with a number nobody recorded.
export const amountReceived = (invoice) => {
  const recordedAmount = [
    invoice?.paid,
    invoice?.amountPaid,
    invoice?.amountReceived,
    invoice?.paymentAmount,
    invoice?.payload?.paid,
    invoice?.payload?.amountPaid,
    invoice?.payload?.amountReceived,
    invoice?.payload?.paymentAmount,
  ].find((value) => value !== undefined && value !== null && value !== '');
  if (recordedAmount !== undefined) return toNumber(recordedAmount);
  if (isFullyPaid(invoice)) return invoicePayable(invoice);
  if (isAwaitingPayment(invoice)) return 0;
  return null;
};

// Outstanding is only certain when the received amount is; a part-paid invoice
// owes somewhere between everything and nothing.
export const amountOutstanding = (invoice) => {
  const received = amountReceived(invoice);
  return received === null ? null : Math.max(0, invoicePayable(invoice) - received);
};

// Rebuilds the request body the invoice HTML endpoint expects from a row in the
// sent-invoice list, so the document can be re-rendered away from the create screen.
export const invoiceDocumentPayload = (invoice) => ({
  store: invoice.storeKey || String(invoice.store || 'lekki').toLowerCase(),
  invoiceNumber: invoice.invoiceNumber,
  invoiceDate: invoice.invoiceDate || invoice.createdAt,
  // The order sheet's delivery date, when there is one; blank until then.
  deliveryDate: invoice.deliveryDate || '',
  customer: { name: invoice.customer, phone: invoice.phone || '', email: invoice.email || '' },
  items: invoice.items?.length ? invoice.items : [{ description: invoice.item || 'Custom order', quantity: invoice.pieces || 1, rate: toNumber(invoice.total), amount: toNumber(invoice.total) }],
  subtotal: invoice.subtotal || toNumber(invoice.total),
  eliteDiscountAmount: invoice.eliteDiscountAmount || 0,
  storeCreditApplied: invoice.storeCreditApplied || 0,
  // A discount on the whole invoice, as it was entered.
  invoiceDiscountMode: invoice.invoiceDiscountMode === 'amount' ? 'amount' : 'percent',
  invoiceDiscountPercent: invoice.invoiceDiscountPercent || 0,
  invoiceDiscountAmount: invoice.invoiceDiscountAmount || 0,
  balanceDue: invoice.balanceDue ?? toNumber(invoice.total),
  // What has been paid so far. Left out, the document read nothing as received,
  // so a part-paid invoice downloaded with its Amount Due equal to the whole
  // total and no payment line at all.
  amountReceived: amountReceived(invoice) ?? 0,
  // Every payment on the invoice, one by one with its date, so the document
  // lists them rather than printing one running sum.
  payments: Array.isArray(invoice.paymentHistory) ? invoice.paymentHistory : [],
  paymentStatus: invoice.paymentStatusKey || PAYMENT_STATUS_KEYS[invoice.paymentStatus] || 'partial_paid',
  paymentMethod: invoice.paymentMethodKey || String(invoice.paymentMethod || 'transfer').toLowerCase(),
  trackingToken: invoice.trackingToken,
  trackingUrl: invoice.trackingUrl,
  notes: invoice.notes,
});

// A tab has to be opened inside the click itself. Opened after an await — once
// the invoice HTML has come back from the server — the browser treats it as an
// unrequested popup and blocks it, so nothing happens at all.
export const openDocumentTab = () => {
  try {
    return window.open('', '_blank');
  } catch {
    return null;
  }
};

// Shows the invoice as a document the reader can then print or save.
//
// This used to go straight to a hidden iframe and call print() on it. On a
// phone that frequently does nothing whatsoever, and because the iframe is
// invisible there is no way to tell a silent failure from a dead button — which
// is how it was reported. Opening the document in a tab always shows something;
// on a desktop the print dialog still follows automatically.
export const presentInvoiceDocument = (html, invoiceNumber = 'invoice', tab = null) => {
  refusePendingDocument(html);
  if (tab && !tab.closed) {
    tab.document.open();
    tab.document.write(html);
    tab.document.close();
    try { tab.document.title = invoiceNumber; } catch { /* cross-origin guard */ }

    const isTouch = typeof window !== 'undefined'
      && window.matchMedia?.('(hover: none) and (pointer: coarse)').matches;
    if (!isTouch) {
      // The document has to have laid out before it can be printed.
      tab.addEventListener?.('load', () => tab.print?.());
      window.setTimeout(() => { try { tab.print?.(); } catch { /* dismissed */ } }, 400);
    }
    return 'tab';
  }

  // Popup blocked: fall back to the hidden frame rather than doing nothing.
  printInvoiceHtml(html, invoiceNumber);
  return 'print';
};

// Prints the invoice document on its own. Printing the page directly would
// capture the surrounding app chrome — nav, buttons and all — inside the PDF.
export const printInvoiceHtml = (html, invoiceNumber = 'invoice') => {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  document.body.appendChild(frame);

  const cleanUp = () => frame.remove();
  frame.onload = () => {
    const view = frame.contentWindow;
    view.document.title = invoiceNumber;
    view.focus();
    view.print();
    // Safari fires no afterprint for iframes, so fall back to a timer.
    view.addEventListener?.('afterprint', cleanUp);
    window.setTimeout(cleanUp, 60000);
  };
  frame.srcdoc = html;
};

// "Download PDF" opened a print dialog, which is not downloading. The invoice
// document is laid out off-screen at its own width, photographed, and written
// into a PDF the browser then saves — so the button produces a file.
//
// The libraries are pulled in only when the button is used: together they are
// about a megabyte, and most sessions never download an invoice.
// The server draws this mark across any invoice whose discount an Owner or Admin
// has not approved. Such a document can be looked at but not saved or printed.
export const PENDING_APPROVAL_MARK = 'data-watermark="pending-approval"';
export const PENDING_APPROVAL_MESSAGE = 'This invoice has a discount that is waiting for an Owner or Admin to approve it, so it cannot be downloaded or shared yet.';
// Why payment on this invoice cannot be approved yet, or '' when nothing holds it. Accounts
// cannot approve payment, and nobody can approve it, until an Owner or Admin has approved the discount.
export const DISCOUNT_REJECTED_MESSAGE = 'The discount on this invoice was rejected, so it cannot be approved for payment until the discount is corrected and approved.';
export const discountHoldsApproval = (invoice) => {
  const record = invoice?.discountApproval;
  if (!record || record.status === 'Approved') return '';
  return record.status === 'Rejected'
    ? DISCOUNT_REJECTED_MESSAGE
    : 'This invoice has a discount that is waiting for an Owner or Admin to approve it, so it cannot be approved for payment yet.';
};
const refusePendingDocument = (html) => {
  if (!String(html || '').includes(PENDING_APPROVAL_MARK)) return;
  const error = new Error(PENDING_APPROVAL_MESSAGE);
  // Callers read the message the way they read a server's refusal.
  error.response = { data: { message: PENDING_APPROVAL_MESSAGE } };
  throw error;
};

export const downloadInvoicePdf = async (html, invoiceNumber = 'invoice') => {
  refusePendingDocument(html);
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);

  // Rendered in a real frame rather than a detached node: the invoice template
  // is a full document with its own <head>, and its layout depends on that.
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:820px;height:1200px;border:0;';
  document.body.appendChild(frame);

  try {
    await new Promise((resolve) => {
      frame.onload = resolve;
      frame.srcdoc = html;
    });

    const view = frame.contentWindow;
    const body = view.document.body;
    // Give webfonts and images a moment, or they photograph as blank boxes.
    await view.document.fonts?.ready?.catch(() => {});
    await new Promise((resolve) => window.setTimeout(resolve, 250));

    const canvas = await html2canvas(body, {
      backgroundColor: '#ffffff',
      scale: 2,
      useCORS: true,
      windowWidth: 820,
      height: body.scrollHeight,
    });

    const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imageHeight = (canvas.height * pageWidth) / canvas.width;
    const image = canvas.toDataURL('image/jpeg', 0.92);

    // A long invoice runs onto further pages rather than being squashed onto one.
    // The page is a photograph cut at a fixed height, so a block that has to stay
    // whole (the payment breakdown, the tracking box) is moved up to the next page
    // instead of being cut through. Anything marked data-keep-together is treated so.
    const toPoints = pageWidth / canvas.width;
    const pageSpan = pageHeight / toPoints;
    const scale = canvas.width / 820;
    const bodyTop = body.getBoundingClientRect().top;
    const keepTogether = [...body.querySelectorAll('[data-keep-together]')].map((element) => {
      const box = element.getBoundingClientRect();
      return { top: (box.top - bodyTop) * scale, bottom: (box.bottom - bodyTop) * scale };
    });
    const slices = [];
    let sliceStart = 0;
    while (sliceStart < canvas.height - 1) {
      let sliceEnd = Math.min(sliceStart + pageSpan, canvas.height);
      if (sliceEnd < canvas.height) {
        const cut = keepTogether.find((block) => block.top < sliceEnd && block.bottom > sliceEnd
          && block.top > sliceStart + pageSpan * 0.25 && (block.bottom - block.top) < pageSpan);
        if (cut) sliceEnd = cut.top;
      }
      slices.push({ start: sliceStart, end: sliceEnd });
      sliceStart = sliceEnd;
    }
    slices.forEach((slice, index) => {
      if (index) pdf.addPage();
      pdf.addImage(image, 'JPEG', 0, -slice.start * toPoints, pageWidth, imageHeight);
      // The part of the photograph below where this page was cut belongs to the
      // next page; cover it so it is not printed twice.
      const cutAt = (slice.end - slice.start) * toPoints;
      if (slice.end < canvas.height && cutAt < pageHeight - 1) {
        pdf.setFillColor(232, 232, 232);
        pdf.rect(0, cutAt, pageWidth, pageHeight - cutAt, 'F');
        pdf.setFillColor(255, 255, 255);
        pdf.rect((30 / 820) * pageWidth, cutAt, (760 / 820) * pageWidth, pageHeight - cutAt, 'F');
      }
    });

    pdf.save(`${invoiceNumber}.pdf`);
    return 'downloaded';
  } finally {
    frame.remove();
  }
};

// Measurements can arrive as a written note or as named figures; either counts.
export const hasMeasurements = (job) => {
  if (job?.measurementDetails && typeof job.measurementDetails === 'object') {
    if (Object.values(job.measurementDetails).some((value) => String(value ?? '').trim())) return true;
  }
  return Boolean(String(job?.measurements ?? '').trim());
};

// What is keeping a job out of production, or null when nothing is.
//
// The rules, in the order they are checked:
//   1. Accounts have to have approved the invoice.
//   2. Enough of the invoice has to have been paid — the threshold is set in
//      Settings and defaults to 70%.
//   3. The garment has to have measurements, since a tailor cannot cut without.
//
// A reason rather than a boolean, so the board can say why a job is held
// instead of quietly leaving it out.
export const productionBlockReason = (job, invoices, releasePercent = DEFAULT_RELEASE_PERCENT) => {
  if (!job?.invoiceNumber) return null;
  const invoice = invoices.find((item) => item.invoiceNumber === job.invoiceNumber);

  // An Owner or Admin has already sent this one through knowing it was
  // held — for whatever reason it was held, not only an underpaid invoice.
  // Checked first: lower down, an override only ever escaped the payment
  // threshold and never "Accounts haven't approved this yet", so overriding
  // a job held on approval left it sitting in the queue unchanged even
  // though the button for it was shown and the override was recorded.
  if (job.productionOverride) return hasMeasurements(job) ? null : 'Measurements missing';

  if (!isInvoiceApproved(invoice)) return 'Awaiting Accounts approval';

  if (!isFullyPaid(invoice)) {
    const percent = paidPercent(invoice);
    if (percent < releasePercent) {
      return percent > 0
        ? `Only ${Math.floor(percent)}% paid — ${releasePercent}% needed`
        : `Invoice unpaid — ${releasePercent}% needed`;
    }
  }
  if (!hasMeasurements(job)) return 'Measurements missing';
  // Fabric the order still needs is not in stock (the server keeps this up to date as stock moves).
  if (job.fabricHold?.reason) return job.fabricHold.reason;
  return null;
};

// An order item can be shared between several tailors, so "is this mine?" is a
// question about the item list as well as the single name the board carries.
export const jobTailors = (job) => {
  const fromItems = [...(job?.items || []).flatMap((item) => item.tailors || []), ...(Array.isArray(job?.tailors) ? job.tailors : [])];
  const named = job?.tailor && job.tailor !== 'Unassigned' ? [job.tailor] : [];
  return [...new Set([...fromItems, ...named])];
};

// Where one tailor stands on one job: 'ready' once their own department(s) are
// done (or the order itself is Ready), 'in_progress' once the order is under
// way, otherwise 'in_queue'. My Tasks and My Log both read this, so the two
// pages cannot count the same job differently.
export const tailorJobStatus = (order, tailorName, tailorDepartments = []) => {
  const belongs = (item) => {
    const departments = Array.isArray(item?.departments) ? item.departments : [];
    const assigned = Array.isArray(item?.tailors) ? item.tailors.includes(tailorName) : true;
    return assigned && (!departments.length || departments.some((department) => tailorDepartments.includes(department)));
  };
  const items = order.items?.length ? order.items.filter(belongs) : (belongs(order) ? [order] : []);
  const mineDone = items.length > 0 && items.every((item) => {
    if (Array.isArray(item.tailorAssignments) && item.tailorAssignments.some((line) => line.tailor === tailorName)) {
      return Boolean(item.tailorReadyAt?.[tailorName]);
    }
    const owned = (item.departments || []).filter((department) => tailorDepartments.includes(department));
    return owned.length
      ? owned.every((department) => item.departmentReady?.[department])
      : tailorDepartments.some((department) => item.departmentReady?.[department]);
  });
  if (order.status === 'Ready' || order.status === 'Ready for Collection' || mineDone) return 'ready';
  if (order.status === 'In Progress') return 'in_progress';
  return 'in_queue';
};

export const worksOnJob = (job, tailorName) => (
  Boolean(tailorName) && jobTailors(job).includes(tailorName)
);

// Work is counted in garment pieces, not orders. These read a job the way the
// server does (utils/tailorTargets.js there), so the figures agree with it.
const asPieces = (value) => Math.max(1, Math.floor(Number(value) || 1));

// A tailor's own share of one garment: every piece given to them, added up across
// all the departments they hold it in (3 pieces in each of two departments is 6).
// An older garment that only names its tailor (no shares) gives them all its pieces in
// each department of the garment they work in, where their departments are known.
export const tailorPiecesOnItem = (item, tailorName, tailorDepartments = []) => {
  const shares = Array.isArray(item?.tailorAssignments) ? item.tailorAssignments : [];
  if (shares.length) {
    return shares.filter((line) => line.tailor === tailorName).reduce((sum, line) => sum + asPieces(line.pieces), 0);
  }
  if (!(Array.isArray(item?.tailors) && item.tailors.includes(tailorName))) return 0;
  const held = (Array.isArray(item?.departments) ? item.departments : []).filter((department) => tailorDepartments.includes(department)).length;
  return asPieces(item.pieces) * Math.max(1, held);
};

// Everything made on one garment, added up across its departments: 3 pieces in each of
// two departments is 6. Never less than the garment's own count.
export const itemPieceTotal = (item) => {
  const shares = Array.isArray(item?.tailorAssignments) ? item.tailorAssignments : [];
  const given = shares.reduce((sum, line) => sum + asPieces(line.pieces), 0);
  return Math.max(asPieces(item?.pieces), given);
};

// The same for a whole order.
export const jobPieceTotal = (job) => {
  const items = Array.isArray(job?.items) ? job.items : [];
  return items.length ? items.reduce((sum, item) => sum + itemPieceTotal(item), 0) : asPieces(job?.pieces);
};

export const tailorPiecesOnJob = (job, tailorName, tailorDepartments = []) => {
  const items = Array.isArray(job?.items) ? job.items : [];
  const named = items.reduce((sum, item) => sum + tailorPiecesOnItem(item, tailorName, tailorDepartments), 0);
  if (named) return named;
  if (!worksOnJob(job, tailorName)) return 0;
  if (!items.length) return asPieces(job.pieces);
  return items.filter((item) => !item.tailors?.length && !item.tailorAssignments?.length)
    .reduce((sum, item) => sum + asPieces(item.pieces), 0);
};

// Why a job cannot be marked Ready yet, or ''. The server holds the same rule
// (readyBlockReason in routes/oms.routes.js); this is what the screen says.
export const readyBlockReason = (job, departmentName = (key) => key) => {
  const hasItems = Array.isArray(job?.items) && job.items.length > 0;
  const problems = [];
  (hasItems ? job.items : [job || {}]).forEach((item, index) => {
    const label = item.item || `Item ${index + 1}`;
    const pieces = asPieces(item.pieces);
    const departments = Array.isArray(item.departments) ? item.departments : [];
    const shares = Array.isArray(item.tailorAssignments) ? item.tailorAssignments : [];
    if (shares.length) {
      (departments.length ? departments : [...new Set(shares.map((line) => line.department))]).forEach((department) => {
        const assigned = shares.filter((line) => line.department === department).reduce((sum, line) => sum + (Number(line.pieces) || 0), 0);
        if (assigned < pieces) problems.push(`${label} (${departmentName(department)}): ${assigned} of ${pieces} pieces assigned`);
      });
      const waiting = [...new Set(shares.filter((line) => !item.departmentReady?.[line.department]).map((line) => line.tailor))]
        .filter((tailor) => !item.tailorReadyAt?.[tailor]);
      if (waiting.length) problems.push(`${label}: ${waiting.join(', ')} ${waiting.length === 1 ? 'has' : 'have'} not marked their work ready`);
      return;
    }
    const named = (item.tailors || []).length || (!hasItems && job?.tailor && job.tailor !== 'Unassigned');
    if (!named) { problems.push(`${label}: no tailor assigned`); return; }
    const waiting = departments.filter((department) => !item.departmentReady?.[department]);
    if (waiting.length) problems.push(`${label}: ${waiting.map(departmentName).join(', ')} not marked ready by the tailor`);
  });
  return problems.join('; ');
};

// "2 of 7 pieces assigned", for a garment made more than once.
// Held in several departments, a tailor's pieces can come to more than the garment's count.
export const pieceShareLabel = (mine, total) => {
  if (asPieces(total) <= 1) return '';
  return Number(mine) > asPieces(total) ? `${mine} pieces assigned (${asPieces(total)} in each department)` : `${mine} of ${asPieces(total)} pieces assigned`;
};

// A sheet Production was stopped on. Before it is resubmitted, and after, only
// its correctable details may be changed (the server holds the same rule).
export const wasStopped = (sheet) => sheet?.status === 'Stopped'
  || (sheet?.status === 'Order Sheet Confirmed' && (sheet.productionLog || []).some((entry) => entry.action === 'Resubmitted to Production'));

// When this tailor's own work on an order was marked ready — the latest of the
// departments they hold on it — or null while any of them is still outstanding.
// It is the tailor's finish time whatever the other departments, or the
// Production Manager, have yet to do, so each tailor's turnaround is their own.
export const tailorFinishedAt = (job, tailorName, tailorDepartments = []) => {
  if (!job || !tailorName) return null;
  const holders = Array.isArray(job.items) && job.items.length
    ? job.items.filter((item) => Array.isArray(item.tailors) && item.tailors.includes(tailorName))
    : [job];
  const times = [];
  for (const holder of holders) {
    const owned = (Array.isArray(holder.departments) ? holder.departments : []).filter((department) => tailorDepartments.includes(department));
    if (!owned.length) continue;
    // Where an item's pieces were shared among tailors, each one's own finish is
    // recorded, and that is the time that counts for them: another tailor
    // finishing earlier or later does not change it.
    const shares = Array.isArray(holder.tailorAssignments) ? holder.tailorAssignments.filter((line) => line.tailor === tailorName) : [];
    if (shares.length) {
      const sharedAt = new Date(holder.tailorReadyAt?.[tailorName] || '').getTime();
      if (!Number.isFinite(sharedAt)) return null;
      times.push(sharedAt);
      continue;
    }
    for (const department of owned) {
      if (!holder.departmentReady?.[department]) return null;
      const at = new Date(holder.departmentReadyAt?.[department] || '').getTime();
      if (Number.isFinite(at)) times.push(at);
    }
  }
  return times.length ? new Date(Math.max(...times)) : null;
};

// The date a tailor is expected to finish a garment's work. Production can give
// each department its own date (one tailor per department, each with a deadline
// of their own); a department without one works to the garment's date. With
// several departments named, the earliest applies. This is Production's date
// for the tailor, separate from the customer's delivery date.
export const tailorDueDateFor = (item, departments = [], tailorName = '') => {
  // The date given to this tailor in particular, where the item's pieces were
  // shared out; it is theirs alone and does not touch anyone else's.
  const shares = tailorName && Array.isArray(item?.tailorAssignments) ? item.tailorAssignments.filter((line) => line.tailor === tailorName) : [];
  const own = shares.map((line) => line.dueDate).filter(Boolean).sort()[0];
  if (own) return own;
  const perDepartment = item?.tailorDueDates && typeof item.tailorDueDates === 'object' ? item.tailorDueDates : {};
  const named = Array.isArray(departments) ? departments : [];
  const dates = named.length
    ? named.map((department) => perDepartment[department] || item?.tailorDueDate || '')
    : [item?.tailorDueDate || ''];
  return dates.filter(Boolean).sort()[0] || '';
};

// The date this tailor works to on a job: the earliest of the dates for the
// departments they are on, across the garments they are named on.
export const tailorDueDateOf = (job, tailorName, tailorDepartments = []) => {
  const items = Array.isArray(job?.items) && job.items.length ? job.items : [job || {}];
  const mine = items.filter((item) => !Array.isArray(item.tailors) || item.tailors.includes(tailorName));
  const dates = (mine.length ? mine : items).map((item) => {
    const departments = (Array.isArray(item.departments) ? item.departments : []).filter((department) => tailorDepartments.includes(department));
    return tailorDueDateFor(item, departments, tailorName);
  }).filter(Boolean);
  return dates.sort()[0] || job?.tailorDueDate || '';
};

// The record that an Owner or Admin sent an order to production without the
// payment the shop asks for: who, when, and what was missing. Null otherwise.
export const productionApprovalException = (orderSheet) => {
  const exception = orderSheet?.productionOverride;
  if (!exception) return null;
  return {
    by: exception.by || 'an Owner or Admin',
    at: exception.at || null,
    reason: exception.reason || '',
  };
};

// How a fabric line reads wherever fabric is listed. The customer's own fabric
// carries how much of it they brought, kept for the record; nothing is taken
// from stock for it.
export const fabricEntryLabel = (entry) => {
  if (!entry) return '';
  if (!entry.clientSupplied) return entry.name || '';
  if (entry.privateSupplied) return 'Private supplied';
  const amount = Number(entry.quantity);
  return amount > 0 ? `Client supplied (${amount} ${entry.unit || 'yards'})` : 'Client supplied';
};

// What the store wrote when it asked the Inventory Manager to provide the
// fabric for a garment, or an empty string.
export const fabricRequirementOf = (item) => String(item?.fabricRequirement?.details || '').trim();

// Every score this tailor was given on this order, out of ten.
// The departments a tailor holds one garment in: each allocation is scored on its own.
// An older garment that only names its tailor holds them in each of its departments
// that they work in, so those are scored apart too, where their departments are known.
export const scoreDepartmentsOf = (item, tailorName, tailorDepartments = []) => {
  const shares = Array.isArray(item?.tailorAssignments) ? item.tailorAssignments : [];
  const held = shares.length
    ? [...new Set(shares.filter((line) => line.tailor === tailorName).map((line) => line.department).filter(Boolean))]
    : (Array.isArray(item?.tailors) && item.tailors.includes(tailorName)
      ? (Array.isArray(item?.departments) ? item.departments : []).filter((department) => tailorDepartments.includes(department))
      : []);
  return held;
};

// The scores given to a tailor on one garment: one per department where they hold
// several, otherwise the garment's single score.
const scoresOnItem = (item, tailorName, tailorDepartments) => {
  const departments = scoreDepartmentsOf(item, tailorName, tailorDepartments);
  if (departments.length) {
    const given = departments.map((department) => item.departmentScores?.[department]?.[tailorName]?.score);
    if (given.some((score) => score !== undefined)) return given;
  }
  return [item.scores?.[tailorName]?.score];
};

// The score record beside one tailor's allocation in one department. A garment scored
// before departments were scored apart, with the tailor in just one, keeps that score.
export const departmentScoreOf = (item, tailorName, department, tailorDepartments = []) => (
  item?.departmentScores?.[department]?.[tailorName]
  || (scoreDepartmentsOf(item, tailorName, tailorDepartments).length <= 1 ? item?.scores?.[tailorName] : undefined)
);

export const scoresForTailor = (job, tailorName, tailorDepartments = []) => (job?.items || [])
  .flatMap((item) => scoresOnItem(item, tailorName, tailorDepartments))
  .filter((score) => score !== null && score !== undefined && score !== '' && Number.isFinite(Number(score)))
  .map(Number);

// A tailor's average across a set of jobs, or null when nothing has been
// scored — an unscored tailor is not a tailor who scored zero.
export const averageScore = (jobs, tailorName, tailorDepartments = []) => {
  const scores = jobs.flatMap((job) => scoresForTailor(job, tailorName, tailorDepartments));
  if (!scores.length) return null;
  return scores.reduce((sum, score) => sum + score, 0) / scores.length;
};

export const canShowJobInProduction = (job, invoices, releasePercent) => (
  productionBlockReason(job, invoices, releasePercent) === null
);

// The figures a customer's profile holds now, written the way the order sheet
// writes them.
const measurementsWrittenOut = (profile) => Object.entries(profile?.measurements || {})
  .filter(([key, value]) => !['profile', 'measuredAt', 'measuredBy'].includes(key) && String(value ?? '').trim())
  .map(([key, value]) => `${key.replace(/_/g, ' ')}: ${value}`)
  .join(', ');

// Before Fit Note had its own field, the generated customer-measurement
// summary could be saved back into `measurements` by Production. Those legacy
// values are identifiable by their measurement audit metadata and must not be
// presented as words entered by a store manager.
export const fitNoteFromOrderSheet = (sheet = {}) => {
  const candidate = typeof sheet.fitNote === 'string'
    ? sheet.fitNote.trim()
    : (typeof sheet.measurements === 'string' ? sheet.measurements.trim() : '');
  return /(?:^|[,\n]\s*)measured(?:At|By)\s*:/i.test(candidate) ? '' : candidate;
};

// Item design instructions and the order-level customer note are separate.
// Older saves copied the first item's design note into `note` (and sometimes
// saved the UI's "Customer Note:" prefix too), so suppress that generated
// duplicate while retaining genuine legacy order notes.
export const orderNoteFromOrderSheet = (sheet = {}) => {
  if (typeof sheet.orderNote === 'string') return sheet.orderNote.trim();
  const candidate = typeof sheet.note === 'string' ? sheet.note.trim() : '';
  if (!candidate || candidate === 'Order sheet released by Store Manager.') return '';
  const withoutLabel = candidate.replace(/^(?:Customer Note:\s*)+/i, '').trim();
  const designNotes = [
    sheet.designNotes,
    ...(Array.isArray(sheet.items) ? sheet.items.map((item) => item?.designNotes) : []),
  ].map((value) => String(value || '').trim()).filter(Boolean);
  return designNotes.includes(withoutLabel) ? '' : withoutLabel;
};

export const productionJobFromInvoice = (invoice, customers = []) => {
  if (!invoice?.orderSheet) return null;
  const sheet = invoice.orderSheet;
  const styleImages = Array.isArray(sheet.styleImages) ? sheet.styleImages : [];
  const fitNote = fitNoteFromOrderSheet(sheet);
  const orderNote = orderNoteFromOrderSheet(sheet);
  // Measurements are copied onto the order sheet at the moment it is raised.
  // A shop that raises the invoice first and measures the customer afterwards
  // — the ordinary way round — left the job held on "Measurements missing" for
  // good, because nothing ever looked at the profile again. If the sheet has
  // none, read what the customer has now.
  const measurements = fitNote || measurementsWrittenOut(
    customers.find((entry) => (
      (sheet.customerId && entry.id === sheet.customerId)
      || (sheet.customer && entry.fullName === sheet.customer)
    ))
  );
  return {
    id: sheet.id || `JOB-${invoice.invoiceNumber}`,
    invoiceNumber: invoice.invoiceNumber,
    trackingToken: sheet.trackingToken || invoice.trackingToken,
    trackingUrl: sheet.trackingUrl || invoice.trackingUrl,
    customer: sheet.customer || invoice.customer || '',
    phone: sheet.phone || '',
    store: sheet.store || invoice.store || '',
    item: sheet.item || invoice.item || '',
    // Every garment on the order. Older sheets only carried a single item, so
    // fall back to synthesising a one-entry list from the top-level fields.
    items: Array.isArray(sheet.items) && sheet.items.length ? sheet.items : [{
      item: sheet.item || invoice.item || '',
      pieces: toNumber(sheet.pieces || invoice.pieces) || 1,
      delivery: sheet.delivery || dateInputValue(invoice.deliveryDate),
      fabric: sheet.fabric || '',
      measurements,
      designNotes: sheet.designNotes || '',
      styleImages: Array.isArray(sheet.styleImages) ? sheet.styleImages : [],
      // Older/single-item order sheets keep departments and their fields at
      // the top level rather than per item — carried across here too, or
      // Production, the tailor and Owner/Admin all lost which department a
      // garment needed the moment it reached the job board.
      departments: Array.isArray(sheet.departments) ? sheet.departments : [],
      departmentFields: sheet.departmentFields && typeof sheet.departmentFields === 'object' ? sheet.departmentFields : {},
      // Per-department tailor instructions, same single-item fallback as above.
      departmentNotes: sheet.departmentNotes && typeof sheet.departmentNotes === 'object' ? sheet.departmentNotes : {},
    }],
    pieces: toNumber(sheet.pieces || invoice.pieces) || 1,
    delivery: sheet.delivery || dateInputValue(invoice.deliveryDate),
    amount: toNumber(sheet.amount),
    paid: toNumber(sheet.paid),
    status: sheet.status || 'Order Sheet Confirmed',
    requiresAccountApproval: true,
    payment: sheet.payment || invoice.paymentStatus || 'Fully Paid',
    fabric: sheet.fabric || '',
    fabricId: sheet.fabricId || '',
    tailor: sheet.tailor || 'Unassigned',
    images: toNumber(sheet.images) || styleImages.length,
    styleImages,
    measurements,
    // The structured, field-by-field figures taken on the order sheet — this
    // was never carried across from the order sheet to the job, so Production
    // and Tailor screens fell back to the free-text summary above even when
    // real per-field measurements existed.
    //
    // An order sheet raised before the customer was measured saves this as
    // `{}` — present, but empty. Left as `{}` here, it masked the free-text
    // fallback above (an empty object is still truthy) and Production saw a
    // blank measurements panel even once the shop measured the customer and
    // `measurements` had real figures in it. Only keep it when it actually
    // has something in it.
    measurementDetails: sheet.measurementDetails && typeof sheet.measurementDetails === 'object'
      && Object.keys(sheet.measurementDetails).length
      ? sheet.measurementDetails
      : null,
    // "Anything else the tailor should know about the fit" — a free-text note
    // distinct from the structured figures above. `measurements` above falls
    // back to a formatted copy of those same figures whenever this is empty,
    // which is right for the fallback but wrong for showing the note itself:
    // that fallback text isn't a note the store manager wrote, so it belongs
    // on its own field rather than being read off `measurements`.
    fitNote,
    designNotes: sheet.designNotes || '',
    note: orderNote,
    productionNote: sheet.productionNote || '',
    fabricConfirmed: Boolean(sheet.fabricConfirmed),
    fabricConfirmLog: Array.isArray(sheet.fabricConfirmLog) ? sheet.fabricConfirmLog : [],
    collectionNotifiedAt: sheet.collectionNotifiedAt || null,
    collectedAt: sheet.collectedAt || null,
    productionLog: Array.isArray(sheet.productionLog) ? sheet.productionLog : [],
    fabricAllocated: Boolean(sheet.fabricAllocated),
    // Set by the server while the fabric the order still needs is short in stock.
    fabricHold: sheet.fabricHold && sheet.fabricHold.reason ? sheet.fabricHold : null,
    fabricUsage: sheet.fabricUsage || '',
    fabricUnit: sheet.fabricUnit || '',
    // These are all set on the order sheet and were not carried across when the
    // job list was rebuilt from it, so each was lost on the next load: the date
    // Production gave the tailor (who then saw "ask your production manager"),
    // the fabrics an order needs, what has already been allocated, and an
    // Owner's decision to release a held order — which was silently re-held.
    tailorDueDate: sheet.tailorDueDate || '',
    // When Production marked it ready, so completed work can be counted in the
    // period it was finished rather than whenever it last changed.
    readyAt: sheet.readyAt || '',
    fabrics: Array.isArray(sheet.fabrics) ? sheet.fabrics : [],
    fabricAllocations: Array.isArray(sheet.fabricAllocations) ? sheet.fabricAllocations : [],
    tailors: Array.isArray(sheet.tailors) ? sheet.tailors : [],
    productionOverride: sheet.productionOverride || null,
    assignedAt: sheet.assignedAt || 'Pending assignment',
    updatedAt: sheet.updatedAt,
    departments: Array.isArray(sheet.departments) ? sheet.departments : [],
    departmentFields: sheet.departmentFields && typeof sheet.departmentFields === 'object' ? sheet.departmentFields : {},
    departmentNotes: sheet.departmentNotes && typeof sheet.departmentNotes === 'object' ? sheet.departmentNotes : {},
  };
};

export const mergeJobsByInvoice = (currentJobs, incomingJobs) => {
  const validIncoming = incomingJobs.filter(Boolean);
  if (!validIncoming.length) return currentJobs;
  const incomingInvoiceNumbers = new Set(validIncoming.map((job) => job.invoiceNumber));
  return [...validIncoming, ...currentJobs.filter((job) => !incomingInvoiceNumbers.has(job.invoiceNumber))];
};

export const classNames = (...items) => items.filter(Boolean).join(' ');

export const PERIOD_OPTIONS = [
  ['lastMonth', 'Last Month'],
  ['lastWeek', 'Last Week'],
  ['yesterday', 'Yesterday'],
  ['today', 'Today'],
  ['week', 'This Week'],
  ['month', 'This Month'],
  ['quarter', 'This Quarter'],
  ['year', 'This Year'],
  ['all', 'All Time'],
];

// The periods a tailor's log and the performance screens are read over.
export const LOG_PERIODS = [
  ['lastMonth', 'Last Month'],
  ['lastWeek', 'Last Week'],
  ['week', 'Week'],
  ['month', 'Month'],
  ['quarter', 'Quarter'],
  ['year', 'Year'],
  ['custom', 'Custom'],
];

// Shared by the dashboard's overall filter and by each panel's own selector.
// `getDate` pulls the date off a record, since invoices and production jobs
// carry theirs under different names.
// "This week" is the calendar week, Monday to Sunday — the same week the
// tailors' targets use — not the last seven days. It starts at midnight on the
// Monday just gone (today, when today is a Monday).
export const startOfWeek = (from = new Date()) => {
  const start = new Date(from);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
};

export const filterByPeriod = (records, getDate, period, customFrom, customTo) => {
  if (period === 'all') return records;

  const today = todayIso();
  const weekFrom = localIso(startOfWeek());
  // Sunday, the last day of the week — a date later than that is next week's.
  const weekTo = localIso(new Date(startOfWeek().getTime() + 6 * 86400000 + 12 * 3600000));
  const monthStart = `${today.slice(0, 7)}-01`;
  const yearStart = `${today.slice(0, 4)}-01-01`;

  // The record's own calendar date where the shop is, not in UTC. Slicing the
  // timestamp gives the UTC day, so an order taken after midnight in Lagos
  // counted as the day before.
  const on = (record) => {
    const value = getDate(record);
    if (!value) return '';
    const at = new Date(value);
    if (Number.isNaN(at.valueOf())) return String(value).slice(0, 10);
    return localIso(at);
  };

  if (period === 'today') return records.filter((record) => on(record) === today);
  if (period === 'yesterday') {
    const yesterday = addDaysIso(today, -1);
    return records.filter((record) => on(record) === yesterday);
  }
  if (period === 'week') return records.filter((record) => on(record) >= weekFrom && on(record) <= weekTo);
  if (period === 'lastWeek') {
    const from = addDaysIso(weekFrom, -7);
    const to = addDaysIso(weekFrom, -1);
    return records.filter((record) => on(record) >= from && on(record) <= to);
  }
  if (period === 'lastMonth') {
    const first = new Date(`${monthStart}T12:00:00`);
    first.setMonth(first.getMonth() - 1);
    const from = localIso(first);
    const to = addDaysIso(monthStart, -1);
    return records.filter((record) => on(record) >= from && on(record) <= to);
  }
  if (period === 'month') return records.filter((record) => on(record) >= monthStart);
  if (period === 'quarter') {
    const quarterStart = new Date();
    quarterStart.setMonth(Math.floor(quarterStart.getMonth() / 3) * 3, 1);
    const from = localIso(quarterStart);
    return records.filter((record) => on(record) >= from);
  }
  if (period === 'year') return records.filter((record) => on(record) >= yearStart);
  if (period === 'custom' && customFrom) {
    return records.filter((record) => {
      const date = on(record);
      return date >= customFrom && (!customTo || date <= customTo);
    });
  }
  return records;
};

// Every KPI on the owner's dashboard carried a change figure — "↑ 18.7% vs last
// 30 days" — that was written into the source and never moved. To compare a
// period against the one before it, both windows have to be known.
export const periodWindow = (period, customFrom, customTo) => {
  if (period === 'all') return null;
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  const start = new Date();
  start.setHours(0, 0, 0, 0);

  if (period === 'today') return { start, end };
  if (period === 'yesterday') {
    start.setDate(start.getDate() - 1);
    const yesterdayEnd = new Date(start);
    yesterdayEnd.setHours(23, 59, 59, 999);
    return { start, end: yesterdayEnd };
  }
  if (period === 'week') { return { start: startOfWeek(), end }; }
  if (period === 'lastWeek') {
    const thisMonday = startOfWeek();
    const lastMonday = new Date(thisMonday);
    lastMonday.setDate(lastMonday.getDate() - 7);
    return { start: lastMonday, end: new Date(thisMonday.getTime() - 1) };
  }
  if (period === 'lastMonth') {
    const first = new Date(start.getFullYear(), start.getMonth() - 1, 1);
    return { start: first, end: new Date(start.getFullYear(), start.getMonth(), 1, 0, 0, 0, -1) };
  }
  if (period === 'month') { start.setDate(1); return { start, end }; }
  if (period === 'quarter') { start.setMonth(Math.floor(start.getMonth() / 3) * 3, 1); return { start, end }; }
  if (period === 'year') { start.setMonth(0, 1); return { start, end }; }
  if (period === 'custom' && customFrom) {
    return {
      start: new Date(`${customFrom}T00:00:00`),
      end: new Date(`${customTo || todayIso()}T23:59:59`),
    };
  }
  return null;
};

// The window of the same length immediately before the one on screen.
export const previousWindow = (window) => {
  if (!window) return null;
  const span = window.end - window.start;
  const end = new Date(window.start.getTime() - 1);
  return { start: new Date(end.getTime() - span), end };
};

export const withinWindow = (records, getDate, window) => {
  if (!window) return [];
  return records.filter((record) => {
    const value = getDate(record);
    if (!value) return false;
    const at = new Date(value);
    return !Number.isNaN(at.valueOf()) && at >= window.start && at <= window.end;
  });
};

// "↑ 18.7%" against nothing at all is worse than saying there is nothing to
// compare with, so a period with no history returns null rather than a number.
export const changeAgainst = (now, before) => {
  if (before === 0) return now === 0 ? null : null;
  const percent = ((now - before) / Math.abs(before)) * 100;
  return { percent, up: percent >= 0 };
};

export const changeLabel = (change, unit = 'the period before') => {
  if (!change) return null;
  const arrow = change.up ? '↑' : '↓';
  return `${arrow} ${Math.abs(change.percent).toFixed(1)}% vs ${unit}`;
};

// Buckets a period's records into columns for the dashboard chart, so the bars
// move with the selected range instead of being a fixed decorative shape.
export const periodTrend = (records, period, buckets = 11) => {
  const now = new Date();
  const spanDays = period === 'today' || period === 'yesterday' ? 1 : period === 'week' ? 7 : period === 'year' ? 365 : 30;
  const totals = new Array(buckets).fill(0);

  records.forEach((record) => {
    const when = new Date(record.createdAt);
    if (Number.isNaN(when.getTime())) return;
    const daysAgo = (now - when) / 86400000;
    const index = buckets - 1 - Math.floor((daysAgo / spanDays) * buckets);
    if (index >= 0 && index < buckets) totals[index] += toNumber(record.total);
  });

  const peak = Math.max(...totals, 1);
  return totals.map((value) => ({ value, height: Math.max(4, Math.round((value / peak) * 100)) }));
};


// What has actually been paid in, as opposed to what has been invoiced: the
// payments Accounts have approved, counted on the day each was recorded. An
// unpaid balance is not revenue, and neither is a payment still waiting for
// review, flagged, or on an invoice that was rejected. A payment recorded after
// the invoice was raised carries its own review; the payment made when the
// invoice was raised is approved with the invoice. An invoice from before
// payments were itemised has only a running `paid` figure, counted on the day
// the invoice was raised once the invoice is approved.
export const paymentsRecordedIn = (invoices = [], window = null) => invoices.reduce((sum, invoice) => {
  const history = Array.isArray(invoice.paymentHistory) ? invoice.paymentHistory : [];
  const invoiceApproved = invoiceApprovalStatus(invoice) === 'Approved';
  const entries = history.length
    ? history
      .filter((entry) => (entry?.reviewStatus ? entry.reviewStatus === 'Approved' : invoiceApproved))
      .map((entry) => ({ amount: toNumber(entry.amount), at: entry.recordedAt, correction: Boolean(entry.correction) }))
    : (invoiceApproved ? [{ amount: toNumber(invoice.paid), at: invoice.createdAt }] : []);
  return sum + entries.reduce((inner, entry) => {
    // A correction may take money off, so it is counted whichever way it goes.
    if (!(entry.amount > 0) && !(entry.correction && entry.amount < 0)) return inner;
    if (!window) return inner + entry.amount;
    const at = new Date(entry.at);
    return !Number.isNaN(at.valueOf()) && at >= window.start && at <= window.end ? inner + entry.amount : inner;
  }, 0);
}, 0);

// The window `period` stands for, or null for All Time. A Custom range with no
// From date yet reads as All Time rather than throwing.
export const windowForPeriod = (period, customFrom, customTo) => periodWindow(period, customFrom, customTo);

// What one invoice line is discounted by, in naira. A line carries the mode it
// was entered in: a naira figure is taken exactly as typed, a percentage is
// worked out from the line's gross. Either way it can never exceed the gross.
export const lineDiscountAmount = (item = {}) => {
  const gross = toNumber(item.rate) * toNumber(item.quantity);
  if (item.discountMode === 'amount') return Math.min(Math.max(toNumber(item.discountAmount), 0), gross);
  return (gross * Math.min(Math.max(toNumber(item.discountPercent), 0), 100)) / 100;
};


// Payments recorded against an invoice are reviewed one by one. A payment with
// no review status was recorded before that existed (or is the one the invoice
// was raised with) and is covered by the invoice's own review.
// Most recently changed first: an invoice that just had a payment recorded or
// reviewed rises to the top, however long ago it was raised.
// Payment activity only: the order sheet and production touch the invoice too
// (a tailor assigned, Ready), and must not move it up Accounts' lists.
export const lastUpdatedAt = (invoice) => new Date(invoice?.paymentUpdatedAt || invoice?.createdAt || 0).getTime() || 0;
// Whether an approved invoice was approved in the current calendar month. An
// older invoice with no approval time is placed by the day it was raised.
export const approvedThisMonth = (invoice, now = new Date()) => {
  const at = new Date(invoice?.accountApprovedAt || invoice?.createdAt);
  return !Number.isNaN(at.valueOf()) && at.getFullYear() === now.getFullYear() && at.getMonth() === now.getMonth();
};

export const byRecentUpdate = (a, b) => lastUpdatedAt(b) - lastUpdatedAt(a);

export const paymentsAwaitingReview = (invoices = []) => invoices.flatMap((invoice) => {
  const history = Array.isArray(invoice.paymentHistory) ? invoice.paymentHistory : [];
  return history
    .filter((entry) => entry && entry.id && ['Pending Accounts', 'Flagged'].includes(entry.reviewStatus))
    .map((entry) => ({
      key: `${invoice.invoiceNumber}:${entry.id}`,
      invoice,
      payment: entry,
      // Which payment this is on the invoice, so "Payment 2" means the same thing everywhere.
      number: history.indexOf(entry) + 1,
    }));
}).sort((a, b) => new Date(b.payment.recordedAt || 0) - new Date(a.payment.recordedAt || 0));

// What one payment's review badge should say. "Awaiting Review" is for a
// payment nobody has looked at; one that was flagged and has since been
// answered by the Store Manager is waiting to be cleared.
export const paymentReviewLabel = (entry) => {
  if (entry?.reviewStatus === 'Flagged') return 'Payment Flagged';
  if (entry?.reviewStatus === 'Pending Accounts') return entry.clarifiedAt ? 'Pending Clearance' : 'Awaiting Review';
  return entry?.reviewStatus || '';
};

// Both return the invoice as the server now holds it, so the screen can swap it
// in rather than guess at the result.
export const reviewPayment = (invoiceNumber, paymentId, status, note = '') => api
  .patch(`/oms/invoices/${encodeURIComponent(invoiceNumber)}/payments/${encodeURIComponent(paymentId)}/review`, { status, note })
  .then((response) => response.data?.data?.invoice);

export const clarifyPayment = (invoiceNumber, paymentId, clarification, clarificationImages = []) => api
  .patch(`/oms/invoices/${encodeURIComponent(invoiceNumber)}/payments/${encodeURIComponent(paymentId)}/clarify`, { clarification, ...(clarificationImages.length ? { clarificationImages } : {}) })
  .then((response) => response.data?.data?.invoice);

// A payment Accounts have flagged is waiting for the Store Manager's answer.
export const hasFlaggedPayment = (invoice) => (Array.isArray(invoice?.paymentHistory) ? invoice.paymentHistory : [])
  .some((entry) => entry?.id && entry.reviewStatus === 'Flagged');

// What an invoice's Approval badge should say. The invoice's own review and each
// later payment's review are separate, so an approved invoice used to keep
// reading "Approved" after Accounts flagged a payment on it. The word follows
// the clarification workflow, for the first payment and later ones alike:
//   Awaiting Review -> Payment Flagged -> Pending Clearance -> Approved
// A refused invoice keeps its own word.
export const invoiceDisplayApproval = (invoice) => {
  const base = invoiceApprovalStatus(invoice);
  if (base === 'Rejected') return base;
  const history = Array.isArray(invoice?.paymentHistory) ? invoice.paymentHistory : [];
  // Flagging the invoice's own payment flags the invoice; a later payment is
  // flagged on its own entry. Either way it waits on the Store Manager.
  if (base === 'Flagged' || hasFlaggedPayment(invoice)) return 'Payment Flagged';
  // The Store Manager has answered and it is back with Accounts to clear.
  const invoiceAnswered = base === 'Pending Accounts' && invoice?.storeManagerClarification && invoice?.clarifiedAt;
  const paymentAnswered = history.some((entry) => entry?.id && entry.reviewStatus === 'Pending Accounts' && entry.clarifiedAt);
  if (invoiceAnswered || paymentAnswered) return 'Pending Clearance';
  // Approval follows the latest payment, not only the first: while a later payment
  // is waiting for Accounts the invoice is waiting too, and returns to Approved
  // once that payment is approved. (What Production may release is still decided
  // by the invoice's own approval, which this does not touch.)
  if (base === 'Approved' && history.some((entry) => entry?.id && entry.reviewStatus === 'Pending Accounts')) return 'Pending Accounts';
  return base;
};

// The same, as Accounts word it: an invoice nobody has reviewed yet is
// "Awaiting Review".
export const invoiceReviewLabel = (invoice) => {
  const shown = invoiceDisplayApproval(invoice);
  return shown === 'Pending Accounts' ? 'Awaiting Review' : shown;
};

// The name of a staff role as people say it, for showing who did something. Unknown or
// missing falls back to the word given, so nothing is invented.
const ROLE_NAMES = { owner: 'Owner', admin: 'Admin', store_manager: 'Store Manager', accounts: 'Accountant', production_manager: 'Production Manager', inventory_manager: 'Inventory Manager', tailor: 'Tailor' };
export const roleName = (role, fallback = '') => ROLE_NAMES[role] || fallback;
