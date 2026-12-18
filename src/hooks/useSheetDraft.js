import { useCallback, useEffect, useRef, useState } from 'react';
import { deleteDraft, listDrafts, readDraft, saveDraft } from '../utils/sheetDrafts';

// Keeps the order sheet being raised as a draft. `enabled` is false while an
// existing sheet is being corrected: that one is already on the server.
export default function useSheetDraft({ owner, form, setForm, enabled }) {
  const invoiceNumber = enabled ? form.invoiceNumber : '';
  const [drafts, setDrafts] = useState([]);
  // The invoice whose draft has been looked for. Nothing is written before that,
  // or the freshly filled-in form would overwrite the draft it should restore.
  const [checked, setChecked] = useState('');
  const [restored, setRestored] = useState(false);
  // The form as first shown: only a change to it is worth keeping.
  const untouched = useRef(null);
  const latest = useRef(form);
  latest.current = form;
  const pending = useRef(null);
  const cancelPending = useCallback(() => { window.clearTimeout(pending.current); pending.current = null; }, []);

  const refresh = useCallback(() => { listDrafts(owner).then(setDrafts); }, [owner]);
  useEffect(refresh, [refresh, invoiceNumber]);

  useEffect(() => {
    let cancelled = false;
    setChecked('');
    setRestored(false);
    untouched.current = null;
    cancelPending();
    if (!invoiceNumber) return undefined;
    readDraft(owner, invoiceNumber).then((draft) => {
      if (cancelled) return;
      if (draft) {
        setForm(draft.form);
        setRestored(true);
      }
      setChecked(invoiceNumber);
    });
    return () => { cancelled = true; };
  }, [owner, invoiceNumber, setForm, cancelPending]);

  const serialised = JSON.stringify(form);
  useEffect(() => {
    if (!invoiceNumber || checked !== invoiceNumber) return undefined;
    if (untouched.current === null) {
      untouched.current = serialised;
      return undefined;
    }
    // Written half a second after a change, and not put off by the next one:
    // waiting for a pause would save nothing while someone types without one.
    if (serialised === untouched.current || pending.current) return undefined;
    pending.current = window.setTimeout(() => { pending.current = null; saveDraft(owner, latest.current); }, 500);
    return undefined;
  }, [owner, invoiceNumber, checked, serialised]);

  // Closing or reloading the page inside that half second still keeps the change.
  useEffect(() => {
    if (!invoiceNumber || checked !== invoiceNumber) return undefined;
    const flush = () => {
      if (untouched.current !== null && JSON.stringify(latest.current) !== untouched.current) saveDraft(owner, latest.current);
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flush);
    };
  }, [owner, invoiceNumber, checked]);

  // Once the sheet is saved, or the draft thrown away, it is not written again.
  const clear = useCallback(async (number) => {
    if (number === latest.current.invoiceNumber) { cancelPending(); setChecked(''); }
    setRestored(false);
    await deleteDraft(owner, number);
    refresh();
  }, [owner, refresh, cancelPending]);

  const keepNow = useCallback(() => (enabled && latest.current.invoiceNumber ? saveDraft(owner, latest.current) : Promise.resolve()), [owner, enabled]);

  return { drafts, restored, clear, keepNow };
}
