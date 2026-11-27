import type { PaymentMethod, Sale } from './types';

// Séparateur de milliers fait main : Intl n'est pas toujours complet sur Android (Hermes).
export function money(value: number | string | null | undefined): string {
  const n = Math.round(Number(value ?? 0));
  const sign = n < 0 ? '-' : '';
  const digits = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${sign}${digits} FCFA`;
}

export function compactMoney(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace('.', ',')} M`;
  if (Math.abs(value) >= 10_000) return `${Math.round(value / 1000)} k`;
  return money(value).replace(' FCFA', '');
}

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

function parse(value: string): Date {
  // Laravel renvoie « 2026-11-27T10:05:00.000000Z » ou « 2026-11-27 10:05:00 »
  return new Date(value.includes('T') ? value : value.replace(' ', 'T'));
}

export function dateTime(value: string): string {
  const d = parse(value);
  const today = new Date();
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (d.toDateString() === today.toDateString()) return `Aujourd'hui, ${hm}`;
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return `Hier, ${hm}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${hm}`;
}

export function shortDay(value: string): string {
  const d = parse(value);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  cash: 'Espèces',
  wave: 'Wave',
  orange_money: 'Orange Money',
  free_money: 'Free Money',
  card: 'Carte',
  transfer: 'Virement',
  other: 'Autre',
};

export const SALE_STATUS_LABEL: Record<Sale['status'], string> = {
  completed: 'Payée',
  cancelled: 'Annulée',
  returned: 'Retournée',
  partially_returned: 'Retour partiel',
};
