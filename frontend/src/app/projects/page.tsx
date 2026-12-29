"use client";
import { useEffect, useState } from "react";
import Nav from "@/components/Nav";
import { apiFetch } from "@/lib/api";
import Link from "next/link";
export default function ProjectsPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [objectives, setObjectives] = useState("");
  const [domain, setDomain] = useState("ENERGY");
  const [type, setType] = useState("PROTOTYPE");
  const [launchDate, setLaunchDate] = useState("2025-01-15");
  const [keywords, setKeywords] = useState("IoT, prototype");
  const [msg, setMsg] = useState("");
  const load = () => apiFetch("/api/projects").then(setProjects).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  async function createProject(e: React.FormEvent) {
    e.preventDefault(); setError(""); setMsg("");
    try {
      const p = await apiFetch("/api/projects", { method: "POST", body: JSON.stringify({ title, description, objectives, domain, type, launchDate, keywords: keywords.split(",").map((k) => k.trim()).filter(Boolean), departmentId: 1 }) });
      setMsg("Projet créé: " + p.id); setTitle(""); setDescription(""); setObjectives(""); load();
    } catch (err: any) { setError(err.message); }
  }
  return (
    <><Nav /><div className="container">
      <h1>Mes projets</h1>
      {error && <div className="error">{error}</div>}
      {msg && <div className="success-msg">{msg}</div>}
      <div className="card"><h3>Nouveau projet</h3>
        <form onSubmit={createProject}>
          <div className="row">
            <div className="col">
              <label>Titre</label><input value={title} onChange={(e) => setTitle(e.target.value)} required />
              <label>Domaine</label>
              <select value={domain} onChange={(e) => setDomain(e.target.value)}>
                <option value="ENERGY">ENERGY</option><option value="HEALTH">HEALTH</option><option value="ICT">ICT</option>
                <option value="AGRICULTURE">AGRICULTURE</option><option value="ENVIRONMENT">ENVIRONMENT</option>
              </select>
              <label>Type</label>
              <select value={type} onChange={(e) => setType(e.target.value)}>
                <option value="IDEA">IDEA</option><option value="PROTOTYPE">PROTOTYPE</option>
                <option value="PATENT">PATENT</option><option value="STARTUP">STARTUP</option>
              </select>
              <label>Date de lancement</label><input type="date" value={launchDate} onChange={(e) => setLaunchDate(e.target.value)} />
            </div>
            <div className="col">
              <label>Description</label><textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
              <label>Objectifs</label><textarea value={objectives} onChange={(e) => setObjectives(e.target.value)} rows={2} />
              <label>Mots-clés (virgule)</label><input value={keywords} onChange={(e) => setKeywords(e.target.value)} />
            </div>
          </div>
          <button type="submit">Créer</button>
        </form>
      </div>
      <div className="card"><h3>Liste</h3>
        <table><thead><tr><th>Titre</th><th>Domaine</th><th>Statut</th><th>Avancement</th><th>Actions</th></tr></thead>
          <tbody>{projects.map((p) => (
            <tr key={p.id}><td>{p.title}</td><td>{p.domain}</td>
              <td><span className={`badge ${p.validation_status}`}>{p.validation_status}</span></td>
              <td>{p.progress_stage} ({p.progress_percent}%)</td>
              <td><Link href={`/projects/${p.id}`}>Détails</Link></td></tr>
          ))}</tbody>
        </table>
      </div>
    </div></>
  );
}