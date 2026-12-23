import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { BODY, BORDER, CARD_SHADOW, EASE_OUT, INK, PRIMARY_CLASS, STEP_HEADING_ID, VIOLET } from "./theme";

interface StepShellProps {
  readonly kicker: string;
  readonly title: string;
  readonly children: ReactNode;
}

/** The white card each decision sits in, with the date as its kicker. */
export function StepShell({ kicker, title, children }: StepShellProps) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      aria-labelledby={STEP_HEADING_ID}
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE_OUT }}
      className="rounded-3xl border bg-white p-5 sm:p-7"
      style={{ borderColor: BORDER, boxShadow: CARD_SHADOW }}
    >
      <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: VIOLET }}>
        {kicker}
      </p>
      <h2
        id={STEP_HEADING_ID}
        tabIndex={-1}
        className="mt-1.5 font-display text-2xl font-bold leading-tight tracking-tight outline-none sm:text-[1.75rem]"
        style={{ color: INK }}
      >
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </motion.section>
  );
}

interface PrimaryButtonProps {
  readonly children: ReactNode;
  readonly onClick: () => void;
  readonly disabled?: boolean;
}

export function PrimaryButton({ children, onClick, disabled = false }: PrimaryButtonProps) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={PRIMARY_CLASS}>
      {children}
      <ArrowRight size={18} aria-hidden className="transition-transform group-hover:translate-x-1" />
    </button>
  );
}

interface ChoiceProps {
  readonly type: "radio" | "checkbox";
  readonly name: string;
  readonly value: string;
  readonly checked: boolean;
  readonly title: string;
  readonly detail: string;
  readonly disabled?: boolean;
  readonly onChange: (checked: boolean) => void;
}

/** A native radio or checkbox laid out as a card, so keyboards and screen readers work as usual. */
export function Choice({ type, name, value, checked, title, detail, disabled = false, onChange }: ChoiceProps) {
  return (
    <label
      className={cn(
        "flex items-start gap-3 rounded-2xl border p-4 transition-all duration-200 focus-within:ring-2 focus-within:ring-[hsl(270_60%_50%/0.35)]",
        disabled && "cursor-not-allowed border-[hsl(240_20%_92%)] bg-[hsl(240_20%_98%)] opacity-60",
        !disabled && checked &&
          "cursor-pointer border-[hsl(270_60%_50%)] bg-[hsl(270_70%_98%)] shadow-[0_14px_34px_-18px_hsla(270,60%,45%,0.5)]",
        !disabled && !checked &&
          "cursor-pointer border-[hsl(240_20%_90%)] bg-white hover:-translate-y-px hover:border-[hsl(270_60%_50%/0.45)]",
      )}
    >
      <input
        type={type}
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 h-4 w-4 shrink-0 cursor-[inherit] accent-[hsl(270_60%_50%)] focus:outline-none"
      />
      <span className="min-w-0">
        <span className="block font-display text-[15px] font-semibold leading-snug" style={{ color: INK }}>
          {title}
        </span>
        <span className="mt-0.5 block text-sm leading-relaxed" style={{ color: BODY }}>
          {detail}
        </span>
      </span>
    </label>
  );
}
