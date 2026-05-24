CREATE TABLE IF NOT EXISTS suppliers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    tax_number TEXT UNIQUE,
    registration_number TEXT,
    address TEXT,
    city TEXT,
    country TEXT DEFAULT 'Македонија',
    bank_account TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_number TEXT NOT NULL,
    supplier_id INTEGER,
    issue_date DATE,
    due_date DATE,
    subtotal DECIMAL(15,2),
    vat_amount DECIMAL(15,2),
    vat_rate DECIMAL(5,2),
    total_amount DECIMAL(15,2),
    currency TEXT DEFAULT 'MKD',
    status TEXT DEFAULT 'pending',
    pdf_path TEXT,
    raw_text TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
);

CREATE TABLE IF NOT EXISTS invoice_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_id INTEGER,
    description TEXT,
    quantity DECIMAL(10,2),
    unit_price DECIMAL(15,2),
    total DECIMAL(15,2),
    FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_invoice_date ON invoices(issue_date);
CREATE INDEX IF NOT EXISTS idx_supplier ON invoices(supplier_id);
CREATE INDEX IF NOT EXISTS idx_invoice_status ON invoices(status);
