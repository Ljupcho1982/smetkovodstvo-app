import React, { useState } from 'react';
import { formatDate, formatMoney } from '../utils/format.js';

export default function Reports() {
  const year = new Date().getFullYear();
  const [fromDate, setFromDate] = useState(`${year}-01-01`);
  const [toDate, setToDate] = useState(`${year}-12-31`);
  const [status, setStatus] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true);
    try {
      const data = await window.api.stats.report({
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        status: status || undefined,
      });
      setRows(data);
    } finally {
      setLoading(false);
    }
  }

  const summary = rows.reduce((acc, r) => {
    acc.count++;
    acc.subtotal += Number(r.subtotal) || 0;
    acc.vat += Number(r.vat_amount) || 0;
    acc.total += Number(r.total_amount) || 0;
    return acc;
  }, { count: 0, subtotal: 0, vat: 0, total: 0 });

  async function exportCsv() {
    if (rows.length === 0) return;
    const headers = ['Број','Добавувач','ЕДБ','Датум','Доспеа','Основа','ДДВ','Вкупно','Валута','Статус'];
    const lines = [headers.join(',')];
    for (const r of rows) {
      lines.push([
        csv(r.invoice_number),
        csv(r.supplier_name),
        csv(r.supplier_tax_number),
        csv(r.issue_date),
        csv(r.due_date),
        r.subtotal ?? '',
        r.vat_amount ?? '',
        r.total_amount ?? '',
        csv(r.currency),
        csv(r.status),
      ].join(','));
    }
    const content = '﻿' + lines.join('\r\n'); // BOM за Excel/cyrillic
    await saveAs(content, `report_${fromDate}_${toDate}.csv`, [{ name: 'CSV', extensions: ['csv'] }], 'text');
  }

  async function exportXlsx() {
    if (rows.length === 0) return;
    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Извештај');
    ws.columns = [
      { header: 'Број', key: 'invoice_number', width: 18 },
      { header: 'Добавувач', key: 'supplier_name', width: 30 },
      { header: 'ЕДБ', key: 'supplier_tax_number', width: 16 },
      { header: 'Датум', key: 'issue_date', width: 12 },
      { header: 'Доспеа', key: 'due_date', width: 12 },
      { header: 'Основа', key: 'subtotal', width: 14 },
      { header: 'ДДВ', key: 'vat_amount', width: 14 },
      { header: 'Вкупно', key: 'total_amount', width: 14 },
      { header: 'Валута', key: 'currency', width: 8 },
      { header: 'Статус', key: 'status', width: 12 },
    ];
    rows.forEach(r => ws.addRow(r));
    ws.getRow(1).font = { bold: true };
    const buf = await wb.xlsx.writeBuffer();
    await saveAs(new Uint8Array(buf), `report_${fromDate}_${toDate}.xlsx`,
      [{ name: 'Excel', extensions: ['xlsx'] }], 'binary');
  }

  async function saveAs(content, defaultName, filters, mode) {
    const filePath = await window.api.dialog.saveFile(defaultName, filters);
    if (!filePath) return;
    const buffer = mode === 'text' ? new TextEncoder().encode(content) : content;
    await window.api.file.writeBuffer(filePath, buffer);
    alert('Зачувано во: ' + filePath);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">Извештаи</h1>

      <div className="card">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
          <div>
            <label className="label">Од</label>
            <input type="date" className="input" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </div>
          <div>
            <label className="label">До</label>
            <input type="date" className="input" value={toDate} onChange={(e) => setToDate(e.target.value)} />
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
          <div className="flex items-end">
            <button className="btn-primary w-full" onClick={run} disabled={loading}>
              {loading ? 'Се вчитува…' : 'Генерирај'}
            </button>
          </div>
        </div>

        <div className="flex gap-2 mb-4">
          <button className="btn-secondary" onClick={exportCsv} disabled={rows.length === 0}>⬇ CSV</button>
          <button className="btn-secondary" onClick={exportXlsx} disabled={rows.length === 0}>⬇ Excel</button>
        </div>

        {rows.length === 0 ? (
          <p className="text-sm text-gray-400 py-6 text-center">
            Притисни „Генерирај" за извештај.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
              <SumCard label="Фактури" value={summary.count} />
              <SumCard label="Основа" value={formatMoney(summary.subtotal)} />
              <SumCard label="ДДВ" value={formatMoney(summary.vat)} />
              <SumCard label="Вкупно" value={formatMoney(summary.total)} highlight />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase text-gray-500 border-b">
                    <th className="py-2 px-2">Број</th>
                    <th className="py-2 px-2">Добавувач</th>
                    <th className="py-2 px-2">Датум</th>
                    <th className="py-2 px-2 text-right">Основа</th>
                    <th className="py-2 px-2 text-right">ДДВ</th>
                    <th className="py-2 px-2 text-right">Вкупно</th>
                    <th className="py-2 px-2">Статус</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(r => (
                    <tr key={r.id} className="border-b">
                      <td className="py-1 px-2 font-medium">{r.invoice_number}</td>
                      <td className="py-1 px-2">{r.supplier_name || '—'}</td>
                      <td className="py-1 px-2">{formatDate(r.issue_date)}</td>
                      <td className="py-1 px-2 text-right">{formatMoney(r.subtotal, r.currency)}</td>
                      <td className="py-1 px-2 text-right">{formatMoney(r.vat_amount, r.currency)}</td>
                      <td className="py-1 px-2 text-right font-semibold">{formatMoney(r.total_amount, r.currency)}</td>
                      <td className="py-1 px-2">{r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function SumCard({ label, value, highlight }) {
  return (
    <div className={`card ${highlight ? 'bg-brand-50 border-brand-200' : ''}`}>
      <div className="text-xs uppercase text-gray-500">{label}</div>
      <div className={`text-xl font-bold mt-1 ${highlight ? 'text-brand-700' : 'text-gray-800'}`}>{value}</div>
    </div>
  );
}

function csv(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}
