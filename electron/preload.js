const { contextBridge, ipcRenderer } = require('electron');

const api = {
  settings: {
    get: (key) => ipcRenderer.invoke('settings:get', key),
    set: (key, value) => ipcRenderer.invoke('settings:set', key, value),
    all: () => ipcRenderer.invoke('settings:all'),
  },
  suppliers: {
    list: () => ipcRenderer.invoke('suppliers:list'),
    get: (id) => ipcRenderer.invoke('suppliers:get', id),
    create: (data) => ipcRenderer.invoke('suppliers:create', data),
    update: (id, data) => ipcRenderer.invoke('suppliers:update', id, data),
    delete: (id) => ipcRenderer.invoke('suppliers:delete', id),
    findByTax: (taxNumber) => ipcRenderer.invoke('suppliers:findByTax', taxNumber),
  },
  invoices: {
    list: (filters) => ipcRenderer.invoke('invoices:list', filters),
    get: (id) => ipcRenderer.invoke('invoices:get', id),
    create: (data) => ipcRenderer.invoke('invoices:create', data),
    update: (id, data) => ipcRenderer.invoke('invoices:update', id, data),
    delete: (id) => ipcRenderer.invoke('invoices:delete', id),
    setStatus: (id, status) => ipcRenderer.invoke('invoices:setStatus', id, status),
  },
  stats: {
    dashboard: () => ipcRenderer.invoke('stats:dashboard'),
    monthly: (year) => ipcRenderer.invoke('stats:monthly', year),
    topSuppliers: (limit) => ipcRenderer.invoke('stats:topSuppliers', limit),
    report: (filters) => ipcRenderer.invoke('stats:report', filters),
  },
  pdf: {
    extractText: (filePath) => ipcRenderer.invoke('pdf:extractText', filePath),
    extractFromBuffer: (buffer, fileName) =>
      ipcRenderer.invoke('pdf:extractFromBuffer', buffer, fileName),
  },
  invoice: {
    extract: (rawText) => ipcRenderer.invoke('invoice:extract', rawText),
  },
  dialog: {
    openPdf: () => ipcRenderer.invoke('dialog:openPdf'),
    saveFile: (defaultName, filters) =>
      ipcRenderer.invoke('dialog:saveFile', defaultName, filters),
  },
  file: {
    openExternal: (p) => ipcRenderer.invoke('file:openExternal', p),
    writeBuffer: (filePath, buffer) => ipcRenderer.invoke('file:writeBuffer', filePath, buffer),
    readAsBuffer: (filePath) => ipcRenderer.invoke('file:readAsBuffer', filePath),
  },
  db: {
    backup: () => ipcRenderer.invoke('db:backup'),
    restore: (sourcePath) => ipcRenderer.invoke('db:restore', sourcePath),
    path: () => ipcRenderer.invoke('db:path'),
  },
};

contextBridge.exposeInMainWorld('api', api);
