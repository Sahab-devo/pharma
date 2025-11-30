const { getDb } = require('../db/connection');

function listSuppliers() {
  const db = getDb();
  const stmt = db.prepare(`
    SELECT id, name, contact_person, phone, email, address, gstin, created_at, updated_at
    FROM suppliers
    ORDER BY name ASC
  `);
  return stmt.all();
}

function upsertSupplier(supplier) {
  const db = getDb();
  const now = new Date().toISOString();
  if (supplier.id) {
    const stmt = db.prepare(`
      UPDATE suppliers
      SET name = ?, contact_person = ?, phone = ?, email = ?, address = ?, gstin = ?, updated_at = ?
      WHERE id = ?
    `);
    stmt.run(
      supplier.name,
      supplier.contact_person || null,
      supplier.phone || null,
      supplier.email || null,
      supplier.address || null,
      supplier.gstin || null,
      now,
      supplier.id
    );
    return { ...supplier, updated_at: now };
  }
  const stmt = db.prepare(`
    INSERT INTO suppliers (name, contact_person, phone, email, address, gstin, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const info = stmt.run(
    supplier.name,
    supplier.contact_person || null,
    supplier.phone || null,
    supplier.email || null,
    supplier.address || null,
    supplier.gstin || null,
    now,
    now
  );
  return { ...supplier, id: info.lastInsertRowid, created_at: now, updated_at: now };
}

function listStockBatches() {
  const db = getDb();
  const stmt = db.prepare(`
    SELECT
      sb.id,
      sb.medicine_id,
      m.name AS medicine_name,
      sb.batch_number,
      sb.expiry_date,
      sb.quantity_total,
      sb.quantity_available,
      sb.purchase_price,
      sb.mrp,
      sb.supplier_id,
      s.name AS supplier_name,
      sb.received_date,
      sb.created_at,
      sb.updated_at
    FROM stock_batches sb
    LEFT JOIN medicines m ON m.id = sb.medicine_id
    LEFT JOIN suppliers s ON s.id = sb.supplier_id
    ORDER BY sb.expiry_date ASC, m.name ASC
  `);
  return stmt.all();
}

function createStockBatch(batch) {
  const db = getDb();
  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO stock_batches (
      medicine_id,
      batch_number,
      expiry_date,
      quantity_total,
      quantity_available,
      purchase_price,
      mrp,
      supplier_id,
      received_date,
      created_at,
      updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const info = stmt.run(
    batch.medicine_id,
    batch.batch_number || null,
    batch.expiry_date || null,
    batch.quantity_total || 0,
    batch.quantity_available || 0,
    batch.purchase_price != null ? batch.purchase_price : null,
    batch.mrp != null ? batch.mrp : null,
    batch.supplier_id || null,
    batch.received_date || null,
    now,
    now
  );
  return { ...batch, id: info.lastInsertRowid, created_at: now, updated_at: now };
}

module.exports = {
  listSuppliers,
  upsertSupplier,
  listStockBatches,
  createStockBatch,
};