# Plateforme Universitaire d'Innovation — Université de Biskra

Mini-projet Master 1 Bases de Données Avancées (2026/2027).

## Stack
- Frontend : Next.js 15 + React 19 + TypeScript
- Backend : Spring Boot 3.4.5 + Java 21 + JWT + BCrypt
- Bases : PostgreSQL 16 (relationnel) + MongoDB 8 (documentaire)
- Déploiement cible : Ubuntu 24.04 + Nginx + systemd (voir deploy/)

## Démarrage rapide sur Windows
1. Démarrer PostgreSQL et MongoDB (services Windows).
2. Double-cliquer `1-start-backend.bat` (port 8000).
3. Double-cliquer `2-start-frontend.bat` (port 3000).
4. Ouvrir http://127.0.0.1:3000

Compte admin de démonstration :
- Email : `admin@innovation.test`
- Mot de passe : `Demo-2026-pass`

## Structure
- db/postgresql : schema, vues, fonctions, triggers, seed (100 users, 50 projets), queries
- db/mongodb : project_details, progress_reports, validation, indexes, pipelines
- backend/ : API REST Spring Boot
- frontend/ : interface Next.js
- deploy/ : Nginx, systemd, guide Ubuntu
- postman/ : collection de tests API
- ETUDE.md, DEMO.md, CHECKLIST.md, CONTRIBUTIONS.md