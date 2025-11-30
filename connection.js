// connection.js – Ultra-Secure DB Layer (Z+ Security)
// Fully compatible with new secure main.js

const path = require('path');
const Database = require('better-sqlite3');
const fs = require('fs');
const bcrypt = require("bcryptjs");

let dbInstance = null;

// ---------------------- DB PATH ---------------------- //
function getDbFilePath() {
  const dataDir = path.join(__dirname, '..', 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  return path.join(dataDir, 'pharmacy.db');
}

// ---------------------- INIT DB ---------------------- //
function initDb() {
  if (dbInstance) return dbInstance;

  const dbPath = getDbFilePath();
  dbInstance = new Database(dbPath);

  // SAFETY + PERFORMANCE
  dbInstance.pragma('journal_mode = WAL');
  dbInstance.pragma('foreign_keys = ON');
  dbInstance.pragma('synchronous = NORMAL');

  // Initialize tables + indexes
  initializeSchema(dbInstance);
  createIndexes(dbInstance);

  // ==== AUTO MIGRATION: Add must_change_password column if missing ====
  try {
    const cols = dbInstance.prepare(`PRAGMA table_info(users)`).all();
    const hasColumn = cols.some(c => c.name === 'must_change_password');

    if (!hasColumn) {
      dbInstance.prepare(`
        ALTER TABLE users 
        ADD COLUMN must_change_password INTEGER DEFAULT 0;
      `).run();

      console.log("[DB MIGRATE] Added must_change_password column");
    }
  } catch (e) {
    console.error("[DB MIGRATE] Failed to alter users table:", e.message);
  }


  return dbInstance;
}

// ---------------------- GET DB INSTANCE ---------------------- //
function getDb() {
  if (!dbInstance) initDb();
  return dbInstance;
}

// ---------------------- CLOSE DB ---------------------- //
function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

// ---------------------- SCHEMA ---------------------- //
function initializeSchema(db) {

  // USERS
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      must_change_password INTEGER DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // PATIENTS
  db.exec(`
    CREATE TABLE IF NOT EXISTS patients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      date_of_birth TEXT,
      gender TEXT,
      phone TEXT,
      address TEXT,
      allergies TEXT,
      notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // DOCTORS
  db.exec(`
    CREATE TABLE IF NOT EXISTS doctors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      registration_number TEXT,
      specialization TEXT,
      phone TEXT,
      clinic_address TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // MEDICINES
  db.exec(`
    CREATE TABLE IF NOT EXISTS medicines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      sku TEXT,
      generic_name TEXT,
      manufacturer TEXT,
      supplier_id INTEGER,
      stock INTEGER DEFAULT 0,
      unit_price REAL DEFAULT 0,
      hsn_code TEXT,
      gst_rate REAL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
    );
  `);

  // SUPPLIERS
  db.exec(`
    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      contact_person TEXT,
      phone TEXT,
      email TEXT,
      address TEXT,
      gstin TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // STOCK BATCHES
  db.exec(`
    CREATE TABLE IF NOT EXISTS stock_batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      medicine_id INTEGER NOT NULL,
      batch_number TEXT,
      expiry_date TEXT,
      quantity_total INTEGER NOT NULL DEFAULT 0,
      quantity_available INTEGER NOT NULL DEFAULT 0,
      purchase_price REAL,
      mrp REAL,
      supplier_id INTEGER,
      received_date TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (medicine_id) REFERENCES medicines(id),
      FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
    );
  `);

  // PRESCRIPTIONS
  db.exec(`
    CREATE TABLE IF NOT EXISTS prescriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL,
      doctor_id INTEGER,
      prescription_date TEXT NOT NULL,
      diagnosis TEXT,
      notes TEXT,
      reference_number TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (patient_id) REFERENCES patients(id),
      FOREIGN KEY (doctor_id) REFERENCES doctors(id)
    );
  `);

  // PRESCRIPTION ITEMS
  db.exec(`
    CREATE TABLE IF NOT EXISTS prescription_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      prescription_id INTEGER NOT NULL,
      medicine_id INTEGER NOT NULL,
      dosage TEXT,
      duration_days INTEGER,
      quantity_prescribed INTEGER,
      instructions TEXT,
      FOREIGN KEY (prescription_id) REFERENCES prescriptions(id),
      FOREIGN KEY (medicine_id) REFERENCES medicines(id)
    );
  `);

  // SALES INVOICES
  db.exec(`
    CREATE TABLE IF NOT EXISTS sales_invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT NOT NULL UNIQUE,
      patient_id INTEGER,
      prescription_id INTEGER,
      invoice_date TEXT NOT NULL,
      subtotal REAL NOT NULL DEFAULT 0,
      gst_amount REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (patient_id) REFERENCES patients(id),
      FOREIGN KEY (prescription_id) REFERENCES prescriptions(id)
    );
  `);

  // SALES INVOICE ITEMS
  db.exec(`
    CREATE TABLE IF NOT EXISTS sales_invoice_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sales_invoice_id INTEGER NOT NULL,
      medicine_id INTEGER NOT NULL,
      batch_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      discount REAL,
      gst_rate REAL,
      line_total REAL NOT NULL,
      FOREIGN KEY (sales_invoice_id) REFERENCES sales_invoices(id),
      FOREIGN KEY (medicine_id) REFERENCES medicines(id),
      FOREIGN KEY (batch_id) REFERENCES stock_batches(id)
    );
  `);

  // SETTINGS
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);
}

// ---------------------- INDEXES ---------------------- //
function createIndexes(db) {
  db.exec(`CREATE INDEX IF NOT EXISTS idx_medicines_name ON medicines(name);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_patients_name ON patients(name);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_doctors_name ON doctors(name);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_stock_batches_mid ON stock_batches(medicine_id);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_sales_invoice_items_sid ON sales_invoice_items(sales_invoice_id);`);
}

// ---------------------- EXPORTS ---------------------- //
module.exports = {
  initDb,
  getDb,
  closeDb,
  getDbFilePath
};


