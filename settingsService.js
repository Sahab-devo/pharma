const { getDb } = require('../db/connection');

function getSettings() {
  const db = getDb();
  const stmt = db.prepare('SELECT key, value FROM app_settings');
  const rows = stmt.all();
  const result = {};
  for (const row of rows) {
    result[row.key] = row.value;
  }
  return {
    pharmacy_name: result.pharmacy_name || 'Pharmacy Management System',
    pharmacy_address: result.pharmacy_address || '',
  };
}

function updateSettings(settings) {
  const db = getDb();
  const data = {
    pharmacy_name: settings.pharmacy_name || '',
    pharmacy_address: settings.pharmacy_address || '',
  };
  const stmt = db.prepare(`
    INSERT INTO app_settings (key, value)
    VALUES (@key, @value)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);
  const tx = db.transaction(() => {
    stmt.run({ key: 'pharmacy_name', value: data.pharmacy_name });
    stmt.run({ key: 'pharmacy_address', value: data.pharmacy_address });
  });
  tx();
  return getSettings();
}

module.exports = {
  getSettings,
  updateSettings,
};