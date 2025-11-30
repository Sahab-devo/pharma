import React, { useEffect, useState } from "react";

export default function LogsViewer() {
  const [logs, setLogs] = useState([]);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    loadLogs();
  }, []);

  async function loadLogs() {
    const res = await window.pharmacyApp.readLogs();
    if (res?.ok) setLogs(res.lines || []);
    else alert("Failed to read logs: " + (res?.error || ""));
  }

  async function exportCsv() {
    if (!confirm("Export visible logs to CSV?")) return;
    const payload = {
      filenameHint: "logs_export",
      header: ["line"],
      rows: logs.map(l => [l]),
    };
    const res = await window.pharmacyApp.exportLogsCsv(payload);
    if (res?.ok) alert("Exported to: " + res.path);
    else alert("Export failed: " + (res?.error || ""));
  }

  async function appendTest() {
    const res = await window.pharmacyApp.appendLog("LogsViewer: appended test entry at " + new Date().toISOString());
    if (res?.ok) {
      alert("Appended");
      loadLogs();
    } else alert("Append failed: " + (res?.error || ""));
  }

  const filtered = logs.filter(l => l.toLowerCase().includes(filter.toLowerCase()));

  return (
    <div style={{ padding: 20 }}>
      <h2>Logs Viewer</h2>

      <div style={{ marginBottom: 10 }}>
        <input style={{ padding: 8, width: 300 }} placeholder="filter text" value={filter} onChange={e => setFilter(e.target.value)} />
        <button style={{ marginLeft: 8 }} onClick={() => loadLogs()}>Reload</button>
        <button style={{ marginLeft: 8 }} onClick={appendTest}>Append Test Log</button>
        <button style={{ marginLeft: 8 }} onClick={exportCsv}>Export CSV</button>
      </div>

      <div style={{ maxHeight: 420, overflow: "auto", border: "1px solid #e5e7eb", padding: 8 }}>
        {filtered.length === 0 ? <div>No logs</div> :
          filtered.map((l, i) => <div key={i} style={{ padding: 6, borderBottom: "1px solid #f3f4f6" }}>{l}</div>)}
      </div>
    </div>
  );
}
