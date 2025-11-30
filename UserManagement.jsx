// src/renderer/screens/UserManagement.jsx
import React, { useEffect, useState } from "react";

export default function UserManagement({ currentUser }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [newUser, setNewUser] = useState({ username: "", password: "", role: "user" });
  const [editId, setEditId] = useState(null);
  const [editUser, setEditUser] = useState({ username: "", role: "user" });

  useEffect(() => {
    loadUsers();
  }, []);

  async function loadUsers() {
    setLoading(true);
    const res = await window.pharmacyApp.listUsers();
    if (res?.ok) setUsers(res.users || []);
    else alert("Failed to load users: " + (res?.error || "unknown"));
    setLoading(false);
  }

  async function createUser() {
    if (!newUser.username.trim() || !newUser.password) {
      return alert("Enter username and password");
    }
    const res = await window.pharmacyApp.createUser(newUser);
    if (res?.ok) {
      setNewUser({ username: "", password: "", role: "user" });
      loadUsers();
    } else alert("Create user failed: " + (res?.error || ""));
  }

  function startEdit(u) {
    setEditId(u.id);
    setEditUser({ username: u.username, role: u.role });
  }

  async function saveEdit() {
    const res = await window.pharmacyApp.updateUser(editId, editUser);
    if (res?.ok) {
      setEditId(null);
      loadUsers();
    } else alert("Update failed: " + (res?.error || ""));
  }

  async function deleteUser(id) {
    if (!confirm("Delete user?")) return;
    const res = await window.pharmacyApp.deleteUser(id);
    if (res?.ok) loadUsers();
    else alert("Delete failed: " + (res?.error || ""));
  }

  async function resetPassword(id) {
    const pwd = prompt("Enter new password for user:");
    if (!pwd) return;
    const res = await window.pharmacyApp.resetUserPassword(id, pwd);
    if (res?.ok) alert("Password reset");
    else alert("Reset failed: " + (res?.error || ""));
  }

  return (
    <div style={{ padding: 20, maxWidth: 800 }}>
      <h2>User Management</h2>
      <p>Logged in as: <strong>{currentUser?.username}</strong> ({currentUser?.role})</p>

      <section style={{ marginTop: 16, padding: 12, background: "#f3f4f6", borderRadius: 8 }}>
        <h3>Create new user</h3>
        <input
          style={{ ...styles.input, pointerEvents: "auto" }}
          placeholder="username"
          value={newUser.username}
          onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
        />
        <input
          style={{ ...styles.input, pointerEvents: "auto" }}
          placeholder="password"
          type="password"
          value={newUser.password}
          onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
        />
        <select
          style={{ ...styles.input, pointerEvents: "auto" }}
          value={newUser.role}
          onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
        >
          <option value="user">user</option>
          <option value="admin">admin</option>
        </select>
        <button style={styles.button} onClick={createUser}>Create User</button>
      </section>

      <section style={{ marginTop: 20 }}>
        <h3>Existing Users</h3>
        {loading ? <div>Loading…</div> : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={td}>ID</th><th style={td}>Username</th><th style={td}>Role</th><th style={td}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td style={td}>{u.id}</td>
                  <td style={td}>{u.username}</td>
                  <td style={td}>{u.role}</td>
                  <td style={td}>
                    <button style={smallBtn} onClick={() => startEdit(u)}>Edit</button>
                    <button style={smallBtn} onClick={() => resetPassword(u.id)}>Reset PW</button>
                    <button style={smallBtnDanger} onClick={() => deleteUser(u.id)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {editId && (
        <div style={{ marginTop: 16, padding: 12, background: "#fff7ed", borderRadius: 8 }}>
          <h4>Editing user ID {editId}</h4>
          <input
            style={{ ...styles.input, pointerEvents: "auto" }}
            value={editUser.username}
            onChange={(e) => setEditUser({ ...editUser, username: e.target.value })}
          />
          <select
            style={{ ...styles.input, pointerEvents: "auto" }}
            value={editUser.role}
            onChange={(e) => setEditUser({ ...editUser, role: e.target.value })}
          >
            <option value="user">user</option><option value="admin">admin</option>
          </select>
          <button style={styles.button} onClick={saveEdit}>Save</button>
          <button style={styles.button} onClick={() => setEditId(null)}>Cancel</button>
        </div>
      )}
    </div>
  );
}

const td = { border: "1px solid #e5e7eb", padding: 8, textAlign: "left" };
const styles = {
  button: { padding: "8px 12px", marginTop: 8, borderRadius: 6, cursor: "pointer" },
  input: { width: "100%", padding: 8, marginTop: 6, borderRadius: 6, border: "1px solid #d1d5db" },
};
const smallBtn = { marginRight: 8, padding: "6px 8px", borderRadius: 6, cursor: "pointer" };
const smallBtnDanger = { ...smallBtn, background: "#fee2e2", color: "#b91c1c" };
