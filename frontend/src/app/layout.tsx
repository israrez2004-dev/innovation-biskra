import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Plateforme Innovation - Université de Biskra", description: "Recensement des inventeurs et porteurs de projets" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="fr"><body>{children}</body></html>);
}