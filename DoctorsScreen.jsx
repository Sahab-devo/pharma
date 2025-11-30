// REVISED src/renderer/screens/DoctorsScreen.jsx
import React, { useEffect, useState } from 'react';
import './DoctorsScreen.css'; // Import the new CSS file

export function DoctorsScreen() {
  const [doctors, setDoctors] = useState([]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [status, setStatus] = useState('');

  useEffect(() => {
    loadDoctors();
  }, []);

  async function loadDoctors() {
    setStatus('Loading doctors...');
    const result = await window.pharmacyApp.listDoctors();
    if (!result.ok) {
      setStatus(result.error || 'Failed to load doctors.');
      return;
    }
    setDoctors(result.doctors || []);
    setStatus('');
  }

  function emptyForm() {
    return {
      id: null,
      name: '',
      registration_number: '',
      specialization: '',
      phone: '',
      clinic_address: '',
    };
  }

  function handleSelect(doctor) {
    setSelected(doctor);
    setForm({
      id: doctor.id,
      name: doctor.name || '',
      registration_number: doctor.registration_number || '',
      specialization: doctor.specialization || '',
      phone: doctor.phone || '',
      clinic_address: doctor.clinic_address || '',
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
      setStatus('Doctor name is required.');
      return;
    }
    setStatus('Saving...');
    const result = await window.pharmacyApp.saveDoctor({
      ...form,
      name: form.name.trim(),
    });
    if (!result.ok) {
      setStatus(result.error || 'Failed to save doctor.');
      return;
    }
    setDoctors(result.doctors || []);
    setStatus('Saved.');
  }

  return (
    <div className="doctors-container">
      <div className="doctors-list-pane">
        <div className="doctors-list-header">
          <h2 className="doctors-heading">Doctors</h2>
          <button className="doctors-secondary-btn" onClick={handleNew}>
            New
          </button>
        </div>
        <div className="doctors-list">
          {doctors.length === 0 && <div className="doctors-empty">No doctors yet.</div>}
          {doctors.map((d) => (
            <button
              key={d.id}
              className={`doctors-list-item ${selected && selected.id === d.id ? 'doctors-list-item-selected' : ''}`}
              onClick={() => handleSelect(d)}
            >
              <div className="doctors-list-item-title">{d.name}</div>
              <div className="doctors-list-item-subtitle">
                {d.specialization && <span>{d.specialization}</span>}
                {d.registration_number && <span>Reg: {d.registration_number}</span>}
              </div>
            </button>
          ))}
        </div>
      </div>
      <div className="doctors-detail-pane">
        <h2 className="doctors-heading">{form.id ? 'Edit doctor' : 'New doctor'}</h2>
        <form className="doctors-form" onSubmit={handleSave}>
          <div className="doctors-form-row">
            <label className="doctors-label">
              Name
              <input
                className="doctors-input"
                type="text"
                value={form.name}
                onChange={(e) => handleChange('name', e.target.value)}
                required
              />
            </label>
            <label className="doctors-label">
              Registration number
              <input
                className="doctors-input"
                type="text"
                value={form.registration_number}
                onChange={(e) => handleChange('registration_number', e.target.value)}
              />
            </label>
          </div>
          <div className="doctors-form-row">
            <label className="doctors-label">
              Specialization
              <input
                className="doctors-input"
                type="text"
                value={form.specialization}
                onChange={(e) => handleChange('specialization', e.target.value)}
              />
            </label>
            <label className="doctors-label">
              Phone
              <input
                className="doctors-input"
                type="tel"
                value={form.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
              />
            </label>
          </div>
          <label className="doctors-label">
            Clinic address
            <input
              className="doctors-input"
              type="text"
              value={form.clinic_address}
              onChange={(e) => handleChange('clinic_address', e.target.value)}
            />
          </label>
          <div className="doctors-footer-row">
            <button className="doctors-primary-btn" type="submit">
              Save
            </button>
            {status && <span className="doctors-status">{status}</span>}
          </div>
        </form>
      </div>
    </div>
  );
}