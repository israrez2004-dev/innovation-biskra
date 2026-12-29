"use client";
import { useEffect, useState } from "react";
import Nav from "@/components/Nav";
import { apiFetch, getToken } from "@/lib/api";
export default function AdminProjects() {
  const [projects, setProjects] = useState<any[]>([]);
  const [status, setStatus] = useState("");
  const [domain, setDomain] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  async function load() {
    setError("");
    try {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (domain) params.set("domain", domain);
      const q = params.toString();
      setProjects(await apiFetch(`/api/admin/projects${q ? "?" + q : ""}`));
    } catch (e: any) { setError(e.message); }
  }
  useEffect(() => { load(); }, []);
  async function decide(id: string, decision: "APPROVED" | "REJECTED") {
    setError(""); setMsg("");
    try {
      let reason = "";
      if (decision === "REJECTED") { reason = prompt("Motif du rejet (obligatoire):") || ""; if (!reason.trim()) { alert("Motif obligatoire"); return; } }
      else { reason = "Validé par administration"; }
      await apiFetch(`/api/projects/${id}/status`, { method: "PATCH", body: JSON.stringify({ decision, reason }) });
      setMsg(`Projet ${decision}`); load();
    } catch (e: any) { setError(e.message); }
  }
  async function exportCsv() {
    try {
      const token = getToken();
      const res = await fetch("/api/admin/export/projects.csv", { headers: { Authorization: `Bearer ${token}` } });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = "projects.csv"; a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) { setError(e.message); }
  }
  return (
    <><Nav /><div className="container">
      <h1>Administration — Projets</h1>
      {error && <div className="error">{error}</div>}
      {msg && <div className="success-msg">{msg}</div>}
      <div className="card row">
        <div className="col"><label>Statut</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Tous</option><option value="DRAFT">DRAFT</option><option value="SUBMITTED">SUBMITTED</option>
            <option value="APPROVED">APPROVED</option><option value="REJECTED">REJECTED</option>
          </select></div>
        <div className="col"><label>Domaine</label>
          <select value={domain} onChange={(e) => setDomain(e.target.value)}>
            <option value="">Tous</option><option value="ENERGY">ENERGY</option><option value="HEALTH">HEALTH</option>
            <option value="ICT">ICT</option><option value="AGRICULTURE">AGRICULTURE</option><option value="ENVIRONMENT">ENVIRONMENT</option>
          </select></div>
        <div className="col" style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
          <button onClick={load}>Filtrer</button>
          <button className="secondary" onClick={exportCsv}>Exporter CSV</button>
        </div>
      </div>
      <div className="card"><table>
        <thead><tr><th>Titre</th><th>Faculté</th><th>Domaine</th><th>Type</th><th>Statut</th><th>Progression</th><th>Actions</th></tr></thead>
        <tbody>{projects.map((p) => (
          <tr key={p.id}><td>{p.title}</td><td>{p.faculty_name}</td><td>{p.domain}</td><td>{p.type}</td>
            <td><span className={`badge ${p.validation_status}`}>{p.validation_status}</span></td>
            <td>{p.progress_stage} ({p.progress_percent}%)</td>
            <td>{p.validation_status === "SUBMITTED" && (<>
              <button className="success" style={{ marginRight: 6 }} onClick={() => decide(p.id, "APPROVED")}>Approuver</button>
              <button className="danger" onClick={() => decide(p.id, "REJECTED")}>Rejeter</button>
            </>)}</td></tr>
        ))}</tbody>
      </table></div>
    </div></>
  );
}