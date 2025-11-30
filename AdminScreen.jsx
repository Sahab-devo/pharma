import React, { useState } from 'react';

export function AdminScreen() {
  const [status, setStatus] = useState('');

  async function handleBackup() {
    setStatus('Creating backup...');
    const res = await window.pharmacyApp.backupDatabase();
    if (!res.ok) {
      setStatus(res.error || 'Backup failed.');
    } else {
      setStatus(`Backup created at: ${res.path}`);
    }
  }

  async function handleRestore() {
    const confirmed = window.confirm(
      'Restoring a backup will overwrite the current data file. Continue?'
    );
    if (!confirmed) {
      return;
    }
    setStatus('Restoring backup...');
    const res = await window.pharmacyApp.restoreDatabase();
    if (!res.ok) {
      setStatus(res.error || 'Restore failed.');
    } else {
      setStatus(res.message || 'Database restored. Please restart the application.');
    }
  }
    
  return (
    <div style={styles.container}>
      <h2 style={styles.heading}>Administration</h2>
      <p style={styles.text}>
        Use these tools to backup or restore the local pharmacy database. Backups are stored
        as .db files that you can copy to external drives for safety.
      </p>
      <div style={styles.actions}>
        <button style={styles.primaryButton} onClick={handleBackup}>
          Backup database
        </button>
        <button style={styles.dangerButton} onClick={handleRestore}>
          Restore from backup
        </button>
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
  heading: {
    marginTop: 0,
    marginBottom: '8px',
  },
  text: {
    marginTop: 0,
    marginBottom: '16px',
    fontSize: '13px',
    color: '#4b5563',
  },
  actions: {
    display: 'flex',
    gap: '12px',
    marginBottom: '12px',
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
  dangerButton: {
    padding: '8px 12px',
    borderRadius: '6px',
    border: 'none',
    backgroundColor: '#b91c1c',
    color: '#ffffff',
    fontSize: '14px',
    fontWeight: 500,
    cursor: 'pointer',
  },
  status: {
    fontSize: '13px',
    color: '#374151',
  },
};

