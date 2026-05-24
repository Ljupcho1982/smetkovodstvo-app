const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

let db = null;

function init(dbPath, schemaPath) {
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  const schema = fs.readFileSync(schemaPath, 'utf8');
  db.exec(schema);
}

function getDb() {
  if (!db) throw new Error('Database not initialized');
  return db;
}

// ---------- Suppliers ----------
function listSuppliers() {
  return getDb().prepare('SELECT * FROM suppliers ORDER BY name COLLATE NOCASE').all();
}

function getSupplier(id) {
  return getDb().prepare('SELECT * FROM suppliers WHERE id = ?').get(id);
}

function findSupplierByTax(taxNumber) {
  if (!taxNumber) return null;
  return getDb().prepare('SELECT * FROM suppliers WHERE tax_number = ?').get(taxNumber);
}

function createSupplier(data) {
  const stmt = getDb().prepare(`
    INSERT INTO suppliers (name, tax_number, registration_number, address, city, country, bank_account)
    VALUES (@name, @tax_number, @registration_number, @address, @city, @country, @bank_account)
  `);
  const result = stmt.run({
    name: data.name,
    tax_number: data.tax_number || null,
    registration_number: data.registration_number || null,
    address: data.address || null,
    city: data.city || null,
    country: data.country || 'Македонија',
    bank_account: data.bank_account || null,
  });
  return getSupplier(result.lastInsertRowid);
}

function updateSupplier(id, data) {
  getDb().prepare(`
    UPDATE suppliers SET
      name = @name,
      tax_number = @tax_number,
      registration_number = @registration_number,
      address = @address,
      city = @city,
      country = @country,
      bank_account = @bank_account
    WHERE id = @id
  `).run({
    id,
    name: data.name,
    tax_number: data.tax_number || null,
    registration_number: data.registration_number || null,
    address: data.address || null,
    city: data.city || null,
    country: data.country || 'Македонија',
    bank_account: data.bank_account || null,
  });
  return getSupplier(id);
}

function deleteSupplier(id) {
  getDb().prepare('DELETE FROM suppliers WHERE id = ?').run(id);
  return true;
}

// Used by AI extraction flow to ensure supplier exists, returns supplier row
function upsertSupplierFromExtraction({ name, tax_number }) {
  if (!name && !tax_number) return null;
  if (tax_number) {
    const existing = findSupplierByTax(tax_number);
    if (existing) return existing;
  }
  return createSupplier({ name: name || 'Непознат добавувач', tax_number });
}

// ---------- Invoices ----------
function listInvoices(filters = {}) {
  let sql = `
    SELECT i.*, s.name AS supplier_name, s.tax_number AS supplier_tax_number
    FROM invoices i
    LEFT JOIN suppliers s ON i.supplier_id = s.id
    WHERE 1 = 1
  `;
  const params = {};
  if (filters.q) {
    sql += ` AND (i.invoice_number LIKE @q OR s.name LIKE @q)`;
    params.q = `%${filters.q}%`;
  }
  if (filters.status) {
    sql += ` AND i.status = @status`;
    params.status = filters.status;
  }
  if (filters.supplierId) {
    sql += ` AND i.supplier_id = @supplierId`;
    params.supplierId = filters.supplierId;
  }
  if (filters.fromDate) {
    sql += ` AND i.issue_date >= @fromDate`;
    params.fromDate = filters.fromDate;
  }
  if (filters.toDate) {
    sql += ` AND i.issue_date <= @toDate`;
    params.toDate = filters.toDate;
  }
  sql += ` ORDER BY i.issue_date DESC, i.id DESC`;
  return getDb().prepare(sql).all(params);
}

function getInvoice(id) {
  const inv = getDb().prepare(`
    SELECT i.*, s.name AS supplier_name, s.tax_number AS supplier_tax_number
    FROM invoices i
    LEFT JOIN suppliers s ON i.supplier_id = s.id
    WHERE i.id = ?
  `).get(id);
  if (!inv) return null;
  inv.items = getDb().prepare('SELECT * FROM invoice_items WHERE invoice_id = ?').all(id);
  return inv;
}

function createInvoice(data) {
  const dbi = getDb();
  const tx = dbi.transaction((d) => {
    let supplierId = d.supplier_id || null;
    if (!supplierId && (d.supplier_name || d.supplier_tax_number)) {
      const supp = upsertSupplierFromExtraction({
        name: d.supplier_name,
        tax_number: d.supplier_tax_number,
      });
      supplierId = supp ? supp.id : null;
    }

    const result = dbi.prepare(`
      INSERT INTO invoices (
        invoice_number, supplier_id, issue_date, due_date,
        subtotal, vat_amount, vat_rate, total_amount, currency, status, pdf_path, raw_text
      ) VALUES (
        @invoice_number, @supplier_id, @issue_date, @due_date,
        @subtotal, @vat_amount, @vat_rate, @total_amount, @currency, @status, @pdf_path, @raw_text
      )
    `).run({
      invoice_number: d.invoice_number || '',
      supplier_id: supplierId,
      issue_date: d.issue_date || null,
      due_date: d.due_date || null,
      subtotal: numOrNull(d.subtotal),
      vat_amount: numOrNull(d.vat_amount),
      vat_rate: numOrNull(d.vat_rate),
      total_amount: numOrNull(d.total_amount),
      currency: d.currency || 'MKD',
      status: d.status || 'pending',
      pdf_path: d.pdf_path || null,
      raw_text: d.raw_text || null,
    });

    const invoiceId = result.lastInsertRowid;
    if (Array.isArray(d.items)) {
      const itemStmt = dbi.prepare(`
        INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, total)
        VALUES (?, ?, ?, ?, ?)
      `);
      for (const it of d.items) {
        itemStmt.run(
          invoiceId,
          it.description || '',
          numOrNull(it.quantity),
          numOrNull(it.unit_price),
          numOrNull(it.total),
        );
      }
    }
    return invoiceId;
  });

  const id = tx(data);
  return getInvoice(id);
}

