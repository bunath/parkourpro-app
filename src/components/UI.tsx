import { useEffect, useRef, type ReactNode } from "react";
import { X, Inbox } from "lucide-react";

export function Modal({ title, children, onClose, wide = false }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  return <dialog ref={ref} className={"modal" + (wide ? " modal-wide" : "")}
    onCancel={e => { e.preventDefault(); onClose(); }}
    onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="modal-inner">
      <div className="modal-head"><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Fermer"><X size={19}/></button></div>
      {children}
    </div>
  </dialog>;
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><span className="empty-icon"><Inbox size={24}/></span><strong>{title}</strong>{children && <div>{children}</div>}</div>;
}
export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: string; actions?: ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{actions && <div className="heading-actions">{actions}</div>}</div>;
}
export function Confirm({ title, message, onCancel, onAccept }: { title: string; message: string; onCancel: () => void; onAccept: () => void }) {
  return <Modal title={title} onClose={onCancel}><p className="muted">{message}</p><div className="modal-actions"><button className="btn secondary" onClick={onCancel}>Annuler</button><button className="btn danger" onClick={onAccept}>Confirmer</button></div></Modal>;
}
export function Avatar({ name, photo, size = "normal" }: { name: string; photo?: string | null; size?: "normal" | "large" }) {
  return <span className={"avatar " + size}>{photo ? <img src={photo} alt=""/> : name.trim().slice(0, 2).toUpperCase() || "?"}</span>;
}

