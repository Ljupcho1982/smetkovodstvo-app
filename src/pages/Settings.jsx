import React, { useEffect, useState } from 'react';

export default function Settings() {
  const [s, setS] = useState(null);
  const [dbPath, setDbPath] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    (async () => {
      const all = await window.api.settings.all();
      setS(all);
      setDbPath(await window.api.db.path());
    })();
  }, []);

  if (!s) return <div>Се вчитува…</div>;

  async function save() {
    for (const key of Object.keys(s)) {
      await window.api.settings.set(key, s[key]);
    }
    setSavedMsg('✓ Зачувано');
    setTimeout(() => setSavedMsg(''), 2000);
  }

  async function doBackup() {
    const dest = await window.api.db.backup();
    alert('Backup создаден: ' + dest);
  }

  async function doRestore() {
    if (!confirm('ВНИМАНИЕ: ова ќе ја замени тековната база. Продолжи?')) return;
    const filePath = await window.api.dialog.openPdf?.(); // we don't have generic open — use save as a proxy
    // We'll just ask for a path via prompt for simplicity:
    const src = prompt('Вметни ја целосната патека до .db backup фајлот:');
    if (!src) return;
    try {
      await window.api.db.restore(src);
      alert('Restore завршено. Рестартирај ја апликацијата.');
    } catch (err) {
      alert('Грешка: ' + err.message);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">Поставки</h1>

      <div className="card space-y-4">
        <h2 className="font-semibold text-gray-700">Стандардни вредности</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Стандардна валута</label>
            <select
              className="input"
              value={s.defaultCurrency || 'MKD'}
              onChange={(e) => setS({ ...s, defaultCurrency: e.target.value })}
            >
              <option>MKD</option><option>EUR</option><option>USD</option>
            </select>
          </div>
          <div>
            <label className="label">Стандардна ДДВ %</label>
            <input
              type="number"
              step="0.1"
              className="input"
              value={s.defaultVatRate ?? 18}
              onChange={(e) => setS({ ...s, defaultVatRate: Number(e.target.value) })}
            />
          </div>
        </div>
      </div>

      <div className="card space-y-3">
        <h2 className="font-semibold text-gray-700">База на податоци</h2>
        <p className="text-xs text-gray-600">
          Локација: <span className="font-mono">{dbPath}</span>
        </p>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={doBackup}>📦 Создај backup</button>
          <button className="btn-secondary" onClick={doRestore}>♻ Restore од backup</button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button className="btn-primary" onClick={save}>Зачувај поставки</button>
        {savedMsg && <span className="text-green-600 text-sm">{savedMsg}</span>}
      </div>
    </div>
  );
}
