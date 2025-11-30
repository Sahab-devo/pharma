// REVISED src/renderer/screens/ReportsScreen.jsx
import React, { useState, useMemo } from 'react';

export function ReportsScreen() {
  // Use today's date for defaults
  const today = new Date().toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const [fromDate, setFromDate] = useState(weekAgo);
  const [toDate, setToDate] = useState(today);
  const [salesReport, setSalesReport] = useState(null);
  const [inventoryReport, setInventoryReport] = useState(null);
  const [status, setStatus] = useState('');

  // Helper to get descriptive period name
  const getPeriodName = useMemo(() => {
    if (fromDate === weekAgo && toDate === today) return 'Last Week';
    if (fromDate.slice(0, 7) === toDate.slice(0, 7)) return 'Current Month';
    return `Custom: ${fromDate} to ${toDate}`;
  }, [fromDate, toDate]);


  // Existing functions (handleLoadSales, handleLoadInventory, etc.) remain the same...
  // ... (Place all your existing functions here) ...
  
  // =========================================================
  // NEW PDF EXPORT FUNCTION
  // =========================================================
  async function handleExportPdf() {
    setStatus('Exporting invoices to PDF...');
    
    // NOTE: This assumes window.pharmacyApp.exportPdf is set up in preload.js
    const res = await window.pharmacyApp.exportPdf({ 
        startDate: fromDate, 
        endDate: toDate,
        period: getPeriodName // Pass period name for file naming
    });

    if (!res.ok) {
        setStatus(res.error || 'Failed to export invoices to PDF.');
    } else {
        // The path will be in res.message since we returned it in the handler
        setStatus(res.message); 
    }
  }

  // --- Start of render ---

  const summary = salesReport?.summary || {
    summary: { invoice_count: 0, total_sales: 0, total_gst: 0 },
    byPayment: [],
  };

  const stockByMedicine = inventoryReport?.stockByMedicine || [];
  const nearExpiry = inventoryReport?.nearExpiry || [];

  return (
    <div style={styles.container}>
      <div style={styles.column}>
        <h2 style={styles.heading}>Sales reports</h2>
        <div style={styles.row}>
          <label style={styles.labelInline}>
            From
            <input
              type="date"
              style={styles.input}
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </label>
          <label style={styles.labelInline}>
            To
            <input
              type="date"
              style={styles.input}
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </label>
          <button style={styles.primaryButton} onClick={handleLoadSales}>
            Load sales report
          </button>
        </div>
        
        {/* === NEW PDF EXPORT BUTTON === */}
        <button 
            style={{ ...styles.primaryButton, ...styles.exportPdfButton }} 
            onClick={handleExportPdf}
        >
            Export Invoices to PDF ({getPeriodName})
        </button>
        {/* ============================= */}


        {salesReport && (
          <>
            {/* ... (Rest of Sales Report Rendering) ... */}
          </>
        )}
      </div>

      <div style={styles.column}>
        <h2 style={styles.heading}>Inventory reports</h2>
        {/* ... (Rest of Inventory Report Rendering) ... */}
      </div>
      {status && <div style={styles.status}>{status}</div>}
    </div>
  );
}

// Add the new style for the PDF button
const styles = {
    // ... (Your existing styles here) ...
    exportPdfButton: {
        backgroundColor: '#D93025', // Use a distinctive color for PDF
        marginTop: '12px',
        width: '100%',
        display: 'block'
    },
    // ... (Your existing styles here) ...
};
// ... (Rest of the component and styles)