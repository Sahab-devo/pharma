import React, { useEffect, useState } from 'react';

export function PrescriptionsScreen() {
  const [prescriptions, setPrescriptions] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [header, setHeader] = useState(emptyHeader());
  const [items, setItems] = useState([emptyItem()]);
  const [status, setStatus] = useState('');

  useEffect(() => {
    loadLookups();
    loadPrescriptions();
  }, []);

  async function loadLookups() {
    const [pRes, dRes, mRes] = await Promise.all([
      window.pharmacyApp.listPatients(),
      window.pharmacyApp.listDoctors(),
      window.pharmacyApp.listMedicines(),
    ]);
    if (pRes.ok) setPatients(pRes.patients || []);
    if (dRes.ok) setDoctors(dRes.doctors || []);
    if (mRes.ok) setMedicines(mRes.medicines || []);
  }

  async function loadPrescriptions() {
    setStatus('Loading prescriptions...');
    const res = await window.pharmacyApp.listPrescriptions();
    if (!res.ok) {
      setStatus(res.error || 'Failed to load prescriptions.');
      return;
    }
    setPrescriptions(res.prescriptions || []);
    setStatus('');
  }

  function emptyHeader() {
    const today = new Date().toISOString().slice(0, 10);
    return {
      id: null,
      patient_id: '',
      doctor_id: '',
      prescription_date: today,
      diagnosis: '',
      notes: '',
      reference_number: '',
    };
  }

  function emptyItem() {
    return {
      id: null,
      medicine_id: '',
      dosage: '',
      duration_days: '',
      quantity_prescribed: '',
      instructions: '',
    };
  }

  function handleNew() {
    setSelectedId(null);
    setHeader(emptyHeader());
    setItems([emptyItem()]);
    setStatus('');
  }

  async function handleSelect(p) {
    setSelectedId(p.id);
    setStatus('Loading prescription...');
    const res = await window.pharmacyApp.getPrescription(p.id);
    if (!res.ok) {
      setStatus(res.error || 'Failed to load prescription.');
      return;
    }
    const h = res.prescription;
    const its = res.items || [];
    setHeader({
      id: h.id,
      patient_id: h.patient_id || '',
      doctor_id: h.doctor_id || '',
      prescription_date: h.prescription_date || '',
      diagnosis: h.diagnosis || '',
      notes: h.notes || '',
      reference_number: h.reference_number || '',
    });
    setItems(
      its.length > 0
        ? its.map((it) => ({
            id: it.id,
            medicine_id: it.medicine_id || '',
            dosage: it.dosage || '',
            duration_days: it.duration_days != null ? String(it.duration_days) : '',
            quantity_prescribed:
              it.quantity_prescribed != null ? String(it.quantity_prescribed) : '',
            instructions: it.instructions || '',
          }))
        : [emptyItem()]
    );
    setStatus('');
  }

  function handleHeaderChange(field, value) {
    setHeader((prev) => ({ ...prev, [field]: value }));
  }

  function handleItemChange(index, field, value) {
    setItems((prev) => {
      const copy = prev.slice();
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  }

  function handleAddItem() {
    setItems((prev) => [...prev, emptyItem()]);
  }

  function handleRemoveItem(index) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSave(event) {
    event.preventDefault();
    if (!header.patient_id) {
      setStatus('Please select a patient.');
      return;
    }
    if (!header.prescription_date) {
      setStatus('Prescription date is required.');
      return;
    }
    const cleanedItems = items
      .map((it) => {
        if (!it.medicine_id) return null;
        return {
          medicine_id: Number(it.medicine_id),
          dosage: it.dosage || null,
          duration_days: it.duration_days !== '' ? Number(it.duration_days) : null,
          quantity_prescribed:
            it.quantity_prescribed !== '' ? Number(it.quantity_prescribed) : null,
          instructions: it.instructions || null,
        };
      })
      .filter(Boolean);

    if (cleanedItems.length === 0) {
      setStatus('At least one medicine is required.');
      return;
    }

    const payload = {
      prescription: {
        id: header.id || null,
        patient_id: Number(header.patient_id),
        doctor_id: header.doctor_id ? Number(header.doctor_id) : null,
        prescription_date: header.prescription_date,
        diagnosis: header.diagnosis || null,
        notes: header.notes || null,
        reference_number: header.reference_number || null,
      },
      items: cleanedItems,
    };

    setStatus('Saving prescription...');
    const res = await window.pharmacyApp.savePrescription(payload);
    if (!res.ok) {
      setStatus(res.error || 'Failed to save prescription.');
      return;
    }
    setPrescriptions(res.prescriptions || []);
    if (res.prescription) {
      setHeader((prev) => ({ ...prev, id: res.prescription.id }));
      setSelectedId(res.prescription.id);
    }
    setStatus('Prescription saved.');
  }

  return (
    <div style={styles.container}>
      <div style={styles.listPane}>
        <div style={styles.listHeader}>
          <h2 style={styles.heading}>Prescriptions</h2>
          <button style={styles.secondaryButton} onClick={handleNew}>
            New
          </button>
        </div>
        <div style={styles.list}>
          {prescriptions.length === 0 && (
            <div style={styles.empty}>No prescriptions yet.</div>
          )}
          {prescriptions.map((p) => (
            <button
              key={p.id}
              style={{
                ...styles.listItem,
                backgroundColor: selectedId === p.id ? '#e0f2fe' : '#ffffff',
              }}
              onClick={() => handleSelect(p)}
            >
              <div style={styles.listItemTitle}>
                {p.patient_name || 'Unknown patient'}
              </div>
              <div style={styles.listItemSubtitle}>
                <span>{p.prescription_date}</span>
                {p.doctor_name && <span>• {p.doctor_name}</span>}
              </div>
            </button>
          ))}
        </div>
      </div>
      <div style={styles.detailPane}>
        <h2 style={styles.heading}>{header.id ? 'Edit prescription' : 'New prescription'}</h2>
        <form style={styles.form} onSubmit={handleSave}>
          <div style={styles.row}>
            <label style={styles.label}>
              Patient
              <select
                style={styles.input}
                value={header.patient_id}
                onChange={(e) => handleHeaderChange('patient_id', e.target.value)}
                required
              >
                <option value="">Select patient</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label style={styles.label}>
              Doctor
              <select
                style={styles.input}
                value={header.doctor_id}
                onChange={(e) => handleHeaderChange('doctor_id', e.target.value)}
              >
                <option value="">Optional</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <label style={styles.label}>
              Date
              <input
                style={styles.input}
                type="date"
                value={header.prescription_date}
                onChange={(e) => handleHeaderChange('prescription_date', e.target.value)}
                required
              />
            </label>
          </div>
          <div style={styles.row}>
            <label style={styles.label}>
              Diagnosis
              <input
                style={styles.input}
                type="text"
                value={header.diagnosis}
                onChange={(e) => handleHeaderChange('diagnosis', e.target.value)}
              />
            </label>
            <label style={styles.label}>
              Reference no.
              <input
                style={styles.input}
                type="text"
                value={header.reference_number}
                onChange={(e) => handleHeaderChange('reference_number', e.target.value)}
              />
            </label>
          </div>
          <label style={styles.label}>
            Notes
            <textarea
              style={{ ...styles.input, minHeight: '60px', resize: 'vertical' }}
              value={header.notes}
              onChange={(e) => handleHeaderChange('notes', e.target.value)}
            />
          </label>

          <div style={styles.itemsHeaderRow}>
            <h3 style={{ margin: 0 }}>Medicines</h3>
            <button type="button" style={styles.secondaryButton} onClick={handleAddItem}>
              Add medicine
            </button>
          </div>

          <div style={styles.itemsList}>
            {items.map((item, index) => (
              <div key={index} style={styles.itemRow}>
                <div style={{ flex: 2 }}>
                  <label style={styles.label}>
                    Medicine
                    <select
                      style={styles.input}
                      value={item.medicine_id}
                      onChange={(e) => handleItemChange(index, 'medicine_id', e.target.value)}
                    >
                      <option value="">Select</option>
                      {medicines.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={styles.label}>
                    Dosage
                    <input
                      style={styles.input}
                      type="text"
                      value={item.dosage}
                      onChange={(e) => handleItemChange(index, 'dosage', e.target.value)}
                      placeholder="e.g. 1-0-1"
                    />
                  </label>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={styles.label}>
                    Duration (days)
                    <input
                      style={styles.input}
                      type="number"
                      min="0"
                      value={item.duration_days}
                      onChange={(e) =>
                        handleItemChange(index, 'duration_days', e.target.value)
                      }
                    />
                  </label>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={styles.label}>
                    Quantity
                    <input
                      style={styles.input}
                      type="number"
                      min="0"
                      value={item.quantity_prescribed}
                      onChange={(e) =>
                        handleItemChange(index, 'quantity_prescribed', e.target.value)
                      }
                    />
                  </label>
                </div>
                <div style={{ flex: 2 }}>
                  <label style={styles.label}>
                    Instructions
                    <input
                      style={styles.input}
                      type="text"
                      value={item.instructions}
                      onChange={(e) =>
                        handleItemChange(index, 'instructions', e.target.value)
                      }
                    />
                  </label>
                </div>
                {items.length > 1 && (
                  <button
                    type="button"
                    style={styles.removeButton}
                    onClick={() => handleRemoveItem(index)}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>

          <div style={styles.footerRow}>
            <button style={styles.primaryButton} type="submit">
              Save prescription
            </button>
            {status && <span style={styles.status}>{status}</span>}
          </div>
        </form>
      </div>
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    gap: '16px',
    alignItems: 'stretch',
  },
  listPane: {
    flex: '0 0 280px',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: '#ffffff',
    borderRadius: '8px',
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.08)',
    padding: '12px',
    maxHeight: '600px',
  },
  listHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px',
  },
  heading: {
    marginTop: 0,
    marginBottom: '8px',
  },
  list: {
    flex: 1,
    overflowY: 'auto',
  },
  listItem: {
    width: '100%',
    textAlign: 'left',
    border: '1px solid #e5e7eb',
    borderRadius: '6px',
    padding: '8px 10px',
    marginBottom: '6px',
    cursor: 'pointer',
  },
  listItemTitle: {
    fontSize: '14px',
    fontWeight: 500,
  },
  listItemSubtitle: {
    marginTop: '2px',
    display: 'flex',
    gap: '6px',
    fontSize: '12px',
    color: '#6b7280',
  },
  empty: {
    fontSize: '13px',
    color: '#6b7280',
  },
  detailPane: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: '8px',
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.08)',
    padding: '16px 20px',
    maxHeight: '600px',
    overflowY: 'auto',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  row: {
    display: 'flex',
    gap: '10px',
  },
  label: {
    flex: 1,
    fontSize: '13px',
    color: '#374151',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  input: {
    padding: '6px 8px',
    borderRadius: '6px',
    border: '1px solid #cbd2e1',
    fontSize: '13px',
    outline: 'none',
  },
  itemsHeaderRow: {
    marginTop: '8px',
    marginBottom: '4px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  itemRow: {
    display: 'flex',
    gap: '8px',
    alignItems: 'flex-end',
    padding: '8px',
    borderRadius: '6px',
    border: '1px solid #e5e7eb',
    backgroundColor: '#f9fafb',
  },
  primaryButton: {
    padding: '8px 12px',
    borderRadius: '6px',
    border: 'none',
    backgroundColor: '#1a4d8f',
    color: '#ffffff',
    fontSize: '14px',
    fontWeight: 500,
    cursor: 'pointer',
  },
  secondaryButton: {
    padding: '6px 10px',
    borderRadius: '6px',
    border: '1px solid #1a4d8f',
    backgroundColor: '#ffffff',
    color: '#1a4d8f',
    fontSize: '13px',
    cursor: 'pointer',
  },
  removeButton: {
    border: 'none',
    backgroundColor: '#fee2e2',
    color: '#b91c1c',
    borderRadius: '999px',
    width: '24px',
    height: '24px',
    cursor: 'pointer',
    fontSize: '16px',
    alignSelf: 'center',
  },
  footerRow: {
    marginTop: '8px',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  status: {
    fontSize: '13px',
    color: '#6b7280',
  },
};