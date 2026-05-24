import React, { useEffect, useMemo, useState } from 'react';
import Modal from '../components/Modal.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatDate, formatMoney, todayIso } from '../utils/format.js';

const EMPTY_INVOICE = {
  invoice_number: '',
  supplier_name: '',
  supplier_tax_number: '',
  issue_date: todayIso(),
  due_date: '',
  subtotal: '',
  vat_amount: '',
  vat_rate: 18,
  total_amount: '',
  currency: 'MKD',
  status: 'pending',
  pdf_path: null,
  raw_text: '',
  items: [],
};

export default function Invoices() {
  const [list, setList] = useState([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState(null); // object | null
  const [busy, setBusy] = useState(false);
  const [busyMsg, setBusyMsg] = useState('');
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => { refresh(); }, [q, status]);

  async function refresh() {
    const items = await window.api.invoices.list({ q: q || undefined, status: status || undefined });
    setList(items);
  }

  const summary = useMemo(() => {
    const total = list.reduce((s, i) => s + (Number(i.total_amount) || 0), 0);
    return { count: list.length, total };
  }, [list]);

  async function handleFile(file) {
    if (!file) return;
    setBusy(true);
    try {
      setBusyMsg('Се чита PDF…');
      const arrayBuf = await file.arrayBuffer();
      const buf = new Uint8Array(arrayBuf);
      const { savedPath, text } = await window.api.pdf.extractFromBuffer(buf, file.name);

      let extracted = { ...EMPTY_INVOICE, pdf_path: savedPath, raw_text: text };

      if (text && text.trim().length > 0) {
        try {
          setBusyMsg('Се екстрактираат податоци…');
          const r = await window.api.invoice.extract(text);
          extracted = {
            ...extracted,
            invoice_number: r.invoice_number || '',
            supplier_name: r.supplier_name || '',
            supplier_tax_number: r.supplier_tax_number || '',
            issue_date: r.issue_date || todayIso(),
            due_date: r.due_date || '',
            subtotal: r.subtotal ?? '',
            vat_amount: r.vat_amount ?? '',
            vat_rate: r.vat_rate ?? 18,
            total_amount: r.total_amount ?? '',
            currency: r.currency || 'MKD',
            items: Array.isArray(r.items) ? r.items : [],
          };
        } catch (err) {
          alert('Екстракцијата не успеа: ' + err.message + '\n\nМожеш рачно да ги внесеш податоците.');
        }
      }

      setEditing(extracted);
    } catch (err) {
      alert('Грешка: ' + err.message);
    } finally {
      setBusy(false);
      setBusyMsg('');
    }
  }

  function onDrop(e) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type === 'application/pdf') handleFile(file);
    else alert('Влечи PDF фајл.');
  }

  async function openExisting(id) {
    const inv = await window.api.invoices.get(id);
    setEditing({
      ...inv,
      supplier_name: inv.supplier_name || '',
      supplier_tax_number: inv.supplier_tax_number || '',
      items: inv.items || [],
    });
  }

  async function save() {
    setBusy(true);
    try {
      if (editing.id) {
        await window.api.invoices.update(editing.id, editing);
      } else {
        await window.api.invoices.create(editing);
      }
      setEditing(null);
      refresh();
    } catch (err) {
      alert('Грешка при зачувување: ' + err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    if (!confirm('Сигурно избриши?')) return;
    await window.api.invoices.delete(id);
    refresh();
  }

  async function quickStatus(id, newStatus) {
    await window.api.invoices.setStatus(id, newStatus);
    refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Фактури</h1>
        <button className="btn-primary" onClick={() => setEditing({ ...EMPTY_INVOICE })}>
          + Нова рачно
        </button>
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`card border-2 border-dashed text-center py-10 transition ${
          dragOver ? 'border-brand-500 bg-brand-50' : 'border-gray-300'
        }`}
      >
        <p className="text-gray-600">
          Влечи PDF фактура овде, или{' '}
          <button
            className="text-brand-600 hover:underline"
            onClick={async () => {
              const filePath = await window.api.dialog.openPdf();
              if (!filePath) return;
              const buf = await window.api.file.readAsBuffer(filePath);
              await handleFile(new File([new Uint8Array(buf)], filePath.split(/[\\/]/).pop(), { type: 'application/pdf' }));
            }}
          >
            одбери фајл
          </button>
          .
        </p>
        <p className="text-xs text-gray-400 mt-1">
          Полињата се извлекуваат локално (regex). Проверете и корегирајте пред зачувување.
        </p>
        {busy && <p className="text-sm text-brand-600 mt-2 animate-pulse">{busyMsg || 'Се обработува…'}</p>}
      </div>

      <div className="card">
        <div className="flex flex-wrap items-end gap-3 mb-4">
          <div className="flex-1 min-w-[200px]">
            <label className="label">Пребарај</label>
            <input className="input" placeholder="Број на фактура или добавувач" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div>
            <label className="label">Статус</label>
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Сите</option>
              <option value="pending">Неплатени</option>
              <option value="paid">Платени</option>
              <option value="overdue">Доспеани</option>
            </select>
          </div>
          <div className="text-sm text-gray-600 ml-auto">
            {summary.count} фактури · вкупно {formatMoney(summary.total)}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase text-gray-500 border-b">
                <th className="py-2 px-2">Бр.</th>
                <th className="py-2 px-2">Добавувач</th>
                <th className="py-2 px-2">Датум</th>
                <th className="py-2 px-2">Доспеа</th>
                <th className="py-2 px-2 text-right">Износ</th>
                <th className="py-2 px-2">Статус</th>
                <th className="py-2 px-2"></th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 ? (
                <tr><td colSpan={7} className="text-center text-gray-400 py-8">Нема фактури.</td></tr>
              ) : list.map((inv) => (
                <tr key={inv.id} className="border-b hover:bg-gray-50">
                  <td className="py-2 px-2 font-medium">{inv.invoice_number || '—'}</td>
                  <td className="py-2 px-2">{inv.supplier_name || '—'}</td>
                  <td className="py-2 px-2">{formatDate(inv.issue_date)}</td>
                  <td className="py-2 px-2">{formatDate(inv.due_date)}</td>
                  <td className="py-2 px-2 text-right">{formatMoney(inv.total_amount, inv.currency)}</td>
                  <td className="py-2 px-2"><StatusBadge status={inv.status} /></td>
                  <td className="py-2 px-2 text-right whitespace-nowrap">
                    <button className="text-brand-600 hover:underline mr-3" onClick={() => openExisting(inv.id)}>Преглед</button>
                    {inv.status !== 'paid' && (
                      <button className="text-green-600 hover:underline mr-3" onClick={() => quickStatus(inv.id, 'paid')}>Плати</button>
                    )}
                    <button className="text-red-600 hover:underline" onClick={() => remove(inv.id)}>Избриши</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={!!editing}
        onClose={() => !busy && setEditing(null)}
        title={editing?.id ? `Фактура #${editing.invoice_number}` : 'Нова фактура'}
        size="xl"
        footer={
          <div className="flex justify-end gap-2">
            <button className="btn-secondary" onClick={() => setEditing(null)} disabled={busy}>Откажи</button>
            <button className="btn-primary" onClick={save} disabled={busy}>{busy ? 'Се зачувува…' : 'Зачувај'}</button>
          </div>
        }
      >
        {editing && <InvoiceForm value={editing} onChange={setEditing} />}
      </Modal>
    </div>
  );
}

function InvoiceForm({ value, onChange }) {
  const v = value;
  const set = (patch) => onChange({ ...v, ...patch });

  function autoComputeTotal() {
    const sub = Number(v.subtotal) || 0;
    const vat = Number(v.vat_amount) || 0;
    set({ total_amount: (sub + vat).toFixed(2) });
  }

  function addItem() {
    set({ items: [...(v.items || []), { description: '', quantity: 1, unit_price: 0, total: 0 }] });
  }

  function updateItem(i, patch) {
    const items = [...v.items];
    items[i] = { ...items[i], ...patch };
    if (patch.quantity !== undefined || patch.unit_price !== undefined) {
      items[i].total = (Number(items[i].quantity) || 0) * (Number(items[i].unit_price) || 0);
    }
    set({ items });
  }

  function removeItem(i) {
    set({ items: v.items.filter((_, idx) => idx !== i) });
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="label">Број на фактура *</label>
          <input className="input" value={v.invoice_number || ''} onChange={(e) => set({ invoice_number: e.target.value })} />
        </div>
        <div>
          <label className="label">Датум на издавање</label>
          <input type="date" className="input" value={v.issue_date || ''} onChange={(e) => set({ issue_date: e.target.value })} />
        </div>
        <div>
          <label className="label">Датум на доспевање</label>
          <input type="date" className="input" value={v.due_date || ''} onChange={(e) => set({ due_date: e.target.value })} />
        </div>
      </div>

      <fieldset className="border border-gray-200 rounded-md p-3">
        <legend className="text-xs text-gray-500 px-1">Добавувач</legend>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="label">Име</label>
            <input className="input" value={v.supplier_name || ''} onChange={(e) => set({ supplier_name: e.target.value })} />
          </div>
          <div>
            <label className="label">ЕДБ</label>
            <input className="input" value={v.supplier_tax_number || ''} onChange={(e) => set({ supplier_tax_number: e.target.value })} />
          </div>
        </div>
      </fieldset>

      <fieldset className="border border-gray-200 rounded-md p-3">
        <legend className="text-xs text-gray-500 px-1">Износи</legend>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div>
            <label className="label">Основа</label>
            <input type="number" step="0.01" className="input text-right" value={v.subtotal ?? ''} onChange={(e) => set({ subtotal: e.target.value })} onBlur={autoComputeTotal} />
          </div>
          <div>
            <label className="label">ДДВ %</label>
            <input type="number" step="0.01" className="input text-right" value={v.vat_rate ?? ''} onChange={(e) => set({ vat_rate: e.target.value })} />
          </div>
          <div>
            <label className="label">ДДВ износ</label>
            <input type="number" step="0.01" className="input text-right" value={v.vat_amount ?? ''} onChange={(e) => set({ vat_amount: e.target.value })} onBlur={autoComputeTotal} />
          </div>
          <div>
            <label className="label">Вкупно</label>
            <input type="number" step="0.01" className="input text-right font-bold" value={v.total_amount ?? ''} onChange={(e) => set({ total_amount: e.target.value })} />
          </div>
          <div>
            <label className="label">Валута</label>
            <select className="input" value={v.currency || 'MKD'} onChange={(e) => set({ currency: e.target.value })}>
              <option>MKD</option><option>EUR</option><option>USD</option>
            </select>
          </div>
        </div>
      </fieldset>

      <fieldset className="border border-gray-200 rounded-md p-3">
        <div className="flex items-center justify-between mb-2">
          <legend className="text-xs text-gray-500 px-1">Ставки</legend>
          <button className="text-brand-600 text-xs hover:underline" onClick={addItem}>+ Додај ставка</button>
        </div>
        {(!v.items || v.items.length === 0) ? (
          <p className="text-xs text-gray-400">Нема ставки.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase text-gray-500 border-b">
                <th className="py-1">Опис</th><th className="py-1 w-20 text-right">Кол.</th><th className="py-1 w-28 text-right">Ед. цена</th><th className="py-1 w-28 text-right">Вкупно</th><th></th>
              </tr>
            </thead>
            <tbody>
              {v.items.map((it, i) => (
                <tr key={i} className="border-b">
                  <td><input className="input my-1" value={it.description || ''} onChange={(e) => updateItem(i, { description: e.target.value })} /></td>
                  <td><input type="number" step="0.01" className="input my-1 text-right" value={it.quantity ?? ''} onChange={(e) => updateItem(i, { quantity: e.target.value })} /></td>
                  <td><input type="number" step="0.01" className="input my-1 text-right" value={it.unit_price ?? ''} onChange={(e) => updateItem(i, { unit_price: e.target.value })} /></td>
                  <td><input type="number" step="0.01" className="input my-1 text-right" value={it.total ?? ''} onChange={(e) => updateItem(i, { total: e.target.value })} /></td>
                  <td><button className="text-red-500 px-2" onClick={() => removeItem(i)}>×</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </fieldset>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="label">Статус</label>
          <select className="input" value={v.status || 'pending'} onChange={(e) => set({ status: e.target.value })}>
            <option value="pending">Неплатена</option>
            <option value="paid">Платена</option>
            <option value="overdue">Доспеана</option>
          </select>
        </div>
        <div>
          <label className="label">PDF фајл</label>
          {v.pdf_path ? (
            <button className="text-brand-600 text-sm hover:underline" onClick={() => window.api.file.openExternal(v.pdf_path)}>
              📄 Отвори зачуван PDF
            </button>
          ) : (
            <p className="text-xs text-gray-400">Нема прикачен PDF.</p>
          )}
        </div>
      </div>

      {v.raw_text && (
        <details className="border border-gray-200 rounded-md p-2">
          <summary className="text-xs text-gray-500 cursor-pointer">Извлечен текст од PDF (само за проверка)</summary>
          <pre className="text-xs whitespace-pre-wrap mt-2 max-h-60 overflow-y-auto">{v.raw_text}</pre>
        </details>
      )}
    </div>
  );
}
