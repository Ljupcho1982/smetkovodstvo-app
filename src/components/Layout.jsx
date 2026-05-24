import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';

const nav = [
  { to: '/dashboard', label: 'Дашборд', icon: '📊' },
  { to: '/invoices', label: 'Фактури', icon: '🧾' },
  { to: '/suppliers', label: 'Добавувачи', icon: '🏢' },
  { to: '/reports', label: 'Извештаи', icon: '📈' },
  { to: '/settings', label: 'Поставки', icon: '⚙️' },
];

export default function Layout() {
  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="w-60 bg-brand-900 text-white flex flex-col">
        <div className="p-5 border-b border-brand-700">
          <h1 className="text-lg font-bold">Сметководство</h1>
          <p className="text-xs text-brand-100 mt-1">v0.1.0 — локална апликација</p>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-md text-sm transition ${
                  isActive ? 'bg-brand-700 text-white' : 'text-brand-100 hover:bg-brand-700/60'
                }`
              }
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="p-3 text-xs text-brand-100 border-t border-brand-700">
          © {new Date().getFullYear()}
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto">
        <div className="p-6 max-w-7xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
