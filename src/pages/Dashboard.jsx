import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { formatMoney } from '../utils/format.js';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [monthly, setMonthly] = useState([]);
  const [top, setTop] = useState([]);
  const [year, setYear] = useState(new Date().getFullYear());

  useEffect(() => {
    refresh();
  }, [year]);

  async function refresh() {
    const [s, m, t] = await Promise.all([
      window.api.stats.dashboard(),
      window.api.stats.monthly(year),
      window.api.stats.topSuppliers(5),
    ]);
    setStats(s);
    setMonthly(m);
    setTop(t);
  }

  if (!stats) return <div className="text-gray-500">Се вчитува…</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Дашборд</h1>
        <select
          className="input w-auto"
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
        >
          {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard label="Вкупно фактури" value={stats.totalCount} hint="сите" />
        <StatCard label="Овој месец" value={stats.thisMonth.c} hint={formatMoney(stats.thisMonth.s)} />
        <StatCard label="Платени" value={stats.paid.c} hint={formatMoney(stats.paid.s)} color="green" />
        <StatCard label="Неплатени" value={stats.pending.c} hint={formatMoney(stats.pending.s)} color="yellow" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card">
          <h2 className="font-semibold text-gray-700 mb-4">Трошоци по месеци ({year})</h2>
          <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer>
              <LineChart data={monthly}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" />
                <YAxis />
                <Tooltip formatter={(v) => formatMoney(v)} />
                <Legend />
                <Line type="monotone" dataKey="total" name="Износ" stroke="#2563eb" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h2 className="font-semibold text-gray-700 mb-4">Топ 5 добавувачи</h2>
          {top.length === 0 ? (
            <p className="text-sm text-gray-500">Нема податоци уште.</p>
          ) : (
            <ul className="space-y-2">
              {top.map((s) => (
                <li key={s.id} className="flex justify-between text-sm border-b pb-2 last:border-0">
                  <div>
                    <div className="font-medium">{s.name}</div>
                    <div className="text-xs text-gray-500">{s.invoice_count} фактури</div>
                  </div>
                  <div className="font-semibold">{formatMoney(s.total)}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="card">
        <h2 className="font-semibold text-gray-700 mb-4">Број на фактури по месеци</h2>
        <div style={{ width: '100%', height: 240 }}>
          <ResponsiveContainer>
            <BarChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" name="Фактури" fill="#3b82f6" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="text-sm text-gray-500">
        Брз пристап:{' '}
        <Link className="text-brand-600 hover:underline" to="/invoices">Внеси нова фактура →</Link>
      </div>
    </div>
  );
}

function StatCard({ label, value, hint, color = 'blue' }) {
  const colors = {
    blue: 'border-l-brand-600',
    green: 'border-l-green-500',
    yellow: 'border-l-yellow-500',
    red: 'border-l-red-500',
  };
  return (
    <div className={`card border-l-4 ${colors[color]}`}>
      <div className="text-xs uppercase tracking-wide text-gray-500">{label}</div>
      <div className="text-3xl font-bold text-gray-800 mt-1">{value}</div>
      <div className="text-sm text-gray-500 mt-1">{hint}</div>
    </div>
  );
}
