// Base URLs from env (PRD App. C), with the public Binance USDⓈ-M defaults
export const BINANCE_REST = process.env.BINANCE_REST ?? "https://fapi.binance.com";
export const BINANCE_WS = process.env.NEXT_PUBLIC_BINANCE_WS ?? "wss://fstream.binance.com";
