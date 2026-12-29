"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Nav from "@/components/Nav";
import { apiFetch } from "@/lib/api";
export default function ProjectDetail() {
  const params = useParams();
  const id = params.id as string;
  const [p, setP] = useState<any>(null);
  const [progress, setProgress] = useState<any[]>([]);
  const [decisions, setDecisions] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [stage, setStage] = useState("PROTOTYPE");
  const [percentage, setPercentage] = useState(50);
  const [rTitle, setRTitle] = useState("Progress update");
  const [rContent, setRContent] = useState("");
  const load = async () => {
    try {
      setP(await apiFetch(`/api/projects/${id}`));
      setProgress(await apiFetch(`/api/projects/${id}/progress`));
      setDecisions(await apiFetch(`/api/projects/${id}/decisions`));
    } catch (e: any) { setError(e.message); }
  };
  useEffect(() => { if (id) load(); }, [id]);
  async function submit() { setError(""); setMsg(""); try { await apiFetch(`/api/projects/${id}/submit`, { method: "POST" }); setMsg("Projet soumis"); load(); } catch (e: any) { setError(e.message); } }
  async function addProgress(e: React.FormEvent) {
    e.preventDefault(); setError(""); setMsg("");
    try { await apiFetch(`/api/projects/${id}/progress`, { method: "POST", body: JSON.stringify({ title: rTitle, content: rContent, percentage: Number(percentage), stage }) }); setMsg("Rapport ajouté"); setRContent(""); load(); } catch (e: any) { setError(e.message); }
  }
  return (
    <><Nav /><div className="container">
      {error && <div className="error">{error}</div>}
      {msg && <div className="success-msg">{msg}</div>}
      {p && (<div className="card"><h1>{p.title}</h1>
        <p><b>Domaine:</b> {p.domain} | <b>Type:</b> {p.type}</p>
        <p><b>Statut:</b> <span className={`badge ${p.validation_status}`}>{p.validation_status}</span></p>
        <p><b>Avancement:</b> {p.progress_stage} ({p.progress_percent}%)</p>
        <p><b>Description:</b> {p.description}</p>
        <p><b>Objectifs:</b> {p.objectives}</p>
        {(p.validation_status === "DRAFT" || p.validation_status === "REJECTED") ? (<button onClick={submit}>Soumettre</button>) : null}
      </div>)}
      <div className="card"><h3>Rapports d'avancement (MongoDB)</h3>
        <form onSubmit={addProgress}>
          <div className="row">
            <div className="col"><label>Titre</label><input value={rTitle} onChange={(e) => setRTitle(e.target.value)} required />
              <label>Contenu</label><textarea value={rContent} onChange={(e) => setRContent(e.target.value)} rows={2} required /></div>
            <div className="col"><label>Étape</label>
              <select value={stage} onChange={(e) => setStage(e.target.value)}>
                <option value="IDEA">IDEA</option><option value="PROTOTYPE">PROTOTYPE</option>
                <option value="TESTING">TESTING</option><option value="MARKET">MARKET</option>
              </select>
              <label>Pourcentage</label><input type="number" min={0} max={100} value={percentage} onChange={(e) => setPercentage(Number(e.target.value))} /></div>
          </div>
          <button type="submit">Ajouter</button>
        </form>
        <table style={{ marginTop: 16 }}><thead><tr><th>Date</th><th>Titre</th><th>Étape</th><th>%</th><th>Contenu</th></tr></thead>
          <tbody>{progress.map((r: any) => (
            <tr key={r._id}><td>{new Date(r.createdAt).toLocaleString()}</td><td>{r.title}</td><td>{r.stage}</td><td>{r.percentage}%</td><td>{r.content}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <div className="card"><h3>Décisions de validation</h3>
        {decisions.length === 0 ? <p>Aucune décision</p> : (
          <table><thead><tr><th>Date</th><th>Décision</th><th>Motif</th></tr></thead>
            <tbody>{decisions.map((d: any) => (
              <tr key={d.id}><td>{new Date(d.decided_at).toLocaleString()}</td>
                <td><span className={`badge ${d.decision}`}>{d.decision}</span></td><td>{d.reason || "-"}</td></tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </div></>
  );
}