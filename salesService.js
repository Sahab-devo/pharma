const { getDb } = require('../db/connection');

function generateInvoiceNumber() {
  const db = getDb();
  const today = new Date();
  const datePart = today.toISOString().slice(0, 10).replace(/-/g, '');
  const row = db
    .prepare(
      'SELECT COUNT(*) as count FROM sales_invoices WHERE invoice_date LIKE ?'
    )
    .get(`${today.toISOString().slice(0, 10)}%`);
  const seq = (row.count || 0) + 1;
  return `INV-${datePart}-${String(seq).padStart(4, '0')}`;
}

function createInvoice(payload) {
  const db = getDb();
  const { invoice, items } = payload;
  if (!invoice.invoice_date) {
    throw new Error('Invoice date is required');
  }
  if (!invoice.payment_method) {
    throw new Error('Payment method is required');
  }
  if (!items || items.length === 0) {
    throw new Error('At least one item is required');
  }

  const tx = db.transaction(() => {
    // Validate and compute totals
    let subtotal = 0;
    let gstAmount = 0;

    const preparedItems = items.map((item) => {
      if (!item.medicine_id || !item.batch_id) {
        throw new Error('Medicine and batch are required for each item');
      }
      const quantity = Number(item.quantity || 0);
      if (!quantity || quantity <= 0) {
        throw new Error('Quantity must be greater than zero');
      }
      const unitPrice = Number(item.unit_price || 0);
      const discount = item.discount != null ? Number(item.discount) : 0;
      const gstRate = item.gst_rate != null ? Number(item.gst_rate) : 0;

      const gross = unitPrice * quantity;
      const discountAmount = (gross * discount) / 100;
      const net = gross - discountAmount;
      const itemGst = (net * gstRate) / 100;

      subtotal += net;
      gstAmount += itemGst;

      return {
        medicine_id: item.medicine_id,
        batch_id: item.batch_id,
        quantity,
        unit_price: unitPrice,
        discount,
        gst_rate: gstRate,
        line_total: net + itemGst,
      };
    });

    const totalAmount = subtotal + gstAmount;

    const invoiceNumber = generateInvoiceNumber();
    const now = new Date().toISOString();

    const insertInvoiceStmt = db.prepare(`
      INSERT INTO sales_invoices (
        invoice_number,
        patient_id,
        prescription_id,
        invoice_date,
        subtotal,
        gst_amount,
        total_amount,
        payment_method,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const info = insertInvoiceStmt.run(
      invoiceNumber,
      invoice.patient_id || null,
      invoice.prescription_id || null,
      invoice.invoice_date,
      subtotal,
      gstAmount,
      totalAmount,
      invoice.payment_method,
      now,
      now
    );

    const invoiceId = info.lastInsertRowid;

    const updateStockStmt = db.prepare(
      `
      UPDATE stock_batches
      SET quantity_available = quantity_available - ?
      WHERE id = ? AND quantity_available >= ?
    `
    );

    const insertItemStmt = db.prepare(`
      INSERT INTO sales_invoice_items (
        sales_invoice_id,
        medicine_id,
        batch_id,
        quantity,
        unit_price,
        discount,
        gst_rate,
        line_total
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of preparedItems) {
      // Reduce stock
      const res = updateStockStmt.run(
        item.quantity,
        item.batch_id,
        item.quantity
      );
      if (res.changes === 0) {
        throw new Error('Insufficient stock for one of the items');
      }

      insertItemStmt.run(
        invoiceId,
        item.medicine_id,
        item.batch_id,
        item.quantity,
        item.unit_price,
        item.discount,
        item.gst_rate,
        item.line_total
      );
    }

    return invoiceId;
  });

  const id = tx();
  return getInvoiceWithItems(id);
}

function listInvoices(limit = 200) {
  const db = getDb();
  const stmt = db.prepare(`
    SELECT
      si.id,
      si.invoice_number,
      si.invoice_date,
      si.patient_id,
      p.name AS patient_name,
      si.total_amount,
      si.payment_method
    FROM sales_invoices si
    LEFT JOIN patients p ON p.id = si.patient_id
    ORDER BY datetime(si.invoice_date) DESC, si.id DESC
    LIMIT ?
  `);
  return stmt.all(limit);
}

function getInvoiceWithItems(id) {
  const db = getDb();
  const headerStmt = db.prepare(`
    SELECT
      si.id,
      si.invoice_number,
      si.invoice_date,
      si.patient_id,
      p.name AS patient_name,
      si.prescription_id,
      si.subtotal,
      si.gst_amount,
      si.total_amount,
      si.payment_method
    FROM sales_invoices si
    LEFT JOIN patients p ON p.id = si.patient_id
    WHERE si.id = ?
  `);
  const header = headerStmt.get(id);
  if (!header) {
    return null;
  }
  const itemsStmt = db.prepare(`
    SELECT
      sii.id,
      sii.medicine_id,
      m.name AS medicine_name,
      sii.batch_id,
      sb.batch_number,
      sii.quantity,
      sii.unit_price,
      sii.discount,
      sii.gst_rate,
      sii.line_total
    FROM sales_invoice_items sii
    LEFT JOIN medicines m ON m.id = sii.medicine_id
    LEFT JOIN stock_batches sb ON sb.id = sii.batch_id
    WHERE sii.sales_invoice_id = ?
    ORDER BY sii.id ASC
  `);
  const items = itemsStmt.all(id);
  return { invoice: header, items };
}

module.exports = {
  createInvoice,
  listInvoices,
  getInvoiceWithItems,
};