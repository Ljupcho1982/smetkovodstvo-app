import React from 'react';

const map = {
  paid: { label: 'Платена', cls: 'bg-green-100 text-green-700' },
  pending: { label: 'Неплатена', cls: 'bg-yellow-100 text-yellow-700' },
  overdue: { label: 'Доспеана', cls: 'bg-red-100 text-red-700' },
};

export default function StatusBadge({ status }) {
  const s = map[status] || { label: status || '—', cls: 'bg-gray-100 text-gray-700' };
  return <span className={`badge ${s.cls}`}>{s.label}</span>;
}
