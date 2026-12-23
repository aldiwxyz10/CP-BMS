import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { X, CheckCircle2, AlertCircle, Loader2, Inbox } from 'lucide-react';

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [t, setT] = useState(null);
  const push = useCallback((message, type = 'ok') => { setT({ message, type, k: Date.now() }); }, []);
  useEffect(() => { if (!t) return; const id = setTimeout(() => setT(null), 3200); return () => clearTimeout(id); }, [t]);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      {t && <div className={`toast ${t.type}`} role="status">{t.type === 'ok' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}{t.message}</div>}
    </ToastCtx.Provider>
  );
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => { const h = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={wide ? { width: 'min(720px,100%)' } : null} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-h"><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Tutup"><X size={18} /></button></div>
        {children}
      </div>
    </div>
  );
}

export function Confirm({ title = 'Konfirmasi', message, confirmText = 'Ya, lanjutkan', danger, onConfirm, onClose, busy }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="muted">{message}</p>
      <div className="row end"><button className="btn ghost" onClick={onClose}>Batal</button>
        <button className={`btn ${danger ? 'danger' : ''}`} onClick={onConfirm} disabled={busy}>{confirmText}</button></div>
    </Modal>
  );
}

export const Spinner = ({ label = 'Memuat data...' }) => <div className="state"><Loader2 className="spin" size={22} /><span>{label}</span></div>;
export const Empty = ({ title, hint }) => <div className="state"><Inbox size={26} /><b>{title}</b>{hint && <span>{hint}</span>}</div>;
export const ErrorBox = ({ message, onRetry }) => <div className="state err"><AlertCircle size={24} /><b>{message}</b>{onRetry && <button className="btn ghost sm" onClick={onRetry}>Coba lagi</button>}</div>;
export const Badge = ({ tone = 'neutral', children }) => <span className={`badge ${tone}`}>{children}</span>;
export const Field = ({ label, error, children }) => <label className="field"><span>{label}</span>{children}{error && <em>{error}</em>}</label>;

export function Pager({ page, pages, onChange }) {
  if (pages <= 1) return null;
  return <div className="row center"><button className="btn ghost sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>Sebelumnya</button>
    <span className="muted">Halaman {page} dari {pages}</span><button className="btn ghost sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>Berikutnya</button></div>;
}
