const { getDb } = require('../db/connection');

function getSalesSummary(fromDate, toDate) {
  const db = getDb();
  const summaryStmt = db.prepare(`
    SELECT
      COUNT(*) as invoice_count,
      COALESCE(SUM(total_amount), 0) as total_sales,
      COALESCE(SUM(gst_amount), 0) as total_gst
    FROM sales_invoices
    WHERE invoice_date BETWEEN ? AND ?
  `);
  const summary = summaryStmt.get(fromDate, toDate);

  const byPaymentStmt = db.prepare(`
    SELECT
      payment_method,
      COUNT(*) as count,
      COALESCE(SUM(total_amount), 0) as total
    FROM sales_invoices
    WHERE invoice_date BETWEEN ? AND ?
    GROUP BY payment_method
  `);
  const byPayment = byPaymentStmt.all(fromDate, toDate);

  return { summary, byPayment };
}

function getTopMedicines(fromDate, toDate, limit = 20) {
  const db = getDb();
  const stmt = db.prepare(`
    SELECT
      m.name AS medicine_name,
      SUM(sii.quantity) AS total_qty,
      COALESCE(SUM(sii.line_total), 0) AS total_sales
    FROM sales_invoice_items sii
    JOIN sales_invoices si ON si.id = sii.sales_invoice_id
    JOIN medicines m ON m.id = sii.medicine_id
    WHERE si.invoice_date BETWEEN ? AND ?
    GROUP BY sii.medicine_id
    ORDER BY total_qty DESC
    LIMIT ?
  `);
  return stmt.all(fromDate, toDate, limit);
}

function getStockByMedicine() {
  const db = getDb();
  const stmt = db.prepare(`
    SELECT
      m.name AS medicine_name,
      COALESCE(SUM(sb.quantity_available), 0) AS qty_available
    FROM stock_batches sb
    JOIN medicines m ON m.id = sb.medicine_id
    GROUP BY sb.medicine_id
    ORDER BY m.name
  `);
  return stmt.all();
}

function getNearExpiryStock(cutoffDate) {
  const db = getDb();
  const stmt = db.prepare(`
    SELECT
      m.name AS medicine_name,
      sb.batch_number,
      sb.expiry_date,
      sb.quantity_available
    FROM stock_batches sb
    JOIN medicines m ON m.id = sb.medicine_id
    WHERE sb.quantity_available > 0
      AND sb.expiry_date IS NOT NULL
      AND sb.expiry_date <= ?
    ORDER BY sb.expiry_date ASC, m.name ASC
  `);
  return stmt.all(cutoffDate);
}

module.exports = {
  getSalesSummary,
  getTopMedicines,
  getStockByMedicine,
  getNearExpiryStock,
};