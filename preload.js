// preload.js — safe IPC bridge for renderer
const { contextBridge, ipcRenderer } = require('electron');

async function call(channel, payload) {
  try {
    return await ipcRenderer.invoke(channel, payload);
  } catch (err) {
    console.error('IPC Error', channel, err);
    return { ok: false, error: 'ipc_error' };
  }
}

contextBridge.exposeInMainWorld('pharmacyApp', {
  // Auth
  login: (payload) => call('auth:login', payload),
  changePassword: (payload) => call('auth:changePassword', payload),

  // Medicines
  getMedicines: (filters) => call('data:getMedicines', filters),
  createMedicine: (payload) => call('data:createMedicine', payload),

  // Patients
  getPatients: () => call('patients:list'),
  savePatient: (payload) => call('patients:save', payload),

  // Suppliers
  listSuppliers: () => call('suppliers:list'),
  saveSupplier: (payload) => call('suppliers:save', payload),

  // Dashboard
  dashboardListPatientsAZ: () => call('dashboard:listPatientsAZ'),
  dashboardListMedicinesAZ: () => call('dashboard:listMedicinesAZ'),
  getPatientHistory: (id) => call('dashboard:patientHistory', id),

  // Settings
  backupDatabase: () => call('settings:backupDb'),
  restoreDatabase: () => call('settings:restoreDb'),
  updateSettings: (payload) => call('settings:update', payload),

  // User Management
  listUsers: () => call('users:list'),
  createUser: (payload) => call('users:create', payload),
  updateUser: (id, payload) => call('users:update', id, payload),
  deleteUser: (id) => call('users:delete', id),
  resetUserPassword: (id, pwd) => call('users:resetPassword', id, pwd),

  // Sales / Stock
  listPatients: () => call('sales:listPatients'),
  listMedicines: () => call('sales:listMedicines'),
  listStockBatches: () => call('stock:listBatches'),
  listInvoices: () => call('sales:listInvoices'),
  getInvoice: (id) => call('sales:getInvoice', id),
  createInvoice: (payload) => call('sales:createInvoice', payload),

  // Activation / Licensing (old mono system)
  getHardwareId: () => call('activation:getHardwareId'),
  attemptActivation: (key) => call('activation:attempt', key),
  checkActivation: () => call('activation:check'),

  // System
  getSystemInfo: () => call('system:getInfo'),
  //expiry
checkExpiry: () => call("stock:checkExpiry"),

  // (optional debug)
  _invoke: (ch, p) => ipcRenderer.invoke(ch, p),
});


