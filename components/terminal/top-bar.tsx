import type { FeedStatus } from "@/lib/chart/candle-feed";
import type { TF } from "@/lib/types";

const STATUS: Record<FeedStatus, { label: string; dot: string }> = {
  connecting: { label: "Подключение", dot: "bg-yellow-500" },
  live: { label: "Связь есть", dot: "bg-emerald-500" },
  disconnected: { label: "Нет связи", dot: "bg-red-500" },
  error: { label: "Ошибка данных", dot: "bg-red-500" },
};

export interface TopBarProps {
  symbol: string;
  tf: TF;
  lastPrice: number | null;
  status: FeedStatus;
}

export function TopBar({ symbol, tf, lastPrice, status }: TopBarProps) {
  const { label, dot } = STATUS[status];
  return (
    <header
      className="flex h-12 shrink-0 items-center gap-4 border-b border-border px-4"
      data-testid="top-bar"
    >
      <h1 className="text-sm font-semibold tracking-tight">Scalp Terminal</h1>
      <span className="text-sm font-medium" data-testid="symbol">{symbol}</span>
      <span className="text-sm text-muted-foreground">{tf}</span>
      <span className="font-mono text-sm tabular-nums" data-testid="last-price">
        {lastPrice === null ? "—" : lastPrice}
      </span>
      <span className="ml-auto flex items-center gap-2 text-xs text-muted-foreground" data-testid="connection">
        <span className={`size-2 rounded-full ${dot}`} aria-hidden />
        {label}
      </span>
    </header>
  );
}
