"use client";
import { useEffect, useState } from "react";
import Nav from "@/components/Nav";
import { apiFetch } from "@/lib/api";
export default function StatsPage() {
  const [stats, setStats] = useState<any>(null);
  const [error, setError] = useState("");
  useEffect(() => { apiFetch("/api/statistics").then(setStats).catch((e) => setError(e.message)); }, []);
  if (error) return <><Nav /><div className="container"><div className="error">{error}</div></div></>;
  if (!stats) return <><Nav /><div className="container">Chargement...</div></>;
  return (
    <><Nav /><div className="container">
      <h1>Statistiques</h1>
      <div className="row">
        <div className="col kpi"><div className="num">{stats.inventors}</div><div className="label">Inventeurs</div></div>
        <div className="col kpi"><div className="num">{stats.projects}</div><div className="label">Projets</div></div>
        <div className="col kpi"><div className="num">{stats.approvedProjects}</div><div className="label">Projets approuvés</div></div>
        <div className="col kpi"><div className="num">{stats.labels}</div><div className="label">Labels</div></div>
        <div className="col kpi"><div className="num">{stats.filedPatents}</div><div className="label">Brevets déposés</div></div>
        <div className="col kpi"><div className="num">{stats.grantedPatents}</div><div className="label">Brevets délivrés</div></div>
        <div className="col kpi"><div className="num">{stats.startups}</div><div className="label">Startups</div></div>
      </div>
      <div className="card"><h3>Classement des facultés (RANK)</h3>
        <table><thead><tr><th>Position</th><th>Faculté</th><th>Projets approuvés</th></tr></thead>
          <tbody>{(stats.facultyRanking || []).map((r: any, i: number) => (
            <tr key={i}><td>{r.position}</td><td>{r.faculty}</td><td>{r.approved_projects}</td></tr>
          ))}</tbody></table></div>
      <div className="card"><h3>Répartition par faculté</h3>
        <table><thead><tr><th>Faculté</th><th>Total</th></tr></thead>
          <tbody>{(stats.byFaculty || []).map((r: any, i: number) => (
            <tr key={i}><td>{r.faculty}</td><td>{r.total}</td></tr>
          ))}</tbody></table></div>
      <div className="card"><h3>Répartition par domaine</h3>
        <table><thead><tr><th>Domaine</th><th>Total</th></tr></thead>
          <tbody>{(stats.byDomain || []).map((r: any, i: number) => (
            <tr key={i}><td>{r.domain}</td><td>{r.total}</td></tr>
          ))}</tbody></table></div>
      <div className="card"><h3>Évolution annuelle</h3>
        <table><thead><tr><th>Année</th><th>Total</th></tr></thead>
          <tbody>{(stats.yearlyEvolution || []).map((r: any, i: number) => (
            <tr key={i}><td>{r.year}</td><td>{r.total}</td></tr>
          ))}</tbody></table></div>
      <div className="card"><h3>Moyenne d'avancement par étape (MongoDB)</h3>
        <table><thead><tr><th>Étape</th><th>Moyenne %</th><th>Rapports</th></tr></thead>
          <tbody>{(stats.avgProgressByStageMongo || []).map((r: any, i: number) => (
            <tr key={i}><td>{r._id}</td><td>{r.avgProgress?.toFixed?.(1) ?? r.avgProgress}</td><td>{r.totalReports}</td></tr>
          ))}</tbody></table></div>
    </div></>
  );
}