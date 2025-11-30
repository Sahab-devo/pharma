// REVISED src/renderer/screens/SalesScreen.jsx
import React, { useEffect, useState } from 'react';
import './SalesScreen.css'; // Import the new CSS file

export function SalesScreen({ settings }) {
  const [patients, setPatients] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [batches, setBatches] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [selectedInvoiceItems, setSelectedInvoiceItems] = useState([]);

  const [header, setHeader] = useState(emptyHeader());
  const [items, setItems] = useState([emptyItem()]);
  const [status, setStatus] = useState('');

  useEffect(() => {
    loadLookups();
    loadInvoices();
  }, []);

  async function loadLookups() {
    const [pRes, mRes, bRes] = await Promise.all([
      window.pharmacyApp.listPatients(),
      window.pharmacyApp.listMedicines(),
      window.pharmacyApp.listStockBatches(),
    ]);
    if (pRes.ok) setPatients(pRes.patients || []);
    if (mRes.ok) setMedicines(mRes.medicines || []);
    if (bRes.ok) setBatches(bRes.batches || []);
  }

  async function loadInvoices() {
    const res = await window.pharmacyApp.listInvoices();
    if (res.ok) setInvoices(res.invoices || []);
  }

  async function handleSelectInvoice(inv) {
    const res = await window.pharmacyApp.getInvoice(inv.id);
    if (!res.ok) {
      setStatus(res.error || 'Failed to load invoice.');
      return;
    }
    setSelectedInvoice(res.invoice);
    setSelectedInvoiceItems(res.items || []);
    setStatus('');
  }

  function handlePrintSelected() {
    if (!selectedInvoice) {
      setStatus('Select an invoice to print.');
      return;
    }
    window.print();
  }

  function emptyHeader() {
    const today = new Date().toISOString().slice(0, 10);
    return {
      patient_id: '',
      prescription_id: '',
      invoice_date: today,
      payment_method: 'cash',
    };
  }

  function emptyItem() {
    return {
      medicine_id: '',
      batch_id: '',
      quantity: '',
      unit_price: '',
      discount: '',
      gst_rate: '',
    };
  }

  function handleHeaderChange(field, value) {
    setHeader((prev) => ({ ...prev, [field]: value }));

    if (field === 'patient_id') {
      // When patient changes, clear prescription selection
      setHeader((prev) => ({ ...prev, prescription_id: '' }));
    }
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

  function getBatchesForMedicine(medicineId) {
    return batches.filter((b) => String(b.medicine_id) === String(medicineId));
  }

  function computeTotals() {
    let subtotal = 0;
    let gstAmount = 0;
    items.forEach((it) => {
      const quantity = Number(it.quantity || 0);
      const unitPrice = Number(it.unit_price || 0);
      const discount = it.discount !== '' ? Number(it.discount || 0) : 0;
      const gstRate = it.gst_rate !== '' ? Number(it.gst_rate || 0) : 0;
      if (!quantity || !unitPrice) return;
      const gross = quantity * unitPrice;
      const discountAmount = (gross * discount) / 100;
      const net = gross - discountAmount;
      const itemGst = (net * gstRate) / 100;
      subtotal += net;
      gstAmount += itemGst;
    });
    return { subtotal, gstAmount, total: subtotal + gstAmount };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!header.invoice_date) {
      setStatus('Invoice date is required.');
      return;
    }
    if (!header.payment_method) {
      setStatus('Payment method is required.');
      return;
    }

    const cleanedItems = items.map((it) => {
      if (!it.medicine_id || !it.batch_id) return null;
      const quantity = Number(it.quantity || 0);
      const unitPrice = Number(it.unit_price || 0);
      if (!quantity || quantity <= 0 || !unitPrice || unitPrice <= 0) {
        return null;
      }
      return {
        medicine_id: Number(it.medicine_id),
        batch_id: Number(it.batch_id),
        quantity,
        unit_price: unitPrice,
        discount: it.discount !== '' ? Number(it.discount || 0) : 0,
        gst_rate: it.gst_rate !== '' ? Number(it.gst_rate || 0) : 0,
      };
    }).filter(Boolean);

    if (cleanedItems.length === 0) {
      setStatus('At least one valid line item is required.');
      return;
    }

    // Stock check (optional but recommended)
    const stockCheckFailed = cleanedItems.some(item => {
        const batch = batches.find(b => b.id === item.batch_id);
        return batch && item.quantity > batch.quantity_available;
    });

    if (stockCheckFailed) {
        setStatus('Stock check failed: quantity exceeds available stock in one or more batches.');
        return;
    }


    const payload = {
      invoice: {
        invoice_date: header.invoice_date,
        payment_method: header.payment_method,
        patient_id: header.patient_id ? Number(header.patient_id) : null,
        prescription_id: header.prescription_id ? Number(header.prescription_id) : null,
      },
      items: cleanedItems,
    };

    setStatus('Creating invoice...');
    const res = await window.pharmacyApp.createInvoice(payload);
    if (!res.ok) {
      setStatus(res.error || 'Failed to create invoice.');
      return;
    }
    setInvoices(res.invoices || []);
    setHeader(emptyHeader());
    setItems([emptyItem()]);
    setStatus(`Invoice ${res.invoice.invoice_number} created.`);
    // Refresh batches to reflect reduced stock
    const bRes = await window.pharmacyApp.listStockBatches();
    if (bRes.ok) setBatches(bRes.batches || []);
  }

  const totals = computeTotals();

  return (
    <div className="sales-container">
      <div className="sales-left-pane">
        <h2 className="sales-heading">New sale</h2>
        <form className="sales-form" onSubmit={handleSubmit}>
          <div className="sales-row">
            <label className="sales-label">
              Patient
              <select
                className="sales-input"
                value={header.patient_id}
                onChange={(e) => handleHeaderChange('patient_id', e.target.value)}
              >
                <option value="">Walk-in</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="sales-label">
              Date
              <input
                className="sales-input"
                type="date"
                value={header.invoice_date}
                onChange={(e) => handleHeaderChange('invoice_date', e.target.value)}
                required
              />
            </label>
            <label className="sales-label">
              Payment
              <select
                className="sales-input"
                value={header.payment_method}
                onChange={(e) => handleHeaderChange('payment_method', e.target.value)}
                required
              >
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="other">Other</option>
              </select>
            </label>
          </div>

          <div className="sales-items-header-row">
            <h3 style={{ margin: 0 }}>Items</h3>
            <button type="button" className="sales-secondary-btn" onClick={handleAddItem}>
              Add item
            </button>
          </div>

          <div className="sales-items-list">
            {items.map((it, index) => {
              const medicineBatches = getBatchesForMedicine(it.medicine_id);
              const selectedMedicine = medicines.find(
                (m) => String(m.id) === String(it.medicine_id)
              );
              return (
                <div key={index} className="sales-item-row">
                  <div style={{ flex: 2 }}>
                    <label className="sales-label">
                      Medicine
                      <select
                        className="sales-input"
                        value={it.medicine_id}
                        onChange={(e) =>
                          handleItemChange(index, 'medicine_id', e.target.value)
                        }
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
                  <div style={{ flex: 1.5 }}>
                    <label className="sales-label">
                      Batch
                      <select
                        className="sales-input"
                        value={it.batch_id}
                        onChange={(e) =>
                          handleItemChange(index, 'batch_id', e.target.value)
                        }
                      >
                        <option value="">Select</option>
                        {medicineBatches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.batch_number || '-'} (qty: {b.quantity_available})
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label className="sales-label">
                      Qty
                      <input
                        className="sales-input"
                        type="number"
                        min="1"
                        value={it.quantity}
                        onChange={(e) =>
                          handleItemChange(index, 'quantity', e.target.value)
                        }
                      />
                    </label>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label className="sales-label">
                      Unit price
                      <input
                        className="sales-input"
                        type="number"
                        min="0"
                        step="0.01"
                        value={it.unit_price}
                        onChange={(e) =>
                          handleItemChange(index, 'unit_price', e.target.value)
                        }
                        placeholder={selectedMedicine ? 'MRP/price' : ''}
                      />
                    </label>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label className="sales-label">
                      Discount %
                      <input
                        className="sales-input"
                        type="number"
                        min="0"
                        step="0.1"
                        value={it.discount}
                        onChange={(e) =>
                          handleItemChange(index, 'discount', e.target.value)
                        }
                      />
                    </label>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label className="sales-label">
                      GST %
                      <input
                        className="sales-input"
                        type="number"
                        min="0"
                        step="0.1"
                        value={it.gst_rate}
                        onChange={(e) =>
                          handleItemChange(index, 'gst_rate', e.target.value)
                        }
                      />
                    </label>
                  </div>
                  {items.length > 1 && (
                    <button
                      type="button"
                      className="sales-remove-btn"
                      onClick={() => handleRemoveItem(index)}
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="sales-summary-row">
            <div>
              <div>Subtotal: ₹ {totals.subtotal.toFixed(2)}</div>
              <div>GST: ₹ {totals.gstAmount.toFixed(2)}</div>
              <div style={{ fontWeight: 600 }}>
                Total: ₹ {totals.total.toFixed(2)}
              </div>
            </div>
            <button className="sales-primary-btn" type="submit">
              Create invoice
            </button>
          </div>
          {status && <div className="sales-status">{status}</div>}
        </form>
      </div>
      <div className="sales-right-pane">
        <h2 className="sales-heading">Recent invoices</h2>
        <div className="sales-invoice-list">
          {invoices.length === 0 && (
            <div className="sales-empty">No invoices yet.</div>
          )}
          {invoices.map((inv) => (
            <button
              key={inv.id}
              className={`sales-invoice-row ${selectedInvoice && selectedInvoice.id === inv.id ? 'sales-invoice-row-selected' : ''}`}
              onClick={() => handleSelectInvoice(inv)}
            >
              <div style={{ fontWeight: 500 }}>{inv.invoice_number}</div>
              <div className="sales-invoice-meta">
                <span>{inv.invoice_date}</span>
                {inv.patient_name && <span>• {inv.patient_name}</span>}
                <span>• ₹ {inv.total_amount.toFixed(2)}</span>
                <span>• {inv.payment_method}</span>
              </div>
            </button>
          ))}
        </div>
        {selectedInvoice && (
          <div className="sales-printable-invoice print-area">
            <div style={{ marginBottom: '8px', textAlign: 'center' }}>
              <div style={{ fontWeight: 600 }}>
                {(settings && settings.pharmacy_name) || 'Pharmacy Management System'}
              </div>
              {settings && settings.pharmacy_address && (
                <div style={{ fontSize: '12px', whiteSpace: 'pre-line' }}>
                  {settings.pharmacy_address}
                </div>
              )}
            </div>
            <h3 style={{ marginTop: '8px', marginBottom: '4px' }}>Invoice details</h3>
            <div className="sales-invoice-details">
              <div>
                <div><strong>No:</strong> {selectedInvoice.invoice_number}</div>
                <div><strong>Date:</strong> {selectedInvoice.invoice_date}</div>
                {selectedInvoice.patient_name && (
                  <div><strong>Patient:</strong> {selectedInvoice.patient_name}</div>
                )}
                <div><strong>Payment:</strong> {selectedInvoice.payment_method}</div>
              </div>
              <div>
                <div><strong>Subtotal:</strong> ₹ {selectedInvoice.subtotal.toFixed(2)}</div>
                <div><strong>GST:</strong> ₹ {selectedInvoice.gst_amount.toFixed(2)}</div>
                <div><strong>Total:</strong> ₹ {selectedInvoice.total_amount.toFixed(2)}</div>
              </div>
            </div>
            <table className="sales-invoice-items-table">
              <thead>
                <tr>
                  <th>Medicine</th>
                  <th>Batch</th>
                  <th>Qty</th>
                  <th>Unit</th>
                  <th>Disc %</th>
                  <th>GST %</th>
                  <th>Line total</th>
                </tr>
              </thead>
              <tbody>
                {selectedInvoiceItems.map((it) => (
                  <tr key={it.id}>
                    <td>{it.medicine_name}</td>
                    <td>{it.batch_number || '-'}</td>
                    <td>{it.quantity}</td>
                    <td>{it.unit_price.toFixed(2)}</td>
                    <td>{it.discount != null ? it.discount : ''}</td>
                    <td>{it.gst_rate != null ? it.gst_rate : ''}</td>
                    <td>{it.line_total.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button className="sales-primary-btn" type="button" onClick={handlePrintSelected}>
              Print invoice
            </button>
          </div>
        )}
      </div>
    </div>
  );
}