const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');

const isDev = process.env.NODE_ENV === 'development';

// Lazy-loaded services (loaded after app is ready so userData path is available)
let db;
let pdfExtractor;
let invoiceExtractor;
let store;

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'Сметководство',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

function getUserDataPath(...segments) {
  return path.join(app.getPath('userData'), ...segments);
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

async function initServices() {
  const userData = app.getPath('userData');
  ensureDir(userData);
  ensureDir(getUserDataPath('invoices'));
  ensureDir(getUserDataPath('backups'));

  // electron-store v8 is CommonJS
  const Store = require('electron-store');
  store = new Store({
    name: 'settings',
    defaults: {
      defaultCurrency: 'MKD',
      defaultVatRate: 18,
    },
  });

  db = require(path.join(__dirname, '..', 'src', 'services', 'database.cjs'));
  db.init(getUserDataPath('smetkovodstvo.db'), path.join(__dirname, '..', 'database', 'schema.sql'));

  pdfExtractor = require(path.join(__dirname, '..', 'src', 'services', 'pdfExtractor.cjs'));
  invoiceExtractor = require(path.join(__dirname, '..', 'src', 'services', 'invoiceExtractor.cjs'));
}

app.whenReady().then(async () => {
  await initServices();
  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ------- IPC -------
function registerIpcHandlers() {
  // Settings
  ipcMain.handle('settings:get', (_e, key) => store.get(key));
  ipcMain.handle('settings:set', (_e, key, value) => {
    store.set(key, value);
    return true;
  });
  ipcMain.handle('settings:all', () => store.store);

  // Suppliers
  ipcMain.handle('suppliers:list', () => db.listSuppliers());
  ipcMain.handle('suppliers:get', (_e, id) => db.getSupplier(id));
  ipcMain.handle('suppliers:create', (_e, data) => db.createSupplier(data));
  ipcMain.handle('suppliers:update', (_e, id, data) => db.updateSupplier(id, data));
  ipcMain.handle('suppliers:delete', (_e, id) => db.deleteSupplier(id));
  ipcMain.handle('suppliers:findByTax', (_e, taxNumber) => db.findSupplierByTax(taxNumber));

  // Invoices
  ipcMain.handle('invoices:list', (_e, filters) => db.listInvoices(filters));
  ipcMain.handle('invoices:get', (_e, id) => db.getInvoice(id));
  ipcMain.handle('invoices:create', (_e, data) => db.createInvoice(data));
  ipcMain.handle('invoices:update', (_e, id, data) => db.updateInvoice(id, data));
  ipcMain.handle('invoices:delete', (_e, id) => db.deleteInvoice(id));
  ipcMain.handle('invoices:setStatus', (_e, id, status) => db.setInvoiceStatus(id, status));

  // Stats
  ipcMain.handle('stats:dashboard', () => db.dashboardStats());
  ipcMain.handle('stats:monthly', (_e, year) => db.monthlyStats(year));
  ipcMain.handle('stats:topSuppliers', (_e, limit) => db.topSuppliers(limit ?? 5));
  ipcMain.handle('stats:report', (_e, filters) => db.reportData(filters));

  // PDF processing
  ipcMain.handle('pdf:extractText', async (_e, filePath) => {
    return pdfExtractor.extractText(filePath);
  });
  ipcMain.handle('pdf:extractFromBuffer', async (_e, buffer, fileName) => {
    // Save buffer to a temp file in userData, extract, return text + saved path
    const target = getUserDataPath('invoices', `${Date.now()}_${sanitize(fileName)}`);
    fs.writeFileSync(target, Buffer.from(buffer));
    const result = await pdfExtractor.extractText(target);
    return {
      savedPath: target,
      text: result.text || '',
      usedOcr: result.usedOcr,
      pageCount: result.pageCount,
    };
  });

  // Local invoice data extraction (regex-based, no external API)
  ipcMain.handle('invoice:extract', async (_e, rawText) => {
    return invoiceExtractor.extractInvoiceData(rawText);
  });

  // File dialogs
  ipcMain.handle('dialog:openPdf', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
      properties: ['openFile'],
    });
    if (result.canceled) return null;
    return result.filePaths[0];
  });

  ipcMain.handle('dialog:saveFile', async (_e, defaultName, filters) => {
    const result = await dialog.showSaveDialog(mainWindow, {
      defaultPath: defaultName,
      filters: filters || [{ name: 'All', extensions: ['*'] }],
    });
    if (result.canceled) return null;
    return result.filePath;
  });

  // File ops
  ipcMain.handle('file:openExternal', (_e, p) => shell.openPath(p));
  ipcMain.handle('file:writeBuffer', (_e, filePath, buffer) => {
    fs.writeFileSync(filePath, Buffer.from(buffer));
    return true;
  });
  ipcMain.handle('file:readAsBuffer', (_e, filePath) => {
    return fs.readFileSync(filePath);
  });

  // Backup / restore
  ipcMain.handle('db:backup', async () => {
    const dest = getUserDataPath('backups', `backup_${Date.now()}.db`);
    db.backup(dest);
    return dest;
  });
  ipcMain.handle('db:restore', async (_e, sourcePath) => {
    db.restore(sourcePath);
    return true;
  });
  ipcMain.handle('db:path', () => getUserDataPath('smetkovodstvo.db'));
}

function sanitize(name) {
  return String(name).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
}
