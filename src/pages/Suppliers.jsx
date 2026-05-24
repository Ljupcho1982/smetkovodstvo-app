import React, { useEffect, useState } from 'react';
import Modal from '../components/Modal.jsx';

const EMPTY = {
  name: '', tax_number: '', registration_number: '',
  address: '', city: '', country: 'Македонија', bank_account: '',
};

export default function Suppliers() {
  const [list, setList] = useState([]);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null);

  useEffect(() => { refresh(); }, []);
  async function refresh() {
    setList(await window.api.suppliers.list());
  }

  const filtered = list.filter(s =>
    !q || (s.name || '').toLowerCase().includes(q.toLowerCase()) ||
    (s.tax_number || '').includes(q)
  );

  async function save() {
    if (!editing.name?.trim()) { alert('Името е задолжително.'); return; }
    if (editing.id) await window.api.suppliers.update(editing.id, editing);
    else await window.api.suppliers.create(editing);
    setEditing(null);
    refresh();
  }

  async function remove(id) {
    if (!confirm('Сигурно избриши добавувач?')) return;
    await window.api.suppliers.delete(id);
    refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Добавувачи</h1>
        <button className="btn-primary" onClick={() => setEditing({ ...EMPTY })}>+ Нов добавувач</button>
      </div>

      <div className="card">
        <input className="input mb-4" placeholder="Пребарај по име или ЕДБ" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase text-gray-500 border-b">
                <th className="py-2 px-2">Име</th>
                <th className="py-2 px-2">ЕДБ</th>
                <th className="py-2 px-2">ЕМБС</th>
                <th className="py-2 px-2">Град</th>
                <th className="py-2 px-2">Жиро сметка</th>
                <th className="py-2 px-2"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6} className="text-center text-gray-400 py-8">Нема добавувачи.</td></tr>
              ) : filtered.map((s) => (
                <tr key={s.id} className="border-b hover:bg-gray-50">
                  <td className="py-2 px-2 font-medium">{s.name}</td>
                  <td className="py-2 px-2">{s.tax_number || '—'}</td>
                  <td className="py-2 px-2">{s.registration_number || '—'}</td>
                  <td className="py-2 px-2">{s.city || '—'}</td>
                  <td className="py-2 px-2 font-mono text-xs">{s.bank_account || '—'}</td>
                  <td className="py-2 px-2 text-right whitespace-nowrap">
                    <button className="text-brand-600 hover:underline mr-3" onClick={() => setEditing(s)}>Измени</button>
                    <button className="text-red-600 hover:underline" onClick={() => remove(s.id)}>Избриши</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Измени добавувач' : 'Нов добавувач'}
        footer={
          <div className="flex justify-end gap-2">
            <button className="btn-secondary" onClick={() => setEditing(null)}>Откажи</button>
            <button className="btn-primary" onClick={save}>Зачувај</button>
          </div>
        }
      >
        {editing && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="md:col-span-2">
              <label className="label">Име *</label>
              <input className="input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            </div>
            <div>
              <label className="label">ЕДБ</label>
              <input className="input" value={editing.tax_number || ''} onChange={(e) => setEditing({ ...editing, tax_number: e.target.value })} />
            </div>
            <div>
              <label className="label">ЕМБС</label>
              <input className="input" value={editing.registration_number || ''} onChange={(e) => setEditing({ ...editing, registration_number: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <label className="label">Адреса</label>
              <input className="input" value={editing.address || ''} onChange={(e) => setEditing({ ...editing, address: e.target.value })} />
            </div>
            <div>
              <label className="label">Град</label>
              <input className="input" value={editing.city || ''} onChange={(e) => setEditing({ ...editing, city: e.target.value })} />
            </div>
            <div>
              <label className="label">Држава</label>
              <input className="input" value={editing.country || ''} onChange={(e) => setEditing({ ...editing, country: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <label className="label">Жиро сметка</label>
              <input className="input font-mono" value={editing.bank_account || ''} onChange={(e) => setEditing({ ...editing, bank_account: e.target.value })} />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
