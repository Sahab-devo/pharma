const bcrypt = require('bcryptjs');
const { getDb } = require('../db/connection');

function findUserByUsername(username) {
  const db = getDb();
  const stmt = db.prepare('SELECT * FROM users WHERE username = ? LIMIT 1');
  return stmt.get(username);
}

function listUsers() {
  const db = getDb();
  return db.prepare('SELECT id, username, role, is_active, created_at FROM users').all();
}

function createUser({ username, password, role }) {
  const db = getDb();
  const now = new Date().toISOString();
  const passwordHash = bcrypt.hashSync(password, 10);
  const stmt = db.prepare(`
    INSERT INTO users (username, password_hash, role, is_active, created_at, updated_at)
    VALUES (?, ?, ?, 1, ?, ?)
  `);
  const info = stmt.run(username, passwordHash, role, now, now);
  return { id: info.lastInsertRowid, username, role };
}

function updateUser(id, fields) {
  const db = getDb();
  const now = new Date().toISOString();

  if (fields.password) {
    fields.password_hash = bcrypt.hashSync(fields.password, 10);
    delete fields.password;
  }

  const columns = Object.keys(fields).map(k => `${k} = ?`).join(', ');
  const values = Object.values(fields);

  if (!columns) return { ok: false, error: "No fields to update" };

  const stmt = db.prepare(`
    UPDATE users SET ${columns}, updated_at = ? WHERE id = ?
  `);

  stmt.run(...values, now, id);

  const updated = db.prepare(`SELECT id, username, role FROM users WHERE id = ?`).get(id);
  return updated;
}

function deleteUser(id) {
  const db = getDb();
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  return true;
}

function resetUserPassword(id, newPassword) {
  const db = getDb();
  const hash = bcrypt.hashSync(newPassword, 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, id);
  return true;
}

function ensureAdminUser() {
  const db = getDb();
  const countRow = db.prepare('SELECT COUNT(*) as count FROM users').get();
  if (countRow.count === 0) {
    const defaultAdmin = {
      username: 'admin',
      password: 'Admin@123',
      role: 'admin',
    };
    createUser(defaultAdmin);
  }
}

function verifyLogin(username, password) {
  const user = findUserByUsername(username);
  if (!user || !user.is_active) return null;

  const ok = bcrypt.compareSync(password, user.password_hash);
  if (!ok) return null;

  return { id: user.id, username: user.username, role: user.role };
}

module.exports = {
  findUserByUsername,
  listUsers,
  createUser,
  updateUser,
  deleteUser,
  resetUserPassword,
  ensureAdminUser,
  verifyLogin,
};
