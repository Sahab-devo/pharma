// main.fixed.js — Corrected main with permanent admin auto-heal and consistent bcrypt usage
// Based on your original main.js. Changes:
//  - ensureAdminsExist() now auto-creates and auto-repairs the admin account
//  - single bcrypt rounds (12) used everywhere
//  - preserves licensing, IPC handlers and everything else from original

const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { promisify } = require('util');
const bcrypt = require('bcryptjs');
const { initDb, getDb, closeDb, getDbFilePath } = require('./db/connection');
const readFile = promisify(fs.readFile);
const writeFile = promisify(fs.writeFile);

// -------------------- CONFIG --------------------
const WINDOW_OPTS = { width: 1200, height: 800, webPreferences: { preload: path.join(__dirname, 'preload.js') } };

// ========== YOUR OLD LICENSING CONSTANTS ==========
const LICENSE_SECRET = "SAHAB0759041200000152";          // your old shared encryption secret (exact)
const MASTER_ACTIVATION_KEY = "0759041200000152";       // the activation key you provided
const LICENSE_FILE = path.join(app.getPath('userData'), 'license.key');
// ===================================================

const LOG_FILE = path.join(app.getPath('userData'), 'app.log');

function log(level, ...args) {
  const ts = new Date().toISOString();
  const line = `${ts} [${level}] ${args.map(a => typeof a === 'string' ? a : JSON.stringify(a)).join(' ')}\n`;
  try { fs.appendFileSync(LOG_FILE, line, 'utf8'); } catch (e) {}
  if (process.env.NODE_ENV !== 'production') console[level === 'error' ? 'error' : 'log'](line.trim());
}

process.on('uncaughtException', (err) => {
  log('error', 'uncaughtException', err && err.stack ? err.stack : err);
  if (process.env.NODE_ENV !== 'production') dialog.showErrorBox('Uncaught Exception', String(err));
});
process.on('unhandledRejection', (err) => {
  log('error', 'unhandledRejection', err && err.stack ? err.stack : err);
});

// -------------------- OLD MONO-ENCRYPTION HELPERS --------------------
function encrypt(text) {
  // old-style AES-256-CTR using shared secret string (matches your previous system)
  const cipher = crypto.createCipher('aes-256-ctr', LICENSE_SECRET);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return encrypted;
}
function decrypt(text) {
  const decipher = crypto.createDecipher('aes-256-ctr', LICENSE_SECRET);
  let decrypted = decipher.update(text, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}
function getHardwareId() {
  // same simple hwid derivation as before (mac or hostname hashed)
  const network = Object.values(os.networkInterfaces() || {})
    .flat()
    .find(i => i && !i.internal && i.mac && i.mac !== '00:00:00:00:00:00');
  const mac = (network && network.mac) ? network.mac : os.hostname();
  const seed = `${os.platform()}|${os.arch()}|${mac}`;
  return crypto.createHash('sha256').update(seed).digest('hex');
}
function isActivated() {
  try {
    if (!fs.existsSync(LICENSE_FILE)) return false;
    const encrypted = fs.readFileSync(LICENSE_FILE, 'utf8');
    const decrypted = decrypt(encrypted);
    const { key, hwid } = JSON.parse(decrypted);
    return key === MASTER_ACTIVATION_KEY && hwid === getHardwareId();
  } catch (e) {
    log('error', 'isActivated error', e && e.message ? e.message : e);
    return false;
  }
}

// -------------------- WINDOWS --------------------
let mainWindow = null;
let activationWindow = null;

async function createMainWindow() {
  if (mainWindow) return;
  mainWindow = new BrowserWindow(WINDOW_OPTS);
  if (process.env.NODE_ENV === 'development') mainWindow.webContents.openDevTools({ mode: 'undocked' });
  mainWindow.loadFile(path.join(__dirname, 'public', 'index.html'));
  mainWindow.on('closed', () => { mainWindow = null; });
}

function createActivationWindow() {
  if (activationWindow) return;
  activationWindow = new BrowserWindow({
    width: 420,
    height: 260,
    resizable: false,
    frame: true,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true
    }
  });
  activationWindow.loadFile(path.join(__dirname, 'renderer', 'activation.html'));
  activationWindow.on('closed', () => { activationWindow = null; });
}

