// Unsaved order sheets, kept on this device so a reload, a crash or an ended
// session does not lose them. IndexedDB rather than localStorage: a sheet with
// style pictures is far larger than localStorage allows. Each member of staff
// sees only their own, and a draft is dropped after seven days.
const DB_NAME = 'twif-drafts';
const STORE = 'order-sheets';
const KEEP_MS = 7 * 24 * 60 * 60 * 1000;

const open = () => new Promise((resolve, reject) => {
  const request = window.indexedDB.open(DB_NAME, 1);
  request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'key' });
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

// Storage can be refused (private browsing, a full disk). The form must carry on
// without a draft rather than fail, so every call resolves.
const run = async (mode, work, fallback) => {
  try {
    const db = await open();
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => { db.close(); resolve(request?.result ?? fallback); };
      transaction.onerror = () => { db.close(); reject(transaction.error); };
      transaction.onabort = () => { db.close(); reject(transaction.error); };
    });
  } catch (error) {
    console.warn('Order sheet draft not available:', error?.message);
    return fallback;
  }
};

const keyOf = (owner, invoiceNumber) => `${owner}:${invoiceNumber}`;

export const saveDraft = (owner, form) => run('readwrite', (store) => store.put({
  key: keyOf(owner, form.invoiceNumber), owner, invoiceNumber: form.invoiceNumber, customer: form.customer, savedAt: Date.now(), form,
}));

export const deleteDraft = (owner, invoiceNumber) => run('readwrite', (store) => store.delete(keyOf(owner, invoiceNumber)));

export const listDrafts = async (owner) => {
  const all = await run('readonly', (store) => store.getAll(), []);
  const stale = all.filter((draft) => Date.now() - draft.savedAt > KEEP_MS);
  await Promise.all(stale.map((draft) => deleteDraft(draft.owner, draft.invoiceNumber)));
  return all.filter((draft) => draft.owner === owner && !stale.includes(draft)).sort((a, b) => b.savedAt - a.savedAt);
};

// Signing out on purpose takes this person's drafts off the device; a timeout or
// an ended session keeps them, which is what they are for.
export const deleteDraftsOf = async (owner) => {
  const mine = await listDrafts(owner);
  await Promise.all(mine.map((draft) => deleteDraft(owner, draft.invoiceNumber)));
};

// Run when the app starts, so old drafts go even if nobody opens the form again.
export const purgeStaleDrafts = () => listDrafts(null);

export const readDraft = async (owner, invoiceNumber) => (await listDrafts(owner)).find((draft) => draft.invoiceNumber === invoiceNumber) || null;
