"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, setToken } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("admin@innovation.test");
  const [password, setPassword] = useState("Demo-2026-pass");
  const [firstName, setFirstName] = useState("Ali");
  const [lastName, setLastName] = useState("Benali");
  const [personStatus, setPersonStatus] = useState("STUDENT");
  const [speciality, setSpeciality] = useState("");
  const [levelGrade, setLevelGrade] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(""); setLoading(true);
    try {
      if (mode === "login") {
        const res = await apiFetch("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
        setToken(res.token); router.push("/dashboard");
      } else {
        const res = await apiFetch("/api/auth/register", { method: "POST", body: JSON.stringify({ email, password, firstName, lastName, personStatus, speciality, levelGrade }) });
        setToken(res.token); router.push("/dashboard");
      }
    } catch (err: any) { setError(err.message || "Erreur"); }
    finally { setLoading(false); }
  }

  return (
    <div className="container" style={{ maxWidth: 480, marginTop: 60 }}>
      <h1 style={{ textAlign: "center" }}>Plateforme Innovation</h1>
      <p style={{ textAlign: "center", color: "#6b7280" }}>Université de Biskra</p>
      <div className="card">
        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <button className={mode === "login" ? "" : "secondary"} onClick={() => setMode("login")}>Connexion</button>
          <button className={mode === "register" ? "" : "secondary"} onClick={() => setMode("register")}>Inscription</button>
        </div>
        {error && <div className="error">{error}</div>}
        <form onSubmit={submit}>
          <label>Email</label>
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required />
          <label>Mot de passe</label>
          <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required />
          {mode === "register" && (<>
            <label>Prénom</label><input value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
            <label>Nom</label><input value={lastName} onChange={(e) => setLastName(e.target.value)} required />
            <label>Statut</label>
            <select value={personStatus} onChange={(e) => setPersonStatus(e.target.value)}>
              <option value="STUDENT">Étudiant</option><option value="DOCTORANT">Doctorant</option><option value="RESEARCHER">Chercheur</option>
            </select>
            <label>Spécialité</label><input value={speciality} onChange={(e) => setSpeciality(e.target.value)} />
            <label>Niveau / Grade</label><input value={levelGrade} onChange={(e) => setLevelGrade(e.target.value)} />
          </>)}
          <button type="submit" disabled={loading}>{loading ? "..." : mode === "login" ? "Se connecter" : "Créer un compte"}</button>
        </form>
      </div>
    </div>
  );
}