// -------------------- DB STARTUP --------------------
async function ensureAdminsExist() {
  const db = getDb();
  const admin = db.prepare('SELECT id, password_hash FROM users WHERE username = ?').get('admin');
  const defaultPass = 'Admin@123'; // chosen default (you selected option A)

  // 1) Admin does not exist — create with bcrypt(12)
  if (!admin) {
    const hash = await bcrypt.hash(defaultPass, 12);
    db.prepare('INSERT INTO users (username, password_hash, role, must_change_password, created_at) VALUES (?, ?, ?, 1, CURRENT_TIMESTAMP)')
      .run('admin', hash, 'admin');
    log('log', 'Default admin created; must change password on first login');
    return;
  }

  // 2) Admin exists — ensure password_hash is valid bcrypt
  // bcrypt hashes generated by bcryptjs start with $2a$, $2b$ or $2y$. If not present, repair.
  if (!admin.password_hash || typeof admin.password_hash !== 'string' || !/^\$2[aby]\$\d{2}\$/.test(admin.password_hash)) {
    const fixedHash = await bcrypt.hash(defaultPass, 12);
    db.prepare('UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?').run(fixedHash, admin.id);
    log('log', 'Admin password repaired (non-bcrypt or corrupted).');
  } else {
    // ensure must_change_password is non-null (coalesce to 0 if NULL)
    db.prepare('UPDATE users SET must_change_password = COALESCE(must_change_password, 0) WHERE id = ?').run(admin.id);
  }
}

async function startApp() {
  try {
    await initDb();
    const db = getDb();
    try { db.pragma('foreign_keys = ON'); db.pragma('journal_mode = WAL'); } catch (e) { log('error','pragma',e); }
    await ensureAdminsExist();
    if (!isActivated()) {
      createActivationWindow();
    } else {
      await createMainWindow();
    }
  } catch (err) {
    log('error', 'startApp failed', err && err.stack ? err.stack : err);
    dialog.showErrorBox('Startup error', 'Application failed to start. See logs for details.');
    app.quit();
  }
}

