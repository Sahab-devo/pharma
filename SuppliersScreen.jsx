// NEW FILE: src/renderer/screens/SuppliersScreen.jsx
import React, { useEffect, useState } from 'react';
// Assuming you will need a SuppliersScreen.css for styling later, but 
// using inline styles for now to match your other screens until full CSS refactoring.

export function SuppliersScreen() {
  const [suppliers, setSuppliers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [status, setStatus] = useState('');

  useEffect(() => {
    loadSuppliers();
  }, []);

  async function loadSuppliers() {
    setStatus('Loading suppliers...');
    // Assumes IPC call window.pharmacyApp.listSuppliers() is defined in preload.js/main.js
    const result = await window.pharmacyApp.listSuppliers(); 
    if (!result.ok) {
      setStatus(result.error || 'Failed to load suppliers.');
      return;
    }
    setSuppliers(result.suppliers || []);
    setStatus('');
  }

  function emptyForm() {
    return {
      id: null,
      name: '',
      gstin: '', // GSTIN for tax compliance
      phone: '',
      address: '',
    };
  }

  function handleSelect(supplier) {
    setSelected(supplier);
    setForm({
      id: supplier.id,
      name: supplier.name || '',
      gstin: supplier.gstin || '',
      phone: supplier.phone || '',
      address: supplier.address || '',
    });
  }

  function handleNew() {
    setSelected(null);
    setForm(emptyForm());
  }

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value })); 
  }

  async function handleSave(event) {
    event.preventDefault();
    if (!form.name.trim()) {
      setStatus('Supplier name is required.');
      return;
    }
    setStatus('Saving...');
    // Assumes IPC call window.pharmacyApp.saveSupplier(payload) is defined in preload.js/main.js
    const result = await window.pharmacyApp.saveSupplier({
      ...form,
      name: form.name.trim(),
    });
    if (!result.ok) {
      setStatus(result.error || 'Failed to save supplier.');
      return;
    }
    setSuppliers(result.suppliers || []);
    setStatus('Saved.');
  }

  // --- Reusing inline styles for now, as planned ---
  const styles = {
    container: { display: 'flex', gap: '16px', alignItems: 'stretch' },
    listPane: { flex: '0 0 260px', display: 'flex', flexDirection: 'column', backgroundColor: '#ffffff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.08)', padding: '12px', maxHeight: '520px', },
    listHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', },
    list: { flex: 1, overflowY: 'auto' },
    listItem: { width: '100%', textAlign: 'left', border: '1px solid #e5e7eb', borderRadius: '6px', padding: '8px 10px', marginBottom: '6px', cursor: 'pointer', },
    listItemTitle: { fontSize: '14px', fontWeight: 500, },
    listItemSubtitle: { marginTop: '2px', display: 'flex', gap: '6px', fontSize: '12px', color: '#6b7280', alignItems: 'center', },
    empty: { fontSize: '13px', color: '#6b7280' },
    detailPane: { flex: 1, backgroundColor: '#ffffff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.08)', padding: '16px 20px', },
    heading: { marginTop: 0, marginBottom: '12px', },
    form: { display: 'flex', flexDirection: 'column', gap: '10px', },
    formRow: { display: 'flex', gap: '10px', },
    label: { flex: 1, fontSize: '13px', color: '#374151', display: 'flex', flexDirection: 'column', gap: '4px', },
    input: { padding: '6px 8px', borderRadius: '6px', border: '1px solid #cbd2e1', fontSize: '13px', outline: 'none', },
    primaryButton: { padding: '8px 12px', borderRadius: '6px', border: 'none', backgroundColor: '#1a4d8f', color: '#ffffff', fontSize: '14px', fontWeight: 500, cursor: 'pointer', },
    secondaryButton: { padding: '6px 10px', borderRadius: '6px', border: '1px solid #1a4d8f', backgroundColor: '#ffffff', color: '#1a4d8f', fontSize: '13px', cursor: 'pointer', },
    footerRow: { marginTop: '8px', display: 'flex', alignItems: 'center', gap: '12px', },
    status: { fontSize: '13px', color: '#6b7280', },
  };


  return (
    <div style={styles.container}>
      {/* List Pane */}
      <div style={styles.listPane}>
        <div style={styles.listHeader}>
          <h2 style={styles.heading}>Suppliers</h2>
          <button style={styles.secondaryButton} onClick={handleNew}>
            New
          </button>
        </div>
        <div style={styles.list}>
          {suppliers.length === 0 && <div style={styles.empty}>No suppliers yet.</div>}
          {suppliers.map((s) => (
            <button
              key={s.id}
              style={{
                ...styles.listItem,
                backgroundColor: selected && selected.id === s.id ? '#e0f2fe' : '#ffffff',
              }}
              onClick={() => handleSelect(s)}
            >
              <div style={styles.listItemTitle}>{s.name}</div>
              <div style={styles.listItemSubtitle}>
                {s.gstin && <span>GSTIN: {s.gstin}</span>}
                {s.phone && <span>• {s.phone}</span>}
              </div>
            </button>
          ))}
        </div>
      </div>
      
      {/* Detail/Form Pane */}
      <div style={styles.detailPane}>
        <h2 style={styles.heading}>{form.id ? 'Edit supplier' : 'New supplier'}</h2>
        <form style={styles.form} onSubmit={handleSave}>
          <div style={styles.formRow}>
            <label style={styles.label}>
              Name
              <input
                style={styles.input}
                type="text"
                value={form.name}
                onChange={(e) => handleChange('name', e.target.value)}
                required
              />
            </label>
            <label style={styles.label}>
              GSTIN
              <input
                style={styles.input}
                type="text"
                value={form.gstin}
                onChange={(e) => handleChange('gstin', e.target.value)}
              />
            </label>
          </div>
          <div style={styles.formRow}>
            <label style={styles.label}>
              Phone
              <input
                style={styles.input}
                type="tel"
                value={form.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
              />
            </label>
          </div>
          <label style={styles.label}>
            Address
            <textarea
              style={{ ...styles.input, minHeight: '60px', resize: 'vertical' }}
              value={form.address}
              onChange={(e) => handleChange('address', e.target.value)}
            />
          </label>
          <div style={styles.footerRow}>
            <button style={styles.primaryButton} type="submit">
              Save
            </button>
            {status && <span style={styles.status}>{status}</span>}
          </div>
        </form>
      </div>
    </div>
  );
}