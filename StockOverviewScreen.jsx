import React, { useEffect, useMemo, useState } from 'react';

export function StockOverviewScreen() {
  const [batches, setBatches] = useState([]);
  const [status, setStatus] = useState('');
  const [medicines, setMedicines] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [form, setForm] = useState(emptyForm());

  useEffect(() => {
    loadBatches();
    loadLookups();
  }, []);

  async function loadBatches() {
    setStatus('Loading stock...');
    const result = await window.pharmacyApp.listStockBatches();
    if (!result.ok) {
      setStatus(result.error || 'Failed to load stock.');
      return;
    }
    setBatches(result.batches || []);
    setStatus('');
  }

  async function loadLookups() {
    const [mResult, sResult] = await Promise.all([
      window.pharmacyApp.listMedicines(),
      window.pharmacyApp.listSuppliers(),
    ]);
    if (mResult.ok) setMedicines(mResult.medicines || []);
    if (sResult.ok) setSuppliers(sResult.suppliers || []);
  }

  const today = useMemo(() => new Date(), []);
  const nearExpiryThreshold = useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 3); // 3 months ahead
    return d;
  }, []);

  function parseDate(value) {
    if (!value) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function getRowStatus(batch) {
    const expiry = parseDate(batch.expiry_date);
    if (!expiry) return 'normal';
    if (expiry < today) return 'expired';
    if (expiry <= nearExpiryThreshold) return 'near';
    return 'normal';
  }

  function formatDate(value) {
    const d = parseDate(value);
    if (!d) return '';
    return d.toLocaleDateString();
  }

  function emptyForm() {
    return {
      medicine_id: '',
      batch_number: '',
      expiry_date: '',
      quantity_total: '',
      purchase_price: '',
      mrp: '',
      supplier_id: '',
      received_date: '',
    };
  }

  function handleFormChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleReceiveStock(event) {
    event.preventDefault();
    if (!form.medicine_id) {
      setStatus('Please select a medicine.');
      return;
    }
    const qty = Number(form.quantity_total);
    if (!qty || qty <= 0) {
      setStatus('Quantity must be greater than zero.');
      return;
    }
    const payload = {
      medicine_id: Number(form.medicine_id),
      batch_number: form.batch_number || null,
      expiry_date: form.expiry_date || null,
      quantity_total: qty,
      purchase_price: form.purchase_price !== '' ? Number(form.purchase_price) : null,
      mrp: form.mrp !== '' ? Number(form.mrp) : null,
      supplier_id: form.supplier_id ? Number(form.supplier_id) : null,
      received_date: form.received_date || null,
    };
    setStatus('Saving stock batch...');
    const result = await window.pharmacyApp.createStockBatch(payload);
    if (!result.ok) {
      setStatus(result.error || 'Failed to create stock batch.');
      return;
    }
    setBatches(result.batches || []);
    setForm(emptyForm());
    setStatus('Stock batch added.');
  }

  return (
    <div style={styles.container}>
      <div style={styles.topRow}>
        <div style={styles.leftPane}>
          <div style={styles.headerRow}>
            <h2 style={styles.heading}>Stock overview</h2>
            <button style={styles.secondaryButton} onClick={loadBatches}>
              Refresh
            </button>
          </div>
          <p style={styles.hint}>
            Batches are sorted by expiry. Near-expiry (within 3 months) and expired batches are highlighted.
          </p>
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Medicine</th>
                  <th style={styles.th}>Batch</th>
                  <th style={styles.th}>Expiry</th>
                  <th style={styles.th}>Qty available</th>
                  <th style={styles.th}>MRP</th>
                  <th style={styles.th}>Supplier</th>
                  <th style={styles.th}>Received</th>
                </tr>
              </thead>
              <tbody>
                {batches.length === 0 && (
                  <tr>
                    <td style={styles.emptyCell} colSpan={7}>
                      No stock batches recorded yet.
                    </td>
                  </tr>
                )}
                {batches.map((b) => {
                  const rowStatus = getRowStatus(b);
                  let rowStyle = styles.trNormal;
                  if (rowStatus === 'near') rowStyle = styles.trNear;
                  if (rowStatus === 'expired') rowStyle = styles.trExpired;
                  return (
                    <tr key={b.id} style={rowStyle}>
                      <td style={styles.td}>{b.medicine_name || '(unknown)'}</td>
                      <td style={styles.td}>{b.batch_number || '-'}</td>
                      <td style={styles.td}>{formatDate(b.expiry_date)}</td>
                      <td style={styles.td}>{b.quantity_available}</td>
                      <td style={styles.td}>{b.mrp != null ? b.mrp.toFixed(2) : ''}</td>
                      <td style={styles.td}>{b.supplier_name || ''}</td>
                      <td style={styles.td}>{formatDate(b.received_date)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        <div style={styles.rightPane}>
          <h3 style={{ marginTop: 0 }}>Receive stock</h3>
          <form style={styles.form} onSubmit={handleReceiveStock}>
            <label style={styles.label}>
              Medicine
              <select
                style={styles.input}
                value={form.medicine_id}
                onChange={(e) => handleFormChange('medicine_id', e.target.value)}
                required
              >
                <option value="">Select medicine</option>
                {medicines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            <label style={styles.label}>
              Supplier
              <select
                style={styles.input}
                value={form.supplier_id}
                onChange={(e) => handleFormChange('supplier_id', e.target.value)}
              >
                <option value="">Optional</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label style={styles.label}>
              Batch number
              <input
                style={styles.input}
                type="text"
                value={form.batch_number}
                onChange={(e) => handleFormChange('batch_number', e.target.value)}
              />
            </label>
            <div style={styles.row}>
              <label style={styles.label}>
                Expiry date
                <input
                  style={styles.input}
                  type="date"
                  value={form.expiry_date}
                  onChange={(e) => handleFormChange('expiry_date', e.target.value)}
                />
              </label>
              <label style={styles.label}>
                Received date
                <input
                  style={styles.input}
                  type="date"
                  value={form.received_date}
                  onChange={(e) => handleFormChange('received_date', e.target.value)}
                />
              </label>
            </div>
            <div style={styles.row}>
              <label style={styles.label}>
                Quantity
                <input
                  style={styles.input}
                  type="number"
                  min="1"
                  value={form.quantity_total}
                  onChange={(e) => handleFormChange('quantity_total', e.target.value)}
                  required
                />
              </label>
              <label style={styles.label}>
                Purchase price
                <input
                  style={styles.input}
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.purchase_price}
                  onChange={(e) => handleFormChange('purchase_price', e.target.value)}
                />
              </label>
            </div>
            <label style={styles.label}>
              MRP
              <input
                style={styles.input}
                type="number"
                min="0"
                step="0.01"
                value={form.mrp}
                onChange={(e) => handleFormChange('mrp', e.target.value)}
              />
            </label>
            <button style={styles.primaryButton} type="submit">
              Add stock
            </button>
          </form>
        </div>
      </div>
      {status && <div style={styles.status}>{status}</div>}
    </div>
  );
}

const styles = {
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: '8px',
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.08)',
    padding: '16px 20px',
  },
  headerRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px',
  },
  heading: {
    margin: 0,
  },
  hint: {
    marginTop: 0,
    marginBottom: '8px',
    fontSize: '13px',
    color: '#6b7280',
  },
  tableWrapper: {
    overflowX: 'auto',
    maxHeight: '420px',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '13px',
  },
  th: {
    textAlign: 'left',
    padding: '8px',
    borderBottom: '1px solid #e5e7eb',
    position: 'sticky',
    top: 0,
    backgroundColor: '#f9fafb',
    zIndex: 1,
  },
  td: {
    padding: '6px 8px',
    borderBottom: '1px solid #f3f4f6',
  },
  trNormal: {},
  trNear: {
    backgroundColor: '#fff7ed',
  },
  trExpired: {
    backgroundColor: '#fee2e2',
  },
  emptyCell: {
    padding: '10px',
    textAlign: 'center',
    color: '#6b7280',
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
  status: {
    marginTop: '8px',
    fontSize: '13px',
    color: '#6b7280',
  },
};