// -------------------- IPC HANDLERS --------------------
const IPC_HANDLERS = {
  // ----- Activation (old mono-encryption) -----
  'activation:getHardwareId': async () => getHardwareId(),

  'activation:attempt': async (event, providedKey) => {
    try {
      const hwid = getHardwareId();
      if (providedKey !== MASTER_ACTIVATION_KEY) return { ok: false, error: 'Invalid activation key' };
      const payload = JSON.stringify({ key: providedKey, hwid });
      const encrypted = encrypt(payload);
      fs.writeFileSync(LICENSE_FILE, encrypted, 'utf8');
      if (activationWindow) activationWindow.close();
      await createMainWindow();
      return { ok: true };
    } catch (e) { log('error','activation attempt', e); return { ok: false, error: 'activation_failed' }; }
  },

  'activation:check': async () => ({ ok: isActivated() }),

  // ----- Auth -----
  'auth:login': async (event, payload) => {
  try {
    console.log("### LOGIN PAYLOAD RECEIVED:", payload);
    console.log("LOGIN DB PATH:", getDbFilePath());

    if (
      !payload ||
      typeof payload !== "object" ||
      !payload.username ||
      !payload.password
    ) {
      throw new Error("Invalid payload");
    }

    const username = String(payload.username).trim();
    const password = String(payload.password);

    const db = getDb();
    const userRow = db
      .prepare(
        "SELECT id, username, password_hash, must_change_password, role, is_active FROM users WHERE username = ?"
      )
      .get(username);

    console.log("USER ROW:", userRow);

    if (!userRow) return { ok: false, reason: "invalid_user" };
    if (userRow.is_active === 0) return { ok: false, reason: "inactive" };

    if (!userRow.password_hash) throw new Error("User has no password_hash!");

    const match = await bcrypt.compare(password, userRow.password_hash);

    console.log("COMPARE RESULT:", match);

    if (!match) return { ok: false, reason: "invalid_credentials" };

    return {
      ok: true,
      user: {
        id: userRow.id,
        username: userRow.username,
        role: userRow.role,
        must_change_password: !!userRow.must_change_password,
      },
    };
  } catch (e) {
    console.error("LOGIN ERROR:", e);
    return { ok: false, reason: "internal_error" };
  }
},

  // ----- Data: Medicines -----
  'data:getMedicines': async (event, payload = {}) => {
    try {
      const db = getDb();
      const q = (payload.q && typeof payload.q === 'string') ? `%${payload.q}%` : '%';
      const limit = Math.min(Math.max(Number(payload.limit) || 50, 1), 500);
      const offset = Math.max(Number(payload.offset) || 0, 0);
      const stmt = db.prepare(`SELECT id, name, sku, stock, unit_price, supplier_id, hsn_code, gst_rate FROM medicines WHERE name LIKE ? ORDER BY name LIMIT ? OFFSET ?`);
      const rows = stmt.all(q, limit, offset);
      return { ok: true, medicines: rows.map(r => ({ id: r.id, name: r.name, sku: r.sku, stock: Number(r.stock||0), unit_price: Number(r.unit_price||0), supplier_id: r.supplier_id, hsn_code: r.hsn_code, gst_rate: r.gst_rate }))};
    } catch (e) { log('error','data:getMedicines',e); return { ok:false, error:'internal' }; }
  },

  'data:createMedicine': async (event, payload) => {
    try {
     console.log("LOGIN PAYLOAD RECEIVED:", payload);

if (!payload || typeof payload !== 'object' || !payload.username || !payload.password) {
    throw new Error('Invalid payload');
}

      const { name, sku, stock = 0, unit_price = 0, supplier_id = null, hsn_code = null, gst_rate = null } = payload;
      if (typeof name !== 'string' || !name.trim()) throw new Error('Invalid name');
      const db = getDb();
      const insert = db.prepare('INSERT INTO medicines (name, sku, stock, unit_price, supplier_id, hsn_code, gst_rate, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)');
      const info = insert.run(name.trim(), sku ? String(sku) : null, Number(stock), Number(unit_price), supplier_id, hsn_code, gst_rate);
      return { ok: true, id: info.lastInsertRowid };
    } catch (e) { log('error','data:createMedicine',e); return { ok:false, error:'internal' }; }
  },

  // ----- Patients -----
  'patients:list': async () => {
    try {
      const db = getDb();
      const rows = db.prepare('SELECT * FROM patients ORDER BY name').all();
      return { ok: true, patients: rows };
    } catch (e) { log('error','patients:list',e); return { ok:false, error:'internal' }; }
  },

  'patients:save': async (event, payload) => {
    try {
      const db = getDb();
      if (!payload.name || !payload.name.trim()) return { ok:false, error:'Name required' };
      if (payload.id) {
        db.prepare(`UPDATE patients SET name=?, date_of_birth=?, gender=?, phone=?, address=?, allergies=?, notes=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
          .run(payload.name.trim(), payload.date_of_birth || null, payload.gender || null, payload.phone || null, payload.address || null, payload.allergies || null, payload.notes || null, payload.id);
      } else {
        db.prepare(`INSERT INTO patients (name, date_of_birth, gender, phone, address, allergies, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`)
          .run(payload.name.trim(), payload.date_of_birth || null, payload.gender || null, payload.phone || null, payload.address || null, payload.allergies || null, payload.notes || null);
      }
      const rows = db.prepare('SELECT * FROM patients ORDER BY name').all();
      return { ok: true, patients: rows };
    } catch (e) { log('error','patients:save',e); return { ok:false, error:'internal' }; }
  },

  // ----- Suppliers -----
  'suppliers:list': async () => {
    try {
      const db = getDb();
      const rows = db.prepare('SELECT id, name, gstin, phone, address FROM suppliers ORDER BY name ASC').all();
      return { ok: true, suppliers: rows };
    } catch (e) { log('error','suppliers:list',e); return { ok:false, error:'internal' }; }
  },

  'suppliers:save': async (event, payload) => {
    try {
      const db = getDb();
      if (!payload.name || !payload.name.trim()) return { ok:false, error:'Supplier name required' };
      if (payload.id) {
        db.prepare(`UPDATE suppliers SET name=?, gstin=?, phone=?, address=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
          .run(payload.name.trim(), payload.gstin || null, payload.phone || null, payload.address || null, payload.id);
      } else {
        db.prepare(`INSERT INTO suppliers (name, gstin, phone, address, created_at, updated_at) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`)
          .run(payload.name.trim(), payload.gstin || null, payload.phone || null, payload.address || null);
      }
      const rows = db.prepare('SELECT id, name, gstin, phone, address FROM suppliers ORDER BY name ASC').all();
      return { ok: true, suppliers: rows };
    } catch (e) { log('error','suppliers:save',e); return { ok:false, error:'internal' }; }
  },

  // ----- Dashboard handlers -----
  'dashboard:listPatientsAZ': async () => {
    try {
      const db = getDb();
      const rows = db.prepare('SELECT id, name, phone FROM patients ORDER BY name ASC').all();
      return { ok: true, patients: rows };
    } catch (e) { log('error','dashboard:listPatientsAZ',e); return { ok:false, error:'internal' }; }
  },

  'dashboard:listMedicinesAZ': async () => {
    try {
      const db = getDb();
      const rows = db.prepare('SELECT id, name, unit_price AS mrp FROM medicines ORDER BY name ASC').all();
      return { ok: true, medicines: rows };
    } catch (e) { log('error','dashboard:listMedicinesAZ',e); return { ok:false, error:'internal' }; }
  },

  'dashboard:patientHistory': async (event, patientId) => {
    try {
      const db = getDb();
      const rows = db.prepare(`
        SELECT sii.quantity, sii.line_total, si.id AS invoice_id, si.invoice_number AS invoice_no, si.invoice_date, m.name AS medicine_name
        FROM sales_invoice_items sii
        JOIN sales_invoices si ON si.id = sii.sales_invoice_id
        JOIN medicines m ON m.id = sii.medicine_id
        WHERE si.patient_id = ?
        ORDER BY si.invoice_date DESC
      `).all(patientId);
      return { ok: true, history: rows };
    } catch (e) { log('error','dashboard:patientHistory',e); return { ok:false, error:'internal' }; }
  },

  // ----- Settings: backup / restore / update -----
  'settings:backupDb': async () => {
    try {
      const dbPath = getDbFilePath();
      const backupPath = dbPath + '.backup_' + Date.now();
      fs.copyFileSync(dbPath, backupPath);
      return { ok: true, path: backupPath };
    } catch (e) { log('error','settings:backupDb',e); return { ok:false, error: e.message }; }
  },

  'settings:restoreDb': async () => {
    try {
      const dbPath = getDbFilePath();
      const restorePath = dbPath + '.restore_' + Date.now();
      fs.copyFileSync(dbPath, restorePath);
      return { ok: true, message: 'Backup created before restore (safety copy). Replace DB manually.' };
    } catch (e) { log('error','settings:restoreDb',e); return { ok:false, error: e.message }; }
  },

  'settings:update': async (event, payload) => {
    try {
      const db = getDb();
      if (!payload || !payload.pharmacy_name || !payload.pharmacy_name.trim()) return { ok:false, error:'Invalid pharmacy name' };
      db.prepare(`INSERT INTO app_settings (key, value) VALUES ('pharmacy_name', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`).run(payload.pharmacy_name.trim());
      return { ok: true };
    } catch (e) { log('error','settings:update',e); return { ok:false, error:'internal' }; }
  },

  // ----- User Management -----
  'users:list': async () => {
    try {
      const db = getDb();
      const rows = db.prepare('SELECT id, username, role FROM users ORDER BY username ASC').all();
      return { ok: true, users: rows };
    } catch (e) { log('error','users:list',e); return { ok:false, error:'internal' }; }
  },

  'users:create': async (event, payload) => {
    try {
      const db = getDb();
      if (!payload.username || !payload.username.trim()) return { ok:false, error:'Username required' };
      if (!payload.password) return { ok:false, error:'Password required' };
      const hash = await bcrypt.hash(payload.password, 12);
      try {
        db.prepare('INSERT INTO users (username, password_hash, role, must_change_password) VALUES (?, ?, ?, 0)').run(payload.username.trim(), hash, payload.role || 'user');
      } catch (e) { return { ok:false, error: 'Username already exists' }; }
      const users = db.prepare('SELECT id, username, role FROM users ORDER BY username ASC').all();
      return { ok: true, users };
    } catch (e) { log('error','users:create',e); return { ok:false, error:'internal' }; }
  },

  'users:update': async (event, userId, payload) => {
    try {
      const db = getDb();
      if (!userId) return { ok:false, error:'Invalid user ID' };
      if (!payload.username?.trim()) return { ok:false, error:'Username required' };
      try {
        db.prepare('UPDATE users SET username = ?, role = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(payload.username.trim(), payload.role || 'user', userId);
      } catch (e) { return { ok:false, error: 'Username already exists' }; }
      const users = db.prepare('SELECT id, username, role FROM users ORDER BY username ASC').all();
      return { ok: true, users };
    } catch (e) { log('error','users:update',e); return { ok:false, error:'internal' }; }
  },

  'users:delete': async (event, userId) => {
    try {
      const db = getDb();
      db.prepare('DELETE FROM users WHERE id = ?').run(userId);
      const users = db.prepare('SELECT id, username, role FROM users ORDER BY username ASC').all();
      return { ok: true, users };
    } catch (e) { log('error','users:delete',e); return { ok:false, error:'internal' }; }
  },

  'users:resetPassword': async (event, userId, newPassword) => {
    try {
      const db = getDb();
      if (!newPassword) return { ok:false, error:'Password required' };
      const hash = await bcrypt.hash(newPassword, 12);
      db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?').run(hash, userId);
      return { ok: true };
    } catch (e) { log('error','users:resetPassword',e); return { ok:false, error:'internal' }; }
  },

  // ----- Stock / Sales -----
 "stock:listBatches": async () => {
  try {
    const db = getDb();
    const rows = db.prepare(`
      SELECT 
        sb.id,
        sb.medicine_id,
        m.name AS medicine_name,
        sb.batch_number,
        sb.expiry_date,
        sb.received_date,
        sb.quantity_available,
        sb.mrp,
        sb.purchase_price,
        sb.supplier_id,
        s.name AS supplier_name
      FROM stock_batches sb
      LEFT JOIN medicines m ON m.id = sb.medicine_id
      LEFT JOIN suppliers s ON s.id = sb.supplier_id
      ORDER BY sb.expiry_date ASC
    `).all();
    return { ok: true, batches: rows };
  } catch (e) {
    return { ok:false, error:'Failed to load stock.' };
  }
},

"stock:createBatch": async (event, payload) => {
  try {
    const db = getDb();

    const {
      medicine_id,
      batch_number,
      expiry_date,
      received_date,
      quantity_total,
      purchase_price,
      mrp,
      supplier_id
    } = payload;

    if (!medicine_id || !quantity_total) {
      return { ok:false, error:"Invalid stock payload" };
    }

    db.prepare(`
      INSERT INTO stock_batches
      (medicine_id, batch_number, expiry_date, received_date,
       quantity_available, purchase_price, mrp, supplier_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `).run(
      medicine_id,
      batch_number,
      expiry_date,
      received_date,
      quantity_total,
      purchase_price,
      mrp,
      supplier_id
    );

    const rows = db.prepare(`
      SELECT 
        sb.id,
        sb.medicine_id,
        m.name AS medicine_name,
        sb.batch_number,
        sb.expiry_date,
        sb.received_date,
        sb.quantity_available,
        sb.mrp,
        sb.purchase_price,
        sb.supplier_id,
        s.name AS supplier_name
      FROM stock_batches sb
      LEFT JOIN medicines m ON m.id = sb.medicine_id
      LEFT JOIN suppliers s ON s.id = sb.supplier_id
      ORDER BY sb.expiry_date ASC
    `).all();

    return { ok:true, batches: rows };

  } catch (e) {
    return { ok:false, error:"Failed to create stock batch" };
  }
},

"stock:checkExpiry": async () => {
  try {
    const db = getDb();

    const rows = db.prepare(`
      SELECT 
        sb.id,
        sb.medicine_id,
        m.name AS medicine_name,
        sb.batch_number,
        sb.expiry_date,
        sb.quantity_available
      FROM stock_batches sb
      LEFT JOIN medicines m ON m.id = sb.medicine_id
      ORDER BY sb.expiry_date ASC
    `).all();

    const today = new Date();
    const toDate = (d) => new Date(d);

    const expired = [];
    const exp7 = [];
    const exp30 = [];

    for (const b of rows) {
      if (!b.expiry_date) continue;

      const exp = toDate(b.expiry_date);
      const diffDays = Math.ceil((exp - today) / (1000 * 60 * 60 * 24));

      if (diffDays < 0) expired.push(b);
      else if (diffDays <= 7) exp7.push(b);
      else if (diffDays <= 30) exp30.push(b);
    }

    return {
      ok: true,
      expired,
      exp7,
      exp30
    };
  } catch (e) {
    return { ok:false, error: "expiry_check_failed" };
  }
},

  'sales:listMedicines': async () => {
    try {
      const db = getDb();
      const rows = db.prepare('SELECT id, name, unit_price AS mrp FROM medicines ORDER BY name ASC').all();
      return { ok: true, medicines: rows };
    } catch (e) { log('error','sales:listMedicines',e); return { ok:false, error:'internal' }; }
  },

  'sales:listPatients': async () => {
    try {
      const db = getDb();
      const rows = db.prepare('SELECT id, name FROM patients ORDER BY name ASC').all();
      return { ok: true, patients: rows };
    } catch (e) { log('error','sales:listPatients',e); return { ok:false, error:'internal' }; }
  },

  'sales:listInvoices': async () => {
    try {
      const db = getDb();
      const rows = db.prepare(`
        SELECT si.id, si.invoice_number, si.invoice_date, si.total_amount, si.payment_method, p.name AS patient_name
        FROM sales_invoices si
        LEFT JOIN patients p ON p.id = si.patient_id
        ORDER BY si.id DESC LIMIT 50
      `).all();
      return { ok: true, invoices: rows };
    } catch (e) { log('error','sales:listInvoices',e); return { ok:false, error:'internal' }; }
  },

  'sales:getInvoice': async (event, invoiceId) => {
    try {
      const db = getDb();
      const invoice = db.prepare('SELECT si.*, p.name AS patient_name FROM sales_invoices si LEFT JOIN patients p ON p.id = si.patient_id WHERE si.id = ?').get(invoiceId);
      if (!invoice) return { ok:false, error:'Invoice not found' };
      const items = db.prepare(`
        SELECT sii.*, m.name AS medicine_name, sb.batch_number
        FROM sales_invoice_items sii
        JOIN medicines m ON m.id = sii.medicine_id
        JOIN stock_batches sb ON sb.id = sii.batch_id
        WHERE sii.sales_invoice_id = ?
      `).all(invoiceId);
      return { ok: true, invoice, items };
    } catch (e) { log('error','sales:getInvoice',e); return { ok:false, error:'internal' }; }
  },

  'sales:createInvoice': async (event, payload) => {
    try {
      const db = getDb();
      const { invoice, items } = payload;
      if (!invoice.invoice_date || !invoice.payment_method) return { ok:false, error:'Required invoice fields missing.' };

      db.transaction(() => {
        const last = db.prepare('SELECT invoice_number FROM sales_invoices ORDER BY id DESC LIMIT 1').get();
        let nextNo = 'INV-0001';
        if (last && last.invoice_number) {
          const num = Number(String(last.invoice_number).replace('INV-','')) || 0;
          nextNo = 'INV-' + String(num + 1).padStart(4, '0');
        }

        const info = db.prepare(`INSERT INTO sales_invoices (invoice_number, patient_id, prescription_id, invoice_date, subtotal, gst_amount, total_amount, payment_method) VALUES (?, ?, ?, ?, 0, 0, 0, ?)`).run(nextNo, invoice.patient_id || null, invoice.prescription_id || null, invoice.invoice_date, invoice.payment_method);
        const invoiceId = info.lastInsertRowid;

        let subtotal = 0, gstAmount = 0;
        for (const it of items) {
          const gross = it.quantity * it.unit_price;
          const discountAmt = (gross * (it.discount || 0)) / 100;
          const net = gross - discountAmt;
          const gst = (net * (it.gst_rate || 0)) / 100;
          const lineTotal = net + gst;

          db.prepare(`INSERT INTO sales_invoice_items (sales_invoice_id, medicine_id, batch_id, quantity, unit_price, discount, gst_rate, line_total) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(invoiceId, it.medicine_id, it.batch_id, it.quantity, it.unit_price, it.discount || 0, it.gst_rate || 0, lineTotal);

          db.prepare(`UPDATE stock_batches SET quantity_available = quantity_available - ? WHERE id = ?`).run(it.quantity, it.batch_id);

          subtotal += net;
          gstAmount += gst;
        }

        const totalAmount = subtotal + gstAmount;
        db.prepare('UPDATE sales_invoices SET subtotal = ?, gst_amount = ?, total_amount = ? WHERE id = ?').run(subtotal, gstAmount, totalAmount, invoiceId);
      })();

      const rows = db.prepare(`SELECT si.id, si.invoice_number, si.invoice_date, si.total_amount, si.payment_method, p.name AS patient_name FROM sales_invoices si LEFT JOIN patients p ON p.id = si.patient_id ORDER BY si.id DESC LIMIT 50`).all();
      return { ok: true, invoices: rows, invoice: rows[0] || null };
    } catch (e) { log('error','sales:createInvoice',e); return { ok:false, error:'Failed to create invoice.' }; }
  },

  // ----- minimal system info -----
  'system:getInfo': async () => ({ platform: process.platform, arch: process.arch, hwid: getHardwareId() }),

  // ----- license verify (keeps compatibility if used elsewhere) -----
  'license:verifyLocal': async () => ({ ok: isActivated() }),
};

// safe handler registration
for (const [channel, handler] of Object.entries(IPC_HANDLERS)) {
  ipcMain.handle(channel, async (event, ...args) => {
    try {
      return await handler(event, ...args);
    } catch (err) {
      log('error', `IPC handler ${channel} error`, err && err.stack ? err.stack : String(err));
      return { ok: false, reason: 'internal_error' };
    }
  });
}

// -------------------- APP LIFECYCLE --------------------
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.on('ready', () => startApp());
  app.on('window-all-closed', async () => {
    try { await closeDb(); } catch (e) {}
    if (process.platform !== 'darwin') app.quit();
  });
  app.on('activate', () => { if (!mainWindow) createMainWindow(); });
}

app.on('before-quit', async () => { log('log','App is shutting down'); });

module.exports = { startApp, isActivated, getHardwareId };
