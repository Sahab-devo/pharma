import React, { useState, useEffect } from "react";

export default function Settings({ user, setActiveTab, setShowProfile }) {
  const [theme, setTheme] = useState(localStorage.getItem("theme") || "light");
  const [pharmacyName, setPharmacyName] = useState("");

  useEffect(() => {
    // apply saved theme
    const saved = localStorage.getItem("theme") || "light";
    document.body.classList.remove("light-theme", "dark-theme");
    document.body.classList.add(saved + "-theme");
    setTheme(saved);
  }, []);

  // ========== CHANGE THEME ==========
  function changeTheme() {
    const newTheme = theme === "light" ? "dark" : "light";
    setTheme(newTheme);

    document.body.classList.remove("light-theme", "dark-theme");
    document.body.classList.add(newTheme + "-theme");
    localStorage.setItem("theme", newTheme);

    alert("Theme changed to " + newTheme);
  }

  // ========== UPDATE PROFILE ==========
  function updateProfile() {
    // show profile modal in App
    if (setShowProfile) setShowProfile(true);
  }

  // ========== BACKUP DATABASE ==========
  async function backupDatabase() {
    const result = await window.pharmacyApp.backupDatabase();
    if (result.ok) {
      alert("Backup created at:\n" + result.path);
    } else {
      alert("Backup failed:\n" + result.error);
    }
  }

  // ========== RESTORE DATABASE ==========
  async function restoreDatabase() {
    const result = await window.pharmacyApp.restoreDatabase();
    if (result.ok) {
      alert(result.message || "Database restored! Restart the app.");
    } else {
      alert("Restore failed:\n" + result.error);
    }
  }

  // ========== EDIT PHARMACY NAME ==========
  async function savePharmacyName() {
    if (!pharmacyName.trim()) return alert("Enter a valid name");

    const result = await window.pharmacyApp.updateSettings({
      pharmacy_name: pharmacyName,
    });

    if (result.ok) {
      alert("Pharmacy name updated!");
      // refresh app settings (simple)
      window.location.reload();
    } else {
      alert("Failed: " + result.error);
    }
  }

  // ========== VIEW LOGS ==========
  function viewLogs() {
    if (setActiveTab) setActiveTab("logs");
  }

  // ========== USER MANAGEMENT ==========
  function userManagement() {
    if (setActiveTab) setActiveTab("users");
  }

  // ========== LICENSE ==========
  function licenseSettings() {
    alert("License / Activation system coming soon");
  }

  return (
    <div style={styles.container}>
      <h2 style={styles.title}>Settings</h2>

      {/* Visible to all */}
      <div style={styles.section}>
        <h3 style={styles.heading}>General Settings</h3>

        <button style={styles.button} onClick={changeTheme}>
          Change Theme
        </button>

        <button style={styles.button} onClick={updateProfile}>
          Update Profile
        </button>

        <button style={styles.button} onClick={backupDatabase}>
          Backup Database
        </button>

        <button style={styles.button} onClick={restoreDatabase}>
          Restore Database
        </button>
      </div>

      {/* ADMIN ONLY */}
      {user?.role === "admin" && (
        <div style={styles.section}>
          <h3 style={styles.heading}>Admin Controls</h3>

          <div>
            <input
            

              type="text"
              placeholder="New pharmacy name"
              style={{ pointerEvents: "auto" }}

              value={pharmacyName}
              onChange={(e) => setPharmacyName(e.target.value)}
            />
            <button style={styles.button} onClick={savePharmacyName}>
              Save Pharmacy Name
            </button>
          </div>

          <button style={styles.button} onClick={viewLogs}>
            View Logs / Activity History
          </button>

          <button style={styles.button} onClick={userManagement}>
            User Management
          </button>

          <button style={styles.button} onClick={licenseSettings}>
            App License / Activation
          </button>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: {
    padding: "20px",
    fontFamily: "sans-serif",
    maxWidth: "500px",
  },
  title: {
    fontSize: "28px",
    marginBottom: "15px",
  },
  section: {
    marginTop: "20px",
    padding: "15px",
    borderRadius: "10px",
    background: "#f1f1f1",
  },
  heading: {
    fontSize: "20px",
    marginBottom: "10px",
  },
  button: {
    display: "block",
    width: "100%",
    padding: "12px",
    marginBottom: "10px",
    fontSize: "16px",
    borderRadius: "8px",
    border: "1px solid #ccc",
    cursor: "pointer",
  },
  input: {
    width: "100%",
    padding: "10px",
    fontSize: "16px",
    borderRadius: "8px",
    border: "1px solid #ccc",
    marginBottom: "10px",
  },
};

