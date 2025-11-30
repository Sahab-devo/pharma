const { getDb } = require('../db/connection');

function listPatients() {
  const db = getDb();
  const stmt = db.prepare(`
    SELECT id, name, date_of_birth, gender, phone, address, allergies, notes, created_at, updated_at
    FROM patients
    ORDER BY created_at DESC
  `);
  return stmt.all();
}

function upsertPatient(patient) {
  const db = getDb();
  const now = new Date().toISOString();
  if (patient.id) {
    const stmt = db.prepare(`
      UPDATE patients
      SET name = ?, date_of_birth = ?, gender = ?, phone = ?, address = ?, allergies = ?, notes = ?, updated_at = ?
      WHERE id = ?
    `);
    stmt.run(
      patient.name,
      patient.date_of_birth || null,
      patient.gender || null,
      patient.phone || null,
      patient.address || null,
      patient.allergies || null,
      patient.notes || null,
      now,
      patient.id
    );
    return { ...patient, updated_at: now };
  }
  const stmt = db.prepare(`
    INSERT INTO patients (name, date_of_birth, gender, phone, address, allergies, notes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const info = stmt.run(
    patient.name,
    patient.date_of_birth || null,
    patient.gender || null,
    patient.phone || null,
    patient.address || null,
    patient.allergies || null,
    patient.notes || null,
    now,
    now
  );
  return { ...patient, id: info.lastInsertRowid, created_at: now, updated_at: now };
}

function listDoctors() {
  const db = getDb();
  const stmt = db.prepare(`
    SELECT id, name, registration_number, specialization, phone, clinic_address, created_at, updated_at
    FROM doctors
    ORDER BY name ASC
  `);
  return stmt.all();
}

function upsertDoctor(doctor) {
  const db = getDb();
  const now = new Date().toISOString();
  if (doctor.id) {
    const stmt = db.prepare(`
      UPDATE doctors
      SET name = ?, registration_number = ?, specialization = ?, phone = ?, clinic_address = ?, updated_at = ?
      WHERE id = ?
    `);
    stmt.run(
      doctor.name,
      doctor.registration_number || null,
      doctor.specialization || null,
      doctor.phone || null,
      doctor.clinic_address || null,
      now,
      doctor.id
    );
    return { ...doctor, updated_at: now };
  }
  const stmt = db.prepare(`
    INSERT INTO doctors (name, registration_number, specialization, phone, clinic_address, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const info = stmt.run(
    doctor.name,
    doctor.registration_number || null,
    doctor.specialization || null,
    doctor.phone || null,
    doctor.clinic_address || null,
    now,
    now
  );
  return { ...doctor, id: info.lastInsertRowid, created_at: now, updated_at: now };
}

function listMedicines() {
  const db = getDb();
  const stmt = db.prepare(`
    SELECT id, name, generic_name, manufacturer, is_controlled_substance, hsn_code, gst_rate, created_at, updated_at
    FROM medicines
    ORDER BY name ASC
  `);
  return stmt.all();
}

function upsertMedicine(medicine) {
  const db = getDb();
  const now = new Date().toISOString();
  const isControlled = medicine.is_controlled_substance ? 1 : 0;
  const gstRate = typeof medicine.gst_rate === 'number' ? medicine.gst_rate : null;

  if (medicine.id) {
    const stmt = db.prepare(`
      UPDATE medicines
      SET name = ?, generic_name = ?, manufacturer = ?, is_controlled_substance = ?, hsn_code = ?, gst_rate = ?, updated_at = ?
      WHERE id = ?
    `);
    stmt.run(
      medicine.name,
      medicine.generic_name || null,
      medicine.manufacturer || null,
      isControlled,
      medicine.hsn_code || null,
      gstRate,
      now,
      medicine.id
    );
    return { ...medicine, updated_at: now };
  }

  const stmt = db.prepare(`
    INSERT INTO medicines (name, generic_name, manufacturer, is_controlled_substance, hsn_code, gst_rate, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const info = stmt.run(
    medicine.name,
    medicine.generic_name || null,
    medicine.manufacturer || null,
    isControlled,
    medicine.hsn_code || null,
    gstRate,
    now,
    now
  );
  return { ...medicine, id: info.lastInsertRowid, created_at: now, updated_at: now };
}

module.exports = {
  listPatients,
  upsertPatient,
  listDoctors,
  upsertDoctor,
  listMedicines,
  upsertMedicine,
};