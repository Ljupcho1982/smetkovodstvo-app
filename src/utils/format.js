export function formatMoney(amount, currency = 'MKD') {
  if (amount === null || amount === undefined || amount === '') return '—';
  const n = Number(amount);
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat('mk-MK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n) + ' ' + (currency || 'MKD');
}

export function formatDate(d) {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('mk-MK');
  } catch {
    return d;
  }
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}
