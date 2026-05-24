// Локален екстрактор за податоци од македонски фактури.
// Користи regex шаблони — без надворешен API.

function extractInvoiceData(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    return emptyResult();
  }

  const text = normalize(rawText);
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);

  return {
    invoice_number: findInvoiceNumber(text, lines),
    supplier_name: findSupplierName(text, lines),
    supplier_tax_number: findTaxNumber(text),
    issue_date: findIssueDate(text),
    due_date: findDueDate(text),
    subtotal: findSubtotal(text),
    vat_amount: findVatAmount(text),
    vat_rate: findVatRate(text),
    total_amount: findTotal(text),
    currency: findCurrency(text),
    items: [],
  };
}

function emptyResult() {
  return {
    invoice_number: null, supplier_name: null, supplier_tax_number: null,
    issue_date: null, due_date: null,
    subtotal: null, vat_amount: null, vat_rate: null, total_amount: null,
    currency: 'MKD', items: [],
  };
}

function normalize(t) {
  return t.replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ');
}

// --- Број на фактура ---
function findInvoiceNumber(text) {
  const patterns = [
    /(?:фактура|faktura)\s*(?:бр\.?|broj|number|no\.?|#)\s*[:\-]?\s*([A-Za-zА-Шш0-9\-\/]+)/i,
    /(?:invoice|inv)\s*(?:no\.?|number|#)\s*[:\-]?\s*([A-Za-z0-9\-\/]+)/i,
    /бр\.?\s*на\s*фактура\s*[:\-]?\s*([A-Za-zА-Шш0-9\-\/]+)/i,
    /(?:^|\n)\s*(?:бр\.|broj|no\.)\s*[:\-]?\s*([A-Za-z0-9\-\/]{3,})/im,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1] && m[1].length <= 30) return m[1].trim();
  }
  return null;
}

// --- Добавувач (име) ---
function findSupplierName(text, lines) {
  // Heuristic: take a near-top line that looks like a company name and is followed (within 5 lines)
  // by an ЕДБ marker. Otherwise return the first non-trivial line that mentions ДОО/ДООЕЛ/АД/LLC.
  const taxIdx = lines.findIndex((l) => /\bЕДБ\b|MK\d{13}/i.test(l));
  if (taxIdx > 0) {
    for (let i = Math.max(0, taxIdx - 6); i < taxIdx; i++) {
      const l = lines[i];
      if (looksLikeCompany(l)) return cleanCompany(l);
    }
  }
  for (const l of lines.slice(0, 20)) {
    if (looksLikeCompany(l)) return cleanCompany(l);
  }
  return null;
}

function looksLikeCompany(line) {
  if (!line || line.length < 3 || line.length > 120) return false;
  if (/\b(ДОО|ДООЕЛ|АД|ДОЕЛ|LLC|LTD|GMBH|D\.?O\.?O\.?|A\.?D\.?)\b/i.test(line)) return true;
  // Two or more words, starts with uppercase, no digits-only
  return /^[A-ZА-Ш][\wА-ШшЀ-ӿ]+\s+[\wА-ШшЀ-ӿ]/.test(line) && !/^\d+$/.test(line);
}

function cleanCompany(line) {
  return line.replace(/[,;].*$/, '').trim().slice(0, 120);
}

// --- ЕДБ (13 цифри, опционално со MK префикс) ---
function findTaxNumber(text) {
  const m = text.match(/(?:ЕДБ|EDB|VAT|MK)\s*[:#\-]?\s*((?:MK)?\d{13})/i);
  if (m) return m[1].replace(/^MK/i, '');
  const m2 = text.match(/\b(\d{13})\b/);
  return m2 ? m2[1] : null;
}

// --- Датум на издавање ---
function findIssueDate(text) {
  const patterns = [
    /(?:датум\s*(?:на)?\s*издавањ?е?|датум\s*на\s*фактура|date\s*of\s*issue|invoice\s*date)\s*[:\-]?\s*(\d{1,2}[./\-]\d{1,2}[./\-]\d{2,4}|\d{4}-\d{2}-\d{2})/i,
    /(?:^|\n)\s*датум\s*[:\-]?\s*(\d{1,2}[./\-]\d{1,2}[./\-]\d{2,4}|\d{4}-\d{2}-\d{2})/im,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) return toIso(m[1]);
  }
  // fallback — first date in text
  const any = text.match(/\b(\d{1,2}[./\-]\d{1,2}[./\-]\d{2,4})\b/);
  return any ? toIso(any[1]) : null;
}

// --- Датум на доспевање ---
function findDueDate(text) {
  const patterns = [
    /(?:датум\s*(?:на)?\s*доспе(?:вањ?е?|ва)|рок\s*(?:на|за)?\s*плаќањ?е?|due\s*date|payment\s*due|pay\s*by)\s*[:\-]?\s*(\d{1,2}[./\-]\d{1,2}[./\-]\d{2,4}|\d{4}-\d{2}-\d{2})/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) return toIso(m[1]);
  }
  return null;
}

