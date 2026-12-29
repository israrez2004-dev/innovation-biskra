"use client";
import { useEffect, useState } from "react";
import Nav from "@/components/Nav";
import { apiFetch } from "@/lib/api";
export default function Dashboard() {
  const [me, setMe] = useState<any>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    apiFetch("/api/auth/me").then(setMe).catch((e) => setError(e.message));
    apiFetch("/api/projects").then(setProjects).catch(() => {});
  }, []);
  const total = projects.length;
  const approved = projects.filter((p) => p.validation_status === "APPROVED").length;
  return (
    <><Nav />
      <div className="container">
        {error && <div className="error">{error}</div>}
        <h1>Tableau de bord</h1>
        {me && (<div className="card"><h3>Bienvenue, {me.firstName} {me.lastName}</h3><p><b>Email:</b> {me.email}</p><p><b>Rôles:</b> {(me.roles || []).join(", ")}</p></div>)}
        <div className="row">
          <div className="col kpi"><div className="num">{total}</div><div className="label">Mes projets</div></div>
          <div className="col kpi"><div className="num">{approved}</div><div className="label">Projets approuvés</div></div>
        </div>
        <div style={{ marginTop: 16 }}><a href="/projects"><button>Gérer mes projets</button></a></div>
      </div>
    </>
  );
}