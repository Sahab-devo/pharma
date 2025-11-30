// LoginScreen.jsx — Final Secure Version

import React, { useState } from "react";
import { Card, Input, PrimaryButton } from "../components/UI";

export default function LoginScreen({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState("");

  async function handleLogin(e) {
    e.preventDefault();
    setStatus("");

    if (!username.trim() || !password.trim()) {
      setStatus("Username and password required.");
      return;
    }

    setStatus("Checking...");

    try {
      // Send correct format to backend
      const res = await window.pharmacyApp.login({
        username: username.trim(),
        password: password.trim(),
      });

      if (!res || !res.ok) {
        setStatus("Invalid username or password.");
        return;
      }

      // Success = pass user object to App.jsx
      onLogin(res.user);
    } catch (err) {
      console.error("Login error:", err);
      setStatus("System error. Try again.");
    }
  }

  return (
    <div
      style={{
        width: "100%",
        height: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#F5F7FA",
        fontFamily: "Inter, sans-serif",
        padding: 20,
      }}
    >
      <Card style={{ width: 380 }}>
        <h2 style={{ margin: 0, marginBottom: 12 }}>Login</h2>
        <p style={{ color: "#6b7280", marginBottom: 20 }}>
          Enter your admin / user credentials
        </p>

        <form
       
  style={{ display: "flex", flexDirection: "column", gap: 14 }}
>
  <Input
    placeholder="Username"
    value={username}
    onChange={(e) => setUsername(e.target.value)}
  />

  <Input
    placeholder="Password"
    type="password"
    value={password}
    onChange={(e) => setPassword(e.target.value)}
  />

  {/* Button MUST NOT be type="submit" */}
  <PrimaryButton type="button" onClick={handleLogin}>
    Login
  </PrimaryButton>

  {status && (
    <div style={{ marginTop: 8, color: "#EF4444", fontSize: 14 }}>
      {status}
    </div>
  )}
</form>

        
      </Card>
    </div>
  );
}