// --- Износи ---
function findSubtotal(text) {
  return findAmount(text, [
    /основа(?:\s*за\s*ДДВ)?\s*[:\-]?\s*([\d.,\s]+)/i,
    /данoчна\s*основа\s*[:\-]?\s*([\d.,\s]+)/i,
    /(?:net\s*amount|subtotal|меѓузбир)\s*[:\-]?\s*([\d.,\s]+)/i,
    /износ\s*без\s*ДДВ\s*[:\-]?\s*([\d.,\s]+)/i,
  ]);
}

function findVatAmount(text) {
  return findAmount(text, [
    /ДДВ\s*(?:18%|5%|10%)?\s*[:\-]?\s*([\d.,\s]+)\s*(?:ден|MKD|EUR)?/i,
    /износ\s*на\s*ДДВ\s*[:\-]?\s*([\d.,\s]+)/i,
    /VAT\s*(?:amount)?\s*[:\-]?\s*([\d.,\s]+)/i,
  ]);
}

function findVatRate(text) {
  const m = text.match(/ДДВ\s*(\d{1,2}(?:[.,]\d+)?)\s*%/i) ||
            text.match(/(\d{1,2})\s*%\s*ДДВ/i) ||
            text.match(/(?:VAT\s*rate|стапка)\s*[:\-]?\s*(\d{1,2}(?:[.,]\d+)?)\s*%/i);
  if (m) {
    const v = parseFloat(m[1].replace(',', '.'));
    if (Number.isFinite(v) && v >= 0 && v <= 30) return v;
  }
  // Common MK rates fallback
  if (/\b18\s*%/.test(text)) return 18;
  if (/\b5\s*%/.test(text)) return 5;
  if (/\b10\s*%/.test(text)) return 10;
  return null;
}

function findTotal(text) {
  return findAmount(text, [
    /(?:вкупно\s*за\s*плаќањ?е?|за\s*плаќањ?е?|вкупен\s*износ|вкупно\s*со\s*ДДВ)\s*[:\-]?\s*([\d.,\s]+)/i,
    /(?:total\s*amount|grand\s*total|total\s*due|amount\s*due)\s*[:\-]?\s*([\d.,\s]+)/i,
    /(?:^|\n)\s*вкупно\s*[:\-]?\s*([\d.,\s]+)/im,
  ]);
}

function findAmount(text, patterns) {
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const n = parseNumber(m[1]);
      if (n !== null) return n;
    }
  }
  return null;
}

function parseNumber(raw) {
  if (!raw) return null;
  // Стрипни валута/whitespace, нормализирај децимална запирка
  let s = String(raw).replace(/[^\d.,\-]/g, '').trim();
  if (!s) return null;
  // Ако содржи и точка и запирка, претпостави . = thousands и , = decimal (EU стил)
  if (s.includes('.') && s.includes(',')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? Number(n.toFixed(2)) : null;
}

// --- Валута ---
function findCurrency(text) {
  if (/\b(MKD|ден(\.|ари)?)\b/i.test(text)) return 'MKD';
  if (/\bEUR\b|€/.test(text)) return 'EUR';
  if (/\bUSD\b|\$/.test(text)) return 'USD';
  return 'MKD';
}

// --- Дата нормализација во ISO YYYY-MM-DD ---
function toIso(raw) {
  if (!raw) return null;
  raw = raw.trim();
  // Веќе ISO?
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;

  const parts = raw.split(/[./\-]/);
  if (parts.length !== 3) return null;
  let [d, m, y] = parts.map((p) => p.trim());
  // Ако првиот сегмент е 4-цифрен, претпоставка е YYYY-MM-DD редослед
  if (d.length === 4) {
    [y, m, d] = [d, m, y];
  }
  if (y.length === 2) y = (parseInt(y, 10) > 50 ? '19' : '20') + y;
  const dd = String(parseInt(d, 10)).padStart(2, '0');
  const mm = String(parseInt(m, 10)).padStart(2, '0');
  if (!/^\d{4}$/.test(y) || isNaN(parseInt(dd)) || isNaN(parseInt(mm))) return null;
  return `${y}-${mm}-${dd}`;
}

module.exports = { extractInvoiceData };
