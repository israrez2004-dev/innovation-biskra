# ETUDE TECHNIQUE — Plateforme d'Innovation Biskra

## 1. Architecture
Navigateur -> Nginx (80/443) -> Next.js (127.0.0.1:3000) et Spring Boot API (127.0.0.1:8000).
PostgreSQL (5432) et MongoDB (27017) accessibles uniquement aux services autorisés.

## 2. Modèle relationnel (PostgreSQL)
Tables : users, roles, user_roles, faculties, departments, laboratories, projects,
project_members, patents, patent_inventors, startups, labels, project_labels,
validations, history.
Contraintes : PK/FK, CHECK sur pourcentage 0..100, motif obligatoire si rejet,
date_delivrance >= date_depot, transitions de statut contrôlées.

## 3. Collections MongoDB
- project_details : { projectId (unique), technologies[], specifications[{name,value,unit}], resources{hardware[],software[]}, updatedAt }
- progress_reports : { projectId, authorId, title, content, percentage (0..100), stage, milestones[], createdAt }
- sync_errors : journal des échecs d'écriture croisée.

## 4. Intégration des deux bases
- Source de vérité :
  - PostgreSQL : identités, rôles, relations, statuts de validation, avancement courant, décisions.
  - MongoDB : détails techniques variables, rapports d'avancement, métadonnées.
- Lien stable : projectId (UUID PostgreSQL) stocké dans MongoDB.
- Cohérence : contrôle applicatif + journal sync_errors en cas d'échec partiel.

## 5. Exigences avancées PostgreSQL
- 3 vues (dont v_faculty_ranking)
- Procédure stockée : decide_project(uuid, admin_id, decision, reason)
- 3 triggers : audit dans history, mise à jour updated_at, prévention transitions invalides
- Requêtes avancées : GROUP BY, HAVING, FILTER, RANK() OVER(...), sous-requêtes, EXPLAIN ANALYZE
  (Seq Scan vs Bitmap Index Scan sur ix_projects_status)

## 6. Exigences avancées MongoDB
- Validation JSON Schema (validationLevel: strict, validationAction: error)
- Index : unique projectId, (projectId, createdAt), stage, text search
- Pipelines : $match, $group, $project, $sort, $unwind (moyenne par étape, top projets,
  fréquence technologique, taux de réalisation des jalons)

## 7. Sécurité
- Mots de passe BCrypt
- JWT signé (HS256), expiration 24h
- Contrôle des rôles côté serveur (@PreAuthorize / SecurityConfig)
- 404 pour les tiers sur un projet non publié (ne révèle pas l'existence)
- Validation DTO, requêtes paramétrées (JdbcTemplate / PreparedStatement)
- Secrets via variables d'environnement, .env.example fourni

## 8. 20 questions/réponses probables pour la soutenance
1. Pourquoi deux bases ? -> PostgreSQL pour l'intégrité relationnelle et les transactions ;
   MongoDB pour les documents techniques flexibles et les rapports imbriqués.
2. Où est la source de vérité ? -> PostgreSQL pour identités/statuts ; MongoDB pour détails/rapports.
3. Comment liez-vous les deux ? -> Via projectId UUID stable.
4. Que se passe-t-il en cas d'échec partiel ? -> Journalisation dans sync_errors.
5. Expliquez la procédure decide_project. -> Vérifie le rôle admin, enregistre la décision,
   met à jour le statut, le trigger alimente history.
6. À quoi sert RANK() ? -> Classer les facultés en donnant le même rang aux ex æquo.
7. Différence FILTER et WHERE ? -> FILTER agrège conditionnellement dans un GROUP BY.
8. Pourquoi Seq Scan dans EXPLAIN ? -> Table petite (50 lignes) ; avec plus de données,
   Bitmap Index Scan sur ix_projects_status.
9. Expliquez un pipeline MongoDB. -> $match filtre, $group agrège, $unwind éclate un tableau.
10. Comment validez-vous les documents ? -> JSON Schema strict.
11. Comment évitez-vous l'injection SQL ? -> Requêtes paramétrées JdbcTemplate/JPA.
12. Comment protégez-vous les inventions non publiées ? -> Contrôle d'accès + 404.
13. Pourquoi BCrypt ? -> Hachage lent avec sel, résistant au brute force.
14. Pourquoi JWT ? -> API stateless, facile à utiliser avec Next.js.
15. Comment calculez-vous les statistiques ? -> Requêtes SQL + agrégation MongoDB,
    aucune valeur codée en dur.
16. Comment exportez-vous le CSV ? -> Endpoint admin protégé, génération streaming.
17. Quels triggers avez-vous créés ? -> Audit history, updated_at, transitions.
18. Quelles vues avez-vous créées ? -> Vues d'agrégation pour dashboard/classement.
19. Comment déployez-vous en production locale ? -> Nginx + systemd, fichiers fournis.
20. Limites et améliorations ? -> Notifications, HTTPS obligatoire, rate limiting, rôles plus fins.