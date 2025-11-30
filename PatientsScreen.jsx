// PatientsScreen.jsx — Final Working Version (secure IPC)

import React, { useEffect, useState } from "react";
import "./PatientsScreen.css";

export function PatientsScreen() {
  const [patients, setPatients] = useState([]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [status, setStatus] = useState("");

  useEffect(() => {
    loadPatients();
  }, []);

  function emptyForm() {
    return {
      id: null,
      name: "",
      date_of_birth: "",
      gender: "",
      phone: "",
      address: "",
      allergies: "",
      notes: "",
    };
  }

  async function loadPatients() {
    setStatus("Loading...");
    const result = await window.pharmacyApp.getPatients();

    if (!result.ok) {
      setStatus(result.error || "Failed to load patients");
      return;
    }

    setPatients(result.patients || []);
    setStatus("");
  }

  function handleSelect(p) {
    setSelected(p);
    setForm({
      id: p.id,
      name: p.name || "",
      date_of_birth: p.date_of_birth || "",
      gender: p.gender || "",
      phone: p.phone || "",
      address: p.address || "",
      allergies: p.allergies || "",
      notes: p.notes || "",
    });
  }

  function handleNew() {
    setSelected(null);
    setForm(emptyForm());
  }

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSave(e) {
    e.preventDefault();

    if (!form.name.trim()) {
      setStatus("Name required.");
      return;
    }

    setStatus("Saving...");

    const result = await window.pharmacyApp.savePatient({
      ...form,
      name: form.name.trim(),
    });

    if (!result.ok) {
      setStatus(result.error || "Failed to save");
      return;
    }

    setPatients(result.patients || []);
    setStatus("Saved.");
  }

  return (
    <div className="patients-container">
      <div className="patients-list-pane">
        <div className="patients-list-header">
          <h2 className="patients-heading">Patients</h2>
          <button className="patients-secondary-btn" onClick={handleNew}>
            New
          </button>
        </div>

        <div className="patients-list">
          {patients.length === 0 && (
            <div className="patients-list-empty">No patients found</div>
          )}

          {patients.map((p) => (
            <button
              key={p.id}
              className={`patients-list-item ${
                selected && selected.id === p.id
                  ? "patients-list-item-selected"
                  : ""
              }`}
              onClick={() => handleSelect(p)}
            >
              <div className="patients-list-item-title">{p.name}</div>
              {p.phone && (
                <div className="patients-list-item-subtitle">{p.phone}</div>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="patients-detail-pane">
        <h2 className="patients-heading">
          {form.id ? "Edit Patient" : "New Patient"}
        </h2>

        <form className="patients-form" onSubmit={handleSave}>
          <div className="patients-form-row">
            <label className="patients-label">
              Name
              <input
                className="patients-input"
                value={form.name}
                onChange={(e) => handleChange("name", e.target.value)}
                required
              />
            </label>

            <label className="patients-label">
              Date of Birth
              <input
                className="patients-input"
                type="date"
                value={form.date_of_birth}
                onChange={(e) => handleChange("date_of_birth", e.target.value)}
              />
            </label>
          </div>

          <div className="patients-form-row">
            <label className="patients-label">
              Gender
              <select
                className="patients-input"
                value={form.gender}
                onChange={(e) => handleChange("gender", e.target.value)}
              >
                <option value="">Not specified</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </select>
            </label>

            <label className="patients-label">
              Phone
              <input
                className="patients-input"
                value={form.phone}
                onChange={(e) => handleChange("phone", e.target.value)}
              />
            </label>
          </div>

          <label className="patients-label">
            Address
            <input
              className="patients-input"
              value={form.address}
              onChange={(e) => handleChange("address", e.target.value)}
            />
          </label>

          <label className="patients-label">
            Allergies
            <input
              className="patients-input"
              value={form.allergies}
              onChange={(e) => handleChange("allergies", e.target.value)}
            />
          </label>

          <label className="patients-label">
            Notes
            <textarea
              className="patients-input patients-textarea"
              value={form.notes}
              onChange={(e) => handleChange("notes", e.target.value)}
            />
          </label>

          <div className="patients-footer-row">
            <button className="patients-primary-btn" type="submit">
              Save
            </button>
            {status && <span className="patients-status">{status}</span>}
          </div>
        </form>
      </div>
    </div>
  );
}
