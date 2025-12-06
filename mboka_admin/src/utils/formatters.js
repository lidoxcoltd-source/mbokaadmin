// Utility helpers for formatting numbers and currencies across the app
export function formatNumber(value, options = {}) {
  if (value === null || value === undefined || value === '') return '';
  const cleaned = String(value).replace(/[^0-9.-]+/g, '');
  const num = Number(cleaned);
  if (isNaN(num)) return String(value);

  const { minimumFractionDigits, maximumFractionDigits, locale } = options;
  const isInt = Math.floor(num) === num;
  const minFrac = typeof minimumFractionDigits === 'number' ? minimumFractionDigits : (isInt ? 0 : 2);
  const maxFrac = typeof maximumFractionDigits === 'number' ? maximumFractionDigits : 2;

  return num.toLocaleString(locale, { minimumFractionDigits: minFrac, maximumFractionDigits: maxFrac });
}

export function formatCurrency(value, currency = 'USD', options = {}) {
  if (value === null || value === undefined || value === '') return '';
  const num = Number(String(value).replace(/[^0-9.-]+/g, ''));
  if (isNaN(num)) return String(value);
  const { locale, maximumFractionDigits = 2 } = options;
  return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits }).format(num);
}

export default { formatNumber, formatCurrency };
