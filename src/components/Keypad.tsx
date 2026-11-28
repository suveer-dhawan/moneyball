"use client";

import { useState } from "react";
import { Delete } from "lucide-react";

/** Amount typed on the keypad as a string, e.g. "12.5". Two decimal places max. */
export function useAmountEntry(initial = "0") {
  const [amount, setAmount] = useState(initial);

  const press = (key: string) => {
    if (amount === "0" && key !== ".") setAmount(key);
    else if (key === "." && amount.includes(".")) return;
    else {
      const parts = amount.split(".");
      if (parts.length === 2 && parts[1].length >= 2) return;
      setAmount((prev) => prev + key);
    }
  };
  const backspace = () => setAmount((prev) => (prev.length === 1 ? "0" : prev.slice(0, -1)));
  const reset = () => setAmount("0");

  return { amount, setAmount, press, backspace, reset, value: parseFloat(amount) || 0 };
}

const KEY = "flex h-14 items-center justify-center rounded-xl bg-surface-card text-[28px] font-normal text-fg-base transition-colors active:bg-pressed";

/** Phone-style number pad. */
export default function Keypad({ onKey, onBackspace }: { onKey: (key: string) => void; onBackspace: () => void }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((n) => (
        <button key={n} type="button" onClick={() => onKey(n)} className={KEY}>{n}</button>
      ))}
      <button type="button" aria-label="Decimal point" onClick={() => onKey(".")} className={KEY}>.</button>
      <button type="button" onClick={() => onKey("0")} className={KEY}>0</button>
      <button type="button" aria-label="Backspace" onClick={onBackspace} className={`${KEY} bg-transparent text-fg-secondary`}>
        <Delete size={24} />
      </button>
    </div>
  );
}

/** Big amount readout above the keypad. */
export function AmountDisplay({ amount, tone = "default" }: { amount: string; tone?: "default" | "positive" }) {
  return (
    <p
      aria-live="polite"
      className={`text-center text-[56px] font-light leading-none tracking-tight tabular-nums ${amount === "0" ? "text-fg-muted" : tone === "positive" ? "text-positive-fg" : "text-fg-base"}`}
    >
      ${amount}
    </p>
  );
}
