// src/renderer/components/UI.jsx
import React from "react";

/*
  Small UI kit: Theme object + Card, Button, SecondaryButton, Input, PageContainer
  Use inline styles so you can paste quickly without changing CSS files.
*/

export const theme = {
  colors: {
    primary: "#1A73E8",
    primaryDark: "#174f9f",
    bg: "#F5F7FA",
    card: "#ffffff",
    text: "#111827",
    muted: "#6b7280",
    border: "#e5e7eb",
  },
  spacing: {
    pagePadding: 30,
    cardPadding: 20,
    radius: 12,
  },
  fontFamily: "Inter, sans-serif",
};

export function PageContainer({ children, style }) {
  return (
    <div
      style={{
        flex: 1,
        padding: theme.spacing.pagePadding,
        background: theme.colors.bg,
        minHeight: "100vh",
        fontFamily: theme.fontFamily,
        boxSizing: "border-box",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function Card({ children, style }) {
  return (
    <div
      style={{
        background: theme.colors.card,
        padding: theme.spacing.cardPadding,
        borderRadius: theme.spacing.radius,
        boxShadow: "0 2px 10px rgba(16,24,40,0.06)",
        marginBottom: 20,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function PrimaryButton({ children, onClick, style, type = "button" }) {
  return (
    <button
      type={type}
      onClick={onClick}
      style={{
        background: theme.colors.primary,
        color: "#fff",
        border: "none",
        padding: "10px 16px",
        borderRadius: 10,
        fontWeight: 600,
        cursor: "pointer",
        fontSize: 14,
        ...style,
      }}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({ children, onClick, style, type = "button" }) {
  return (
    <button
      type={type}
      onClick={onClick}
      style={{
        background: "#fff",
        color: theme.colors.primary,
        border: "1px solid ${theme.colors.primary}",
        padding: "8px 14px",
        borderRadius: 10,
        fontWeight: 600,
        cursor: "pointer",
        fontSize: 13,
        ...style,
      }}
    >
      {children}
    </button>
  );
}

export function Input({ value, onChange, placeholder, type = "text", style }) {
  return (
    <input
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      type={type}
      style={{
        width: "100%",
        padding: "10px 12px",
        borderRadius: 8,
        border: "1px solid ${theme.colors.border}",
        fontSize: 14,
        outline: "none",
        boxSizing: "border-box",
        ...style,
      }}
    />
  );
}

export function Title({ children, style }) {
  return (
    <h1 style={{ margin: 0, fontSize: 22, color: theme.colors.text, fontWeight: 700, ...style }}>
      {children}
    </h1>
  );
}