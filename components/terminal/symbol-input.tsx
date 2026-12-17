"use client";

import { useRef, useState, type FormEvent } from "react";
import { fetchTickSize } from "@/lib/chart/api-client";

export interface SymbolInputProps {
  /** Called with a symbol that exists in the universe. */
  onSelect: (symbol: string) => void;
}

// Stopgap until the asset list (ticket 07) lets the trader pick a symbol: type it, Enter.
// A symbol is accepted only when `/api/symbols` knows it, so the saved last symbol is always a real one.
export function SymbolInput({ onSelect }: SymbolInputProps) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0); // only the newest submit may select: a slow earlier check must not win

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const symbol = text.trim().toUpperCase();
    if (!symbol) return;
    const mine = ++latest.current;
    try {
      const known = (await fetchTickSize(symbol)) !== null;
      if (mine !== latest.current) return;
      if (!known) {
        setError("нет такого символа");
        return;
      }
    } catch {
      if (mine === latest.current) setError("не удалось проверить символ");
      return;
    }
    setError(null);
    setText("");
    onSelect(symbol);
  };

  return (
    <form onSubmit={submit} className="flex items-center gap-2">
      <input
        value={text}
        onChange={(e) => { setText(e.target.value); setError(null); }}
        placeholder="Символ"
        aria-label="Символ"
        className="h-7 w-24 rounded-md border border-input bg-transparent px-2 text-xs uppercase"
        data-testid="symbol-input"
      />
      {error && <span className="text-xs text-red-500" data-testid="symbol-error">{error}</span>}
    </form>
  );
}
