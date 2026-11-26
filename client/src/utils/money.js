// Change this (or set VITE_CURRENCY in client/.env) to match the server's CURRENCY setting
export const CURRENCY = import.meta.env.VITE_CURRENCY || 'USD';
export const money = (n) => Number(n).toFixed(2);
