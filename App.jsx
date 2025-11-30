// REVISED src/renderer/App.jsx (Security & Navigation Fixes)
import React, { useState, useMemo } from "react";

import {
  FiHome, FiUsers, FiBox, FiShoppingCart,
  FiBarChart2, FiSettings, FiLogOut, FiTruck, FiUserPlus, // Added Icons
} from "react-icons/fi";

import { PageContainer, Card, Title } from "./components/UI";
import LoginScreen from "./screens/LoginScreen";

import { DashboardScreen } from "./screens/DashboardScreen";
import { PatientsScreen } from "./screens/PatientsScreen";
import { MedicinesScreen } from "./screens/MedicinesScreen";
import { SalesScreen } from "./screens/SalesScreen";
import { ReportsScreen } from "./screens/ReportsScreen";
import { StockOverviewScreen } from "./screens/StockOverviewScreen";
// Ensure these screens are imported:
import { SuppliersScreen } from "./screens/SuppliersScreen"; 
import Settings from "./screens/Settings";
import UserManagement from "./screens/UserManagement";


const ALL_NAV_ITEMS = [
  { key: "dashboard", label: "Dashboard", icon: <FiHome />, roles: ["admin", "user"] },
  { key: "patients", label: "Patients", icon: <FiUsers />, roles: ["admin", "user"] },
  { key: "medicines", label: "Medicines", icon: <FiBox />, roles: ["admin", "user"] },
  { key: "sales", label: "Sales", icon: <FiShoppingCart />, roles: ["admin", "user"] },
  { key: "stock", label: "Stock", icon: <FiBox />, roles: ["admin", "user"] },
  { key: "suppliers", label: "Suppliers", icon: <FiTruck />, roles: ["admin", "user"] }, // Added Supplier item
  { key: "reports", label: "Reports", icon: <FiBarChart2 />, roles: ["admin", "user"] },
  { key: "settings", label: "Settings", icon: <FiSettings />, roles: ["admin"] },
  { key: "admin", label: "Users", icon: <FiUserPlus />, roles: ["admin"] }, // Renamed/restricted for Admin
];

export default function App() {
  const [active, setActive] = useState("dashboard");
  // FIX: Start with null to enforce login on app start
  const [user, setUser] = useState(null); 

  // FIX: Remove all useEffect hooks that read/write 'pharmacy_user' to localStorage.
  // The session is now strictly in-memory (user state).

  const handleLogin = async ({ username, password }) => {
    // Assuming window.pharmacyApp.login is the IPC bridge to auth:login in main.js
    try {
      const result = await window.pharmacyApp.login({ username, password }); 
      if (result.ok) {
        // The user object MUST contain the role property from main.js!
        setUser(result.user);
        return { ok: true };
      }
      return { ok: false, error: result.error || 'Invalid credentials' };
    } catch (e) {
      console.error("IPC Login Failed:", e);
      return { ok: false, error: 'System error during login.' };
    }
  };
  
  // FIX: Filter navigation items based on the user's role
  const visibleNavItems = useMemo(() => {
    if (!user) return [];
    return ALL_NAV_ITEMS.filter(item => 
      item.roles.includes(user.role)
    );
  }, [user]);

  // LOGIN CHECK
  if (!user) {
    return (
      <LoginScreen
        onLogin={handleLogin}
        // Remove onLocalLogin completely as it bypasses the backend security
      />
    );
  }
useEffect(() => {
  async function checkExp() {
    const res = await window.pharmacyApp.checkExpiry();
    if (!res.ok) return;

    const { expired, exp7, exp30 } = res;

    let msg = "";
    if (expired.length > 0) msg += `${expired.length} medicines are EXPIRED!\n`;
    if (exp7.length > 0) msg += `${exp7.length} medicines expiring in NEXT 7 DAYS.\n`;
    if (exp30.length > 0) msg += `${exp30.length} medicines expiring in NEXT 30 DAYS.\n`;

    if (msg.length > 0) {
      alert(msg);
    }
  }

  if (user) checkExp();
}, [user]);

  function renderContent() {
    switch (active) {
      case "dashboard": return <DashboardScreen />;
      case "patients": return <PatientsScreen />;
      case "medicines": return <MedicinesScreen />;
      case "sales": return <SalesScreen />;
      case "stock": return <StockOverviewScreen />;
      case "suppliers": return <SuppliersScreen />; // Add the new screen route
      case "reports": return <ReportsScreen />;
      case "settings": return <Settings />;
      case "admin": return <UserManagement currentUser={user} />; // Pass user for context
      default: return ( <PageContainer><Card><Title>Welcome</Title></Card></PageContainer> );
    }
  }

  // MAIN LAYOUT
  return (
    <div style={{ display: "flex", height: "100vh", fontFamily: "Inter, sans-serif" }}>
      {/* Sidebar */}
      <div style={{ width: 240, background: "#1A73E8", color: "#fff", display: "flex", flexDirection: "column", padding: 18 }}>
        <div style={{ marginBottom: 22, textAlign: "center" }}><div style={{ fontWeight: 700, fontSize: 18 }}>Pharmacy</div><div style={{ fontSize: 12, opacity: 0.9 }}>Management</div></div>

        <nav style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
          {/* Use the FILTERED list */}
          {visibleNavItems.map((n) => (
            <button
              key={n.key}
              onClick={() => setActive(n.key)}
              style={{
                display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", borderRadius: 10,
                background: active === n.key ? "#fff" : "transparent",
                color: active === n.key ? "#1A73E8" : "#ffffff",
                border: "none", cursor: "pointer", fontWeight: active === n.key ? 700 : 500,
              }}
            >
              <div style={{ fontSize: 18 }}>{n.icon}</div>
              <div style={{ fontSize: 15 }}>{n.label}</div>
            </button>
          ))}
        </nav>

        {/* Logout */}
        <button
          onClick={() => setUser(null)} // Clear user state to force re-login
          style={{ width: "100%", background: "transparent", color: "#fff", border: "1px solid rgba(255,255,255,0.12)", padding: "10px 12px", borderRadius: 10, cursor: "pointer", display: "flex", gap: 8, alignItems: "center" }}
        >
          <FiLogOut /><span style={{ fontWeight: 600 }}>Logout ({user.username})</span>
        </button>
      </div>

      {/* Main content */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", background: "#F5F7FA" }}>
        {/* Topbar */}
        <div style={{ height: 72, display: "flex", alignItems: "center", padding: "0 24px", borderBottom: "1px solid #e6eef9", background: "#ffffff" }}>
          <div style={{ flex: 1 }}><strong style={{ fontSize: 18 }}>Pharmacy Management</strong><div style={{ fontSize: 12, color: "#6b7280" }}>{user.role.toUpperCase()} access</div></div>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}><span style={{ color: "#6b7280", fontSize: 13 }}>{user.username}</span></div>
        </div>
        {/* Content */}
        <div style={{ padding: 24, overflowY: "auto" }}>{renderContent()}</div>
      </div>
    </div>
  );
}