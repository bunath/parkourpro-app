// Primitifs d'interface partages : boutons, cartes, champs, modale, bandeau
// d'erreur et de confirmation.

import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from "react";
import { X } from "lucide-react";

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

const buttonStyles: Record<ButtonVariant, string> = {
  primary: "bg-amber-400 text-zinc-950 shadow-sm shadow-amber-400/20 hover:bg-amber-300",
  secondary: "bg-zinc-800 text-zinc-100 hover:bg-zinc-700",
  danger: "bg-red-600 text-white shadow-sm shadow-red-600/20 hover:bg-red-500",
  ghost: "bg-transparent text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100",
};

export function Button({ variant = "primary", className = "", ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${buttonStyles[variant]} ${className}`}
      {...props}
    />
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-2xl border border-zinc-800/80 bg-zinc-900 p-5 shadow-lg shadow-black/20 ${className}`}
    >
      {children}
    </div>
  );
}

export function PageTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="mb-6">
      <h1 className="text-3xl font-extrabold tracking-tight text-zinc-100">{title}</h1>
      {subtitle !== undefined && <p className="mt-1.5 text-sm text-zinc-400">{subtitle}</p>}
    </header>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-zinc-300">{label}</span>
      {children}
    </label>
  );
}

const inputStyle =
  "w-full rounded-xl border border-zinc-700 bg-zinc-800 px-3.5 py-2.5 text-sm text-zinc-100 shadow-sm placeholder:text-zinc-500 transition-shadow focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/30";

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={inputStyle} {...props} />;
}

export function SelectInput(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={inputStyle} {...props} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} className={inputStyle} {...props} />;
}

export function ErrorBanner({ message }: { message: string | null }) {
  if (message === null) {
    return null;
  }
  return (
    <p
      role="alert"
      className="mb-4 rounded-xl border border-red-800 bg-red-950 px-4 py-2.5 text-sm text-red-200 shadow-sm"
    >
      {message}
    </p>
  );
}

export function NoticeBanner({
  message,
  onClose,
}: {
  message: string | null;
  onClose: () => void;
}) {
  if (message === null) {
    return null;
  }
  return (
    <p className="mb-4 flex items-center justify-between gap-4 rounded-xl border border-emerald-800 bg-emerald-950 px-4 py-2.5 text-sm text-emerald-200 shadow-sm">
      <span>{message}</span>
      <button type="button" onClick={onClose} aria-label="Fermer" className="shrink-0">
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </p>
  );
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-tight text-zinc-100">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-xl p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// Etapes d'un assistant : pastilles numerotees, etape courante en surbrillance.
export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="mb-6 flex flex-wrap items-center gap-2">
      {steps.map((step, index) => (
        <li key={step} className="flex items-center gap-2">
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
              index === current
                ? "bg-amber-400 text-zinc-950 ring-2 ring-amber-400/40"
                : index < current
                  ? "bg-emerald-600 text-white"
                  : "bg-zinc-800 text-zinc-400"
            }`}
          >
            {index + 1}
          </span>
          <span
            className={`text-sm ${index === current ? "font-semibold text-zinc-100" : "text-zinc-400"}`}
          >
            {step}
          </span>
          {index < steps.length - 1 && (
            <span className="mx-1 h-px w-6 bg-zinc-700" aria-hidden="true" />
          )}
        </li>
      ))}
    </ol>
  );
}
