// src/renderer/screens/ProfileModal.jsx
import React, { useState } from "react";

export default function ProfileModal({ currentUser, onClose }) {
  const [username, setUsername] = useState(currentUser?.username || "");
  const [password, setPassword] = useState("");

  async function saveProfile() {
    if (!username.trim()) return alert("Username cannot be empty");

    const payload = { username };
    if (password) payload.password = password;

    const res = await window.pharmacyApp.updateUser(currentUser.id, payload);

    if (res.ok) {
      alert("Profile updated! Please login again.");
      window.location.reload();
    } else {
      alert("Update failed: " + res.error);
    }
  }

  return (
    <div style={styles.overlay} onClick={onClose}>
      <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
        <h3>Edit Profile</h3>

        <input
          style={{ ...styles.input, pointerEvents: "auto" }}
          value={username}
          onChange={(e)=>setUsername(e.target.value)}
        />

        <input
          style={{ ...styles.input, pointerEvents: "auto" }}
          type="password"
          placeholder="New password"
          value={password}
          onChange={(e)=>setPassword(e.target.value)}
        />

        <button style={styles.button} onClick={saveProfile}>Save</button>
        <button style={styles.button} onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}

const styles = {
  overlay:{ position:"fixed", top:0, left:0, right:0, bottom:0, 
    background:"rgba(0,0,0,0.6)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:9999},
  modal:{ background:"#fff", padding:20, borderRadius:10, width:320, boxShadow:"0 8px 24px rgba(0,0,0,0.2)" },
  input:{ width:"100%", padding:10, marginTop:10, borderRadius:6 },
  button:{ width:"100%", padding:10, marginTop:10, cursor:"pointer" }
};
