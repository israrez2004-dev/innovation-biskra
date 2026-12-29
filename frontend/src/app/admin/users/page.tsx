"use client";
import { useEffect, useState } from "react";
import Nav from "@/components/Nav";
import { apiFetch } from "@/lib/api";
export default function AdminUsers() {
  const [users, setUsers] = useState<any[]>([]);
  const [error, setError] = useState("");
  const load = () => apiFetch("/api/admin/users").then(setUsers).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  async function toggle(u: any) {
    try { await apiFetch(`/api/admin/users/${u.id}`, { method: "PATCH", body: JSON.stringify({ enabled: !u.enabled }) }); load(); }
    catch (e: any) { setError(e.message); }
  }
  return (
    <><Nav /><div className="container">
      <h1>Utilisateurs</h1>
      {error && <div className="error">{error}</div>}
      <div className="card"><table>
        <thead><tr><th>ID</th><th>Email</th><th>Nom</th><th>Rôles</th><th>Actif</th><th>Action</th></tr></thead>
        <tbody>{users.map((u) => (
          <tr key={u.id}><td>{u.id}</td><td>{u.email}</td><td>{u.first_name} {u.last_name}</td>
            <td>{u.roles || "-"}</td><td>{u.enabled ? "Oui" : "Non"}</td>
            <td><button className={u.enabled ? "danger" : "success"} onClick={() => toggle(u)}>{u.enabled ? "Désactiver" : "Activer"}</button></td></tr>
        ))}</tbody>
      </table></div>
    </div></>
  );
}