const { getDb } = require('../db/connection');

function listPrescriptions() {
  const db = getDb();
  const stmt = db.prepare(`
    SELECT
      p.id,
      p.patient_id,
      pat.name AS patient_name,
      p.doctor_id,
      d.name AS doctor_name,
      p.prescription_date,
      p.diagnosis,
      p.reference_number,
      p.created_at,
      p.updated_at
    FROM prescriptions p
    LEFT JOIN patients pat ON pat.id = p.patient_id
    LEFT JOIN doctors d ON d.id = p.doctor_id
    ORDER BY datetime(p.prescription_date) DESC, p.id DESC
    LIMIT 200
  `);
  return stmt.all();
}

function getPrescriptionWithItems(id) {
  const db = getDb();
  const headerStmt = db.prepare(`
    SELECT
      p.id,
      p.patient_id,
      p.doctor_id,
      p.prescription_date,
      p.diagnosis,
      p.notes,
      p.reference_number
    FROM prescriptions p
    WHERE p.id = ?
  `);
  const header = headerStmt.get(id);
  if (!header) {
    return null;
  }
  const itemsStmt = db.prepare(`
    SELECT
      pi.id,
      pi.medicine_id,
      m.name AS medicine_name,
      pi.dosage,
      pi.duration_days,
      pi.quantity_prescribed,
      pi.instructions
    FROM prescription_items pi
    LEFT JOIN medicines m ON m.id = pi.medicine_id
    WHERE pi.prescription_id = ?
    ORDER BY pi.id ASC
  `);
  const items = itemsStmt.all(id);
  return { prescription: header, items };
}

function savePrescription(payload) {
  const db = getDb();
  const { prescription, items } = payload;
  if (!prescription.patient_id) {
    throw new Error('patient_id is required');
  }
  if (!prescription.prescription_date) {
    throw new Error('prescription_date is required');
  }
  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    let prescriptionId = prescription.id || null;

    if (prescriptionId) {
      const updateStmt = db.prepare(`
        UPDATE prescriptions
        SET patient_id = ?, doctor_id = ?, prescription_date = ?, diagnosis = ?, notes = ?, reference_number = ?, updated_at = ?
        WHERE id = ?
      `);
      updateStmt.run(
        prescription.patient_id,
        prescription.doctor_id || null,
        prescription.prescription_date,
        prescription.diagnosis || null,
        prescription.notes || null,
        prescription.reference_number || null,
        now,
        prescriptionId
      );
      const deleteItemsStmt = db.prepare('DELETE FROM prescription_items WHERE prescription_id = ?');
      deleteItemsStmt.run(prescriptionId);
    } else {
      const insertStmt = db.prepare(`
        INSERT INTO prescriptions (patient_id, doctor_id, prescription_date, diagnosis, notes, reference_number, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const info = insertStmt.run(
        prescription.patient_id,
        prescription.doctor_id || null,
        prescription.prescription_date,
        prescription.diagnosis || null,
        prescription.notes || null,
        prescription.reference_number || null,
        now,
        now
      );
      prescriptionId = info.lastInsertRowid;
    }

    const insertItemStmt = db.prepare(`
      INSERT INTO prescription_items (prescription_id, medicine_id, dosage, duration_days, quantity_prescribed, instructions)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const insertMany = db.transaction((itemsList) => {
      for (const item of itemsList) {
        if (!item.medicine_id) {
          continue;
        }
        insertItemStmt.run(
          prescriptionId,
          item.medicine_id,
          item.dosage || null,
          item.duration_days != null ? item.duration_days : null,
          item.quantity_prescribed != null ? item.quantity_prescribed : null,
          item.instructions || null
        );
      }
    });

    insertMany(items || []);

    return prescriptionId;
  });

  const id = tx();
  return getPrescriptionWithItems(id);
}

module.exports = {
  listPrescriptions,
  getPrescriptionWithItems,
  savePrescription,
};