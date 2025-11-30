// REVISED src/renderer/screens/DashboardScreen.jsx
import React, { useEffect, useState } from 'react';
import { Card, PageContainer, Title } from "../components/UI";

export function DashboardScreen() {
  const [patients, setPatients] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [status, setStatus] = useState('');

  useEffect(() => {
    loadLists();
  }, []);

  async function loadLists() {
    setStatus('Loading...');
    // IPC calls defined in main.js
    const p = await window.pharmacyApp.dashboardListPatientsAZ();
    const m = await window.pharmacyApp.dashboardListMedicinesAZ(); 
    if (p.ok) setPatients(p.patients || []);
    if (m.ok) setMedicines(m.medicines || []);
    setStatus('');
  }

  async function showHistory(patient) {
    setSelectedPatient(patient);
    setStatus('Loading history...');
    // Assuming this IPC call returns a history array
    const res = await window.pharmacyApp.getPatientHistory(patient.id); 
    if (!res.ok) {
      setHistory([]);
      setStatus(res.error || 'Failed to load history.');
      return;
    }
    setHistory(res.history || []);
    setStatus('');
  }

  // Helper to format date if you need it (adjust to your local format)
  function formatDate(isoDate) {
    if (!isoDate) return '-';
    try {
      return new Date(isoDate).toLocaleDateString('en-US'); 
    } catch { return isoDate; }
  }

  return (
    <PageContainer>
      <div style={styles.container}>
        {/* === LEFT COLUMN: PATIENTS & MEDICINES LISTS === */}
        <div style={styles.listColumn}>
          
          {/* PATIENTS TABLE */}
          <Card style={{ marginBottom: 20 }}>
            <h3 style={styles.heading}>Patients (A → Z)</h3>
            <div style={styles.tableWrapper}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Name</th>
                    <th style={styles.th}>Phone</th>
                    <th style={styles.thAction}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {patients.length === 0 && (
                    <tr><td colSpan={3} style={styles.emptyCell}>No patients recorded.</td></tr>
                  )}
                  {patients.map(p => (
                    <tr key={p.id} style={selectedPatient && selectedPatient.id === p.id ? styles.trSelected : styles.trNormal}>
                      <td style={styles.td}>{p.name}</td>
                      <td style={styles.td}>{p.phone || '-'}</td>
                      <td style={styles.tdAction}>
                          <button style={styles.smallBtn} onClick={() => showHistory(p)}>
                              View History
                          </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* MEDICINES TABLE */}
          <Card>
            <h3 style={styles.heading}>Medicines (A → Z)</h3>
            <div style={styles.tableWrapper}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Name</th>
                    <th style={styles.th}>MRP (₹)</th>
                    <th style={styles.th}>ID</th>
                  </tr>
                </thead>
                <tbody>
                  {medicines.length === 0 && (
                    <tr><td colSpan={3} style={styles.emptyCell}>No medicines recorded.</td></tr>
                  )}
                  {medicines.map(m => (
                    <tr key={m.id} style={styles.trNormal}>
                      <td style={styles.td}>{m.name}</td>
                      <td style={styles.td}>{m.mrp ?? m.unit_price ?? 0     // fallback safe
!= null ? m.mrp ?? m.unit_price ?? 0     // fallback safe
.toFixed(2) : '-'}</td>
                      <td style={styles.td}>{m.id}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* === RIGHT COLUMN: PURCHASE HISTORY === */}
        <div style={styles.historyColumn}>
          <Card>
            <h3 style={styles.heading}>
              History {selectedPatient ? `— ${selectedPatient.name}` : '(Select Patient)'}
            </h3>
            {status && <div style={styles.status}>{status}</div>}

            {selectedPatient && history.length === 0 && !status && (
                <div style={styles.empty}>No purchase history found for this patient.</div>
            )}
            
            <div style={{ maxHeight: 520, overflowY: 'auto' }}>
                {history.map((r, i) => (
                <div key={i} style={styles.historyItem}>
                    <div style={{ fontWeight: 600 }}>{r.medicine_name}</div>
                    <div style={styles.historyDetails}>
                        <span>Invoice: {r.invoice_no || r.invoice_id}</span>
                        <span>Date: {formatDate(r.invoice_date)}</span>
                        <span>Qty: {r.quantity}</span>
                        <span>Total: ₹{r.line_total}</span>
                    </div>
                </div>
                ))}
            </div>
            
          </Card>
        </div>
      </div>
    </PageContainer>
  );
}

const styles = {
    container: { display: 'flex', gap: '20px', alignItems: 'flex-start' },
    listColumn: { flex: 1, minWidth: '400px' },
    historyColumn: { flex: 1 },
    heading: { marginTop: 0, marginBottom: '10px' },
    tableWrapper: { maxHeight: '300px', overflowY: 'auto' },
    table: { width: '100%', borderCollapse: 'collapse', fontSize: '13px' },
    th: { textAlign: 'left', padding: '8px', borderBottom: '1px solid #e5e7eb' },
    thAction: { textAlign: 'center', padding: '8px', borderBottom: '1px solid #e5e7eb' },
    td: { padding: '6px 8px', borderBottom: '1px solid #f3f4f6' },
    tdAction: { padding: '6px 8px', borderBottom: '1px solid #f3f4f6', textAlign: 'center' },
    trNormal: { cursor: 'default' },
    trSelected: { backgroundColor: '#eef6ff', fontWeight: 600 },
    emptyCell: { padding: '10px', textAlign: 'center', color: '#6b7280' },
    smallBtn: { padding: '4px 8px', borderRadius: '4px', border: 'none', background: '#1A73E8', color: '#fff', cursor: 'pointer', fontSize: '12px' },
    status: { fontSize: '13px', color: '#6b7280', marginBottom: '10px' },
    empty: { fontSize: '13px', color: '#6b7280' },
    historyItem: { border: '1px solid #e5e7eb', padding: '10px', borderRadius: '6px', marginBottom: '10px' },
    historyDetails: { fontSize: '12px', color: '#6b7280', display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '4px' }
};