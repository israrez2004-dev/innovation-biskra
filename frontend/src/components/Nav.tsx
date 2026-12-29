"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, getToken, logout, isAdminFromMe } from "@/lib/api";

export default function Nav() {
  const [me, setMe] = useState<any>(null);
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    if (!getToken()) return;
    apiFetch("/api/auth/me").then((m) => { setMe(m); setAdmin(isAdminFromMe(m)); }).catch(() => {});
  }, []);
  if (!me) return null;
  return (
    <nav className="nav">
      <Link href="/dashboard" className="brand">Innovation Biskra</Link>
      <Link href="/dashboard">Dashboard</Link>
      <Link href="/projects">Mes projets</Link>
      {admin && <Link href="/admin">Admin</Link>}
      {admin && <Link href="/admin/statistics">Statistiques</Link>}
      {admin && <Link href="/admin/users">Utilisateurs</Link>}
      <span style={{ marginLeft: "auto", color: "#9ca3af", fontSize: 13 }}>{me.email}</span>
      <button onClick={logout} className="secondary" style={{ padding: "4px 10px" }}>Déconnexion</button>
    </nav>
  );
}