function updateInvoice(id, data) {
  const dbi = getDb();
  const tx = dbi.transaction((d) => {
    let supplierId = d.supplier_id || null;
    if (!supplierId && (d.supplier_name || d.supplier_tax_number)) {
      const supp = upsertSupplierFromExtraction({
        name: d.supplier_name,
        tax_number: d.supplier_tax_number,
      });
      supplierId = supp ? supp.id : null;
    }

    dbi.prepare(`
      UPDATE invoices SET
        invoice_number = @invoice_number,
        supplier_id = @supplier_id,
        issue_date = @issue_date,
        due_date = @due_date,
        subtotal = @subtotal,
        vat_amount = @vat_amount,
        vat_rate = @vat_rate,
        total_amount = @total_amount,
        currency = @currency,
        status = @status,
        pdf_path = COALESCE(@pdf_path, pdf_path),
        raw_text = COALESCE(@raw_text, raw_text)
      WHERE id = @id
    `).run({
      id,
      invoice_number: d.invoice_number || '',
      supplier_id: supplierId,
      issue_date: d.issue_date || null,
      due_date: d.due_date || null,
      subtotal: numOrNull(d.subtotal),
      vat_amount: numOrNull(d.vat_amount),
      vat_rate: numOrNull(d.vat_rate),
      total_amount: numOrNull(d.total_amount),
      currency: d.currency || 'MKD',
      status: d.status || 'pending',
      pdf_path: d.pdf_path || null,
      raw_text: d.raw_text || null,
    });

    dbi.prepare('DELETE FROM invoice_items WHERE invoice_id = ?').run(id);
    if (Array.isArray(d.items)) {
      const itemStmt = dbi.prepare(`
        INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, total)
        VALUES (?, ?, ?, ?, ?)
      `);
      for (const it of d.items) {
        itemStmt.run(
          id,
          it.description || '',
          numOrNull(it.quantity),
          numOrNull(it.unit_price),
          numOrNull(it.total),
        );
      }
    }
  });

  tx(data);
  return getInvoice(id);
}

function deleteInvoice(id) {
  getDb().prepare('DELETE FROM invoices WHERE id = ?').run(id);
  return true;
}

function setInvoiceStatus(id, status) {
  getDb().prepare('UPDATE invoices SET status = ? WHERE id = ?').run(status, id);
  return getInvoice(id);
}

// ---------- Stats ----------
function dashboardStats() {
  const dbi = getDb();
  const totalCount = dbi.prepare('SELECT COUNT(*) AS c FROM invoices').get().c;
  const paid = dbi.prepare(`
    SELECT COALESCE(SUM(total_amount), 0) AS s, COUNT(*) AS c
    FROM invoices WHERE status = 'paid'
  `).get();
  const pending = dbi.prepare(`
    SELECT COALESCE(SUM(total_amount), 0) AS s, COUNT(*) AS c
    FROM invoices WHERE status = 'pending'
  `).get();
  const overdue = dbi.prepare(`
    SELECT COALESCE(SUM(total_amount), 0) AS s, COUNT(*) AS c
    FROM invoices WHERE status = 'overdue'
  `).get();

  const thisMonth = dbi.prepare(`
    SELECT COUNT(*) AS c, COALESCE(SUM(total_amount), 0) AS s
    FROM invoices
    WHERE strftime('%Y-%m', issue_date) = strftime('%Y-%m', 'now')
  `).get();

  return {
    totalCount,
    paid,
    pending,
    overdue,
    thisMonth,
  };
}

function monthlyStats(year) {
  const y = year || new Date().getFullYear();
  const rows = getDb().prepare(`
    SELECT
      strftime('%m', issue_date) AS month,
      COUNT(*) AS count,
      COALESCE(SUM(total_amount), 0) AS total
    FROM invoices
    WHERE strftime('%Y', issue_date) = ?
    GROUP BY month
    ORDER BY month
  `).all(String(y));

  const map = Object.fromEntries(rows.map(r => [r.month, r]));
  const result = [];
  for (let m = 1; m <= 12; m++) {
    const key = String(m).padStart(2, '0');
    result.push({
      month: key,
      label: ['Јан','Фев','Мар','Апр','Мај','Јун','Јул','Авг','Сеп','Окт','Ное','Дек'][m-1],
      count: map[key]?.count || 0,
      total: map[key]?.total || 0,
    });
  }
  return result;
}

function topSuppliers(limit = 5) {
  return getDb().prepare(`
    SELECT s.id, s.name, COUNT(i.id) AS invoice_count, COALESCE(SUM(i.total_amount), 0) AS total
    FROM suppliers s
    JOIN invoices i ON i.supplier_id = s.id
    GROUP BY s.id
    ORDER BY total DESC
    LIMIT ?
  `).all(limit);
}

function reportData(filters = {}) {
  return listInvoices(filters);
}

// ---------- Backup ----------
function backup(destPath) {
  fs.copyFileSync(getDb().name, destPath);
  return destPath;
}

function restore(sourcePath) {
  const target = getDb().name;
  getDb().close();
  fs.copyFileSync(sourcePath, target);
  db = new Database(target);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  return true;
}

function numOrNull(v) {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

module.exports = {
  init,
  listSuppliers, getSupplier, findSupplierByTax,
  createSupplier, updateSupplier, deleteSupplier,
  listInvoices, getInvoice, createInvoice, updateInvoice, deleteInvoice, setInvoiceStatus,
  dashboardStats, monthlyStats, topSuppliers, reportData,
  backup, restore,
};
