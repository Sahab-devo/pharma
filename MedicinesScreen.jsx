// MedicinesScreen.jsx — Full Working Version (Compatible with secure main.js + preload.js)

import React, { useEffect, useState } from "react";
import "./MedicinesScreen.css";

export function MedicinesScreen() {
  const [medicines, setMedicines] = useState([]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [status, setStatus] = useState("");

  useEffect(() => {
    loadMedicines();
  }, []);

  function emptyForm() {
    return {
      id: null,
      name: "",
      sku: "",
      generic_name: "",
      manufacturer: "",
      stock: 0,
      unit_price: "",
      hsn_code: "",
      gst_rate: "",
    };
  }

  async function loadMedicines() {
    setStatus("Loading...");
    const result = await window.pharmacyApp.getMedicines({});

    if (!result.ok) {
      setStatus(result.error || "Failed to load medicines.");
      return;
    }

    setMedicines(result.medicines || []);
    setStatus("");
  }

  function handleSelect(med) {
    setSelected(med);
    setForm({
      id: med.id,
      name: med.name || "",
      sku: med.sku || "",
      generic_name: med.generic_name || "",
      manufacturer: med.manufacturer || "",
      stock: Number(med.stock || 0),
      unit_price: med.unit_price != null ? String(med.unit_price) : "",
      hsn_code: med.hsn_code || "",
      gst_rate: med.gst_rate != null ? String(med.gst_rate) : "",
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
      setStatus("Medicine name required.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      generic_name: form.generic_name.trim(),
      manufacturer: form.manufacturer.trim(),
      stock: Number(form.stock) || 0,
      unit_price: Number(form.unit_price) || 0,
      hsn_code: form.hsn_code.trim(),
      gst_rate: form.gst_rate ? Number(form.gst_rate) : null,
    };

    setStatus("Saving...");

    const result = await window.pharmacyApp.createMedicine(payload);

    if (!result.ok) {
      setStatus(result.error || "Failed to save.");
      return;
    }

    await loadMedicines();
    setStatus("Saved.");
  }

  return (
    <div className="medicines-container">
      {/* List pane */}
      <div className="medicines-list-pane">
        <div className="medicines-list-header">
          <h2 className="medicines-heading">Medicines</h2>
          <button className="medicines-secondary-btn" onClick={handleNew}>
            New
          </button>
        </div>

        <div className="medicines-list">
          {medicines.length === 0 && (
            <div className="medicines-empty">No medicines found.</div>
          )}

          {medicines.map((m) => (
            <button
              key={m.id}
              className={`medicines-list-item ${
                selected && selected.id === m.id
                  ? "medicines-list-item-selected"
                  : ""
              }`}
              onClick={() => handleSelect(m)}
            >
              <div className="medicines-list-item-title">{m.name}</div>
              <div className="medicines-list-item-subtitle">
                {m.sku && <span>#{m.sku}</span>}
                {m.generic_name && <span>{m.generic_name}</span>}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Detail pane */}
      <div className="medicines-detail-pane">
        <h2 className="medicines-heading">
          {form.id ? "Edit Medicine" : "New Medicine"}
        </h2>

        <form className="medicines-form" onSubmit={handleSave}>
          <div className="medicines-form-row">
            <label className="medicines-label">
              Name
              <input
                className="medicines-input"
                value={form.name}
                onChange={(e) => handleChange("name", e.target.value)}
                required
              />
            </label>

            <label className="medicines-label">
              SKU
              <input
                className="medicines-input"
                value={form.sku}
                onChange={(e) => handleChange("sku", e.target.value)}
              />
            </label>
          </div>

          <div className="medicines-form-row">
            <label className="medicines-label">
              Generic Name
              <input
                className="medicines-input"
                value={form.generic_name}
                onChange={(e) => handleChange("generic_name", e.target.value)}
              />
            </label>

            <label className="medicines-label">
              Manufacturer
              <input
                className="medicines-input"
                value={form.manufacturer}
                onChange={(e) => handleChange("manufacturer", e.target.value)}
              />
            </label>
          </div>

          <div className="medicines-form-row">
            <label className="medicines-label">
              Stock
              <input
                className="medicines-input"
                type="number"
                min="0"
                value={form.stock}
                onChange={(e) => handleChange("stock", e.target.value)}
              />
            </label>

            <label className="medicines-label">
              Unit Price
              <input
                className="medicines-input"
                type="number"
                min="0"
                step="0.1"
                value={form.unit_price}
                onChange={(e) => handleChange("unit_price", e.target.value)}
              />
            </label>
          </div>

          <div className="medicines-form-row">
            <label className="medicines-label">
              HSN Code
              <input
                className="medicines-input"
                value={form.hsn_code}
                onChange={(e) => handleChange("hsn_code", e.target.value)}
              />
            </label>

            <label className="medicines-label">
              GST Rate (%)
              <input
                className="medicines-input"
                type="number"
                min="0"
                step="0.1"
                value={form.gst_rate}
                onChange={(e) => handleChange("gst_rate", e.target.value)}
              />
            </label>
          </div>

          <div className="medicines-footer-row">
            <button className="medicines-primary-btn" type="submit">
              Save
            </button>
            {status && <span className="medicines-status">{status}</span>}
          </div>
        </form>
      </div>
    </div>
  );
}
