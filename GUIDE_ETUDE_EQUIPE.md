# Guide d’étude et de soutenance
## Plateforme universitaire d’innovation — Université de Biskra, Master 1 BDA, 2026/2027

> **À lire d’abord.** Les points marqués **⚠ À vérifier** doivent être contrôlés dans le dépôt Git avant la soutenance. On ne présente à l’enseignant que ce qu’on a vu fonctionner.

---

## 1. Résumé exécutif

**Objectif.** Recenser les inventeurs, brevets, prototypes et porteurs de projets de startups de l’université, faire valider les déclarations par un administrateur et produire des statistiques.

**Deux rôles.**
- **USER** : s’inscrit, déclare un projet, le complète, le soumet et suit la décision.
- **ADMIN** : valide ou rejette avec motif, filtre, gère les comptes, consulte les statistiques et exporte en CSV.

**Cycle de vie d’un projet :** `DRAFT` → `SUBMITTED` → `APPROVED` ou `REJECTED`.

**Où trouver chaque partie**

| Partie | Emplacement | Contenu |
|---|---|---|
| Base relationnelle | `db/postgresql/` | schéma, vues, procédure, triggers, seed, requêtes |
| Base documentaire | `db/mongodb/` | collections, validation, index, seed, pipelines |
| API | `backend/` | Spring Boot 3.4.5, Java 21 |
| Interface | `frontend/` | Next.js 15, React 19, TypeScript |
| Déploiement | `deploy/` | Nginx, systemd, guide Ubuntu |
| Lancement Windows | `1-start-backend.bat`, `2-start-frontend.bat` | démarrage local |

**Données de démonstration (PostgreSQL, à l’installation) :** 100 utilisateurs, 50 projets (30 approuvés, 8 rejetés, 7 soumis, 5 brouillons), 20 brevets, 12 startups, 38 validations, 123 lignes d’historique. Ces chiffres évoluent dès qu’on utilise l’application.

---

## 2. Architecture

```mermaid
flowchart TD
    B[Navigateur] --> N["Next.js 15<br/>127.0.0.1:3000"]
    N -- "rewrite /api/*" --> S["Spring Boot<br/>127.0.0.1:8000"]
    S --> P[("PostgreSQL 16<br/>:5432")]
    S --> M[("MongoDB 8<br/>:27017")]
```

**En local (Windows)**, Next.js relaie lui-même `/api/*`. **Sur Ubuntu**, Nginx est placé devant : `/` va vers le port 3000 et `/api/` vers le port 8000.

**Exemple de flux : l’admin approuve un projet**

1. La page `/admin` envoie `PATCH /api/projects/{id}/status` avec l’en-tête `Authorization: Bearer <token>`.
2. Next.js transmet la requête à Spring Boot.
3. `JwtAuthFilter` vérifie la signature et l’expiration du jeton.
4. Spring Security vérifie le rôle ADMIN.
5. `AdminController` exécute `CALL decide_project(...)`.
6. La procédure vérifie le rôle et le statut, insère dans `validations`, met à jour `projects`.
7. Les triggers datent la modification et écrivent dans `history`.
8. L’API répond et l’interface se rafraîchit.

Pour les détails techniques et les rapports d’avancement, le service passe par MongoDB avec le même `projectId`.

---

## 3. Les deux bases

### 3.1 Pourquoi deux bases ?

- **PostgreSQL** convient aux données structurées et liées : clés étrangères, contraintes, transactions.
- **MongoDB** convient aux données variables : un projet de santé et un projet d’énergie n’ont pas les mêmes caractéristiques techniques. Des tableaux et sous-documents évitent de créer des colonnes souvent vides.

### 3.2 Tables PostgreSQL

| Table | Rôle |
|---|---|
| `users`, `roles`, `user_roles` | comptes et rôles (relation N–N) |
| `faculties`, `departments`, `laboratories` | organisation universitaire |
| `projects` | projet : statut, progression, porteur |
| `project_members` | membres et encadrants |
| `patents`, `patent_inventors` | brevets et inventeurs |
| `startups` | au plus une startup par projet |
| `labels`, `project_labels` | labels attribués |
| `validations` | décisions de l’admin, avec motif |
| `history` | audit des changements d’état |

**⚠ À vérifier :** dans le schéma du lot 1, `sync_errors` est aussi une **table PostgreSQL**. Vérifiez si l’application écrit dans cette table, dans la collection MongoDB, ou les deux.

**Relations principales :** faculté 1–N départements ; utilisateur 1–N projets ; projet 1–N membres, brevets, validations ; brevet N–N utilisateurs ; projet 1–0..1 startup ; projet N–N labels.

**Contraintes à citer**
- clés primaires, clés étrangères, unicité de l’e-mail ;
- `progress_percent` entre 0 et 100 ;
- motif obligatoire pour un rejet ;
- statuts : `DRAFT`, `SUBMITTED`, `APPROVED`, `REJECTED` ;
- progression : `IDEA`, `STUDY`, `PROTOTYPE`, `TESTING`, `MARKET`.

**Index :** e-mail, porteur, département, `(validation_status, launch_date)` nommé `ix_projects_status`, mots-clés (GIN).

### 3.3 Collections MongoDB

**`project_details`** (un document par projet, `projectId` unique)
- `technologies[]`
- `specifications[{name, value, unit}]`
- `resources{hardware[], software[]}`
- `updatedAt`

**`progress_reports`** (plusieurs par projet)
- `projectId`, titre, contenu
- `percentage` (0 à 100), `stage`
- `milestones[]`, `createdAt`

**`sync_errors`** : journal des échecs de synchronisation.

**⚠ À vérifier :** ouvrez un document dans MongoDB Compass et notez les noms exacts des champs.

### 3.4 Intégration et source de vérité

`projects.id` (UUID) est repris comme `projectId` dans MongoDB. Il n’existe **pas de clé étrangère entre les deux bases** : c’est l’application qui garantit la cohérence.

| Donnée | Source de vérité |
|---|---|
| Identités, rôles | PostgreSQL |
| Statuts, validations | PostgreSQL |
| Avancement courant | PostgreSQL |
| Détails techniques, rapports | MongoDB |

**Échec partiel.** Il n’y a pas de transaction commune. Si une écriture échoue, l’erreur est journalisée dans `sync_errors`. La journalisation **ne répare pas** automatiquement : la correction reste manuelle.

---

## 4. Exigences avancées

### 4.1 Vues

Une vue est une requête enregistrée, interrogée comme une table.

| Vue | Utilité |
|---|---|
| `v_project_details` | projet avec porteur, département et faculté |
| `v_faculty_ranking` | classement des facultés par projets approuvés |
| `v_dashboard_totals` | indicateurs globaux sur les projets approuvés |

### 4.2 Procédure `decide_project`

```sql
CALL decide_project('00000000-0000-4000-8000-000000000040', 1, 'REJECTED', 'Dossier incomplet');
```

Elle :
1. vérifie que `admin_id` est un administrateur actif ;
2. verrouille le projet (`SELECT ... FOR UPDATE`) pour éviter deux décisions simultanées ;
3. exige le statut `SUBMITTED` ;
4. insère la décision dans `validations` ;
5. renseigne `app.user_id` pour l’audit, puis met à jour le statut.

Tout se fait dans la transaction de l’appelant : si une étape échoue, rien n’est conservé.

### 4.3 Triggers

| Trigger | Moment | Effet |
|---|---|---|
| Mise à jour de `updated_at` (`users`, `projects`) | avant modification | date la modification |
| `trg_projects_history` | après changement de statut ou d’étape | ancien et nouveau JSONB dans `history` |
| Prévention des transitions invalides | avant modification du statut | refuse par exemple `DRAFT` → `APPROVED` |

**⚠ À vérifier absolument :** le `triggers.sql` du lot 1 livré au départ ne contenait **pas** le trigger de transition. Contrôlez qu’il a été ajouté :

```sql
SELECT tgname, tgrelid::regclass FROM pg_trigger WHERE NOT tgisinternal;
```

S’il est absent, parlez de **deux** triggers (l’énoncé en demande deux).

### 4.4 RANK, FILTER, GROUP BY, HAVING

```sql
SELECT faculty_name,
       count(*) FILTER (WHERE validation_status = 'APPROVED') AS approuves,
       count(*) FILTER (WHERE validation_status = 'REJECTED') AS rejetes
FROM v_project_details
GROUP BY faculty_name;
```

- `GROUP BY` regroupe les lignes.
- `HAVING` filtre les groupes (`WHERE` filtre les lignes avant le regroupement).
- `FILTER` compte seulement les lignes qui respectent une condition.
- `RANK()` classe : deux ex æquo à la 4ᵉ place sont suivis du rang 6.

Jointures et sous-requêtes (`NOT EXISTS`, moyenne par domaine) sont dans `queries.sql`.

### 4.5 EXPLAIN ANALYZE

`EXPLAIN ANALYZE` **exécute** la requête et affiche le plan réel.

- Sur 50 lignes, PostgreSQL choisit un **Seq Scan** : lire toute la petite table coûte moins que passer par l’index.
- En désactivant le parcours séquentiel pour l’expérience (`SET LOCAL enable_seqscan = off`), on obtient un **Bitmap Index Scan** sur `ix_projects_status`.
- Avec beaucoup plus de données et une condition sélective, l’index devient intéressant.

### 4.6 MongoDB : validation, index, pipelines

- **Validation JSON Schema :** le serveur refuse un document invalide, par exemple un pourcentage supérieur à 100.
- **Index :** unique sur `projectId` ; `projectId + createdAt` ; `stage` ; index texte.
- **Pipelines :**

| Pipeline | Étapes principales |
|---|---|
| Moyenne d’avancement par étape | `$group`, `$project`, `$sort` |
| Top 5 des projets | `$sort`, `$group`, `$limit` |
| Fréquence des technologies | `$unwind`, `$group`, `$sort` |
| Taux de réalisation des jalons | `$unwind`, `$group`, `$project` |

Rôle des étapes : `$match` filtre, `$group` agrège, `$project` choisit et calcule les champs, `$sort` trie, `$unwind` crée un document par élément d’un tableau.

---

## 5. Backend (`dz.univbiskra.innovation`)

### 5.1 Contrôleurs

| Contrôleur | Fonctions |
|---|---|
| `AuthController` | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `GET /api/auth/health` |
| `ProjectController` | CRUD `/api/projects`, soumission, détails, avancement, membres, brevets, startups, décisions, historique |
| `AdminController` | comptes (activer, désactiver), filtres (faculté, domaine, type, statut, période), `PATCH /api/projects/{id}/status`, export CSV |
| `StatisticsController` | `GET /api/statistics` (admin) : PostgreSQL et agrégation MongoDB |

**⚠ À vérifier :** relevez dans le code les chemins exacts des sous-ressources et des routes `/api/admin/...`.

**Accès aux données :** Spring Data JPA pour les entités, `JdbcTemplate` pour le SQL (dont `CALL decide_project`), Spring Data MongoDB pour les documents.

### 5.2 Sécurité

- **BCrypt :** le mot de passe n’est jamais stocké en clair ; le hachage est salé et volontairement lent.
- **JWT HS256 :** après connexion, le serveur signe un jeton. Le client le renvoie à chaque requête. Le contenu est lisible, mais non modifiable sans la clé secrète.
- **Rôles :** vérifiés côté serveur. Masquer un lien dans l’interface ne protège rien.
- **404 :** un tiers qui demande un projet non publié reçoit « introuvable », sans apprendre qu’il existe.

### 5.3 Les deux bugs corrigés

**a) Filtre JWT enregistré deux fois.** Un filtre déclaré comme bean est enregistré automatiquement par le conteneur de servlets, et il était aussi ajouté à la chaîne Spring Security. Correction : `FilterRegistrationBean.setEnabled(false)`, pour ne le garder que dans Spring Security.

**b) `keywords TEXT[]` et Jackson.** `JdbcTemplate` renvoie un objet tableau propre au pilote PostgreSQL, que Jackson ne sait pas convertir en JSON. Correction :

```sql
array_to_string(keywords, ',') AS keywords
```

Limite : un mot-clé contenant une virgule serait ambigu côté client.

---

## 6. Frontend

| Page | Usage |
|---|---|
| `/login` | connexion et inscription |
| `/dashboard` | accueil de l’utilisateur |
| `/projects`, `/projects/[id]` | liste, création et détail |
| `/admin` | validation et rejet |
| `/admin/statistics` | indicateurs |
| `/admin/users` | gestion des comptes |

- `src/lib/api.ts` centralise les appels et ajoute le jeton (`Bearer`), conservé dans `localStorage`.
- `Nav.tsx` affiche les liens Admin et Statistiques seulement à l’administrateur.

**Créer et soumettre :** se connecter → `/projects` → créer → ouvrir le projet → compléter détails et avancement → **Soumettre**.

**Valider :** compte admin → `/admin` → filtrer les projets soumis → **Approuver** ou **Rejeter** avec motif.

**Statistiques et CSV :** `/admin/statistics` pour les chiffres ; l’export CSV se trouve dans l’espace admin (**⚠ à vérifier :** emplacement du bouton).

---

## 7. Mode opératoire (Windows)

### 7.1 Démarrage

1. Dans PowerShell, vérifier les services :

```powershell
Get-Service postgresql-x64-16, MongoDB
```

Les deux doivent être `Running`. Sinon, ouvrir PowerShell en administrateur :

```powershell
Start-Service postgresql-x64-16, MongoDB
```

2. Double-cliquer sur `1-start-backend.bat` et attendre le démarrage sur le port 8000.
3. Double-cliquer sur `2-start-frontend.bat` (port 3000).
4. Ouvrir `http://127.0.0.1:3000`. Laisser les deux fenêtres ouvertes.

### 7.2 Démonstration complète

1. Créer un compte utilisateur.
2. Créer un projet, ajouter détails et rapport d’avancement.
3. Le soumettre.
4. Se connecter en admin (autre navigateur ou fenêtre privée).
5. Rejeter une première fois un **autre** projet soumis, avec motif ; approuver le nouveau.
6. Montrer les statistiques et exporter le CSV.
7. Montrer la preuve dans la base :

```sql
SELECT * FROM history ORDER BY id DESC LIMIT 5;
SELECT * FROM validations ORDER BY id DESC LIMIT 3;
```

### 7.3 En cas de problème

| Symptôme | Piste |
|---|---|
| La page s’affiche mais l’API échoue | backend arrêté ; tester `http://127.0.0.1:8000/api/auth/health` |
| 401 | jeton absent ou expiré : se reconnecter |
| 403 | compte sans le rôle nécessaire |
| Port occupé | `netstat -ano \| findstr :8000` |
| Erreur de base | services arrêtés ou mot de passe incorrect |

---

## 8. Plan de soutenance (10 minutes)

| Temps | Qui | Ce qu’elle dit | À l’écran |
|---|---|---|---|
| 0:00–1:00 | A | contexte, objectif, deux rôles | page de connexion |
| 1:00–2:00 | A | architecture, flux d’une requête, pourquoi deux bases | schéma |
| 2:00–4:00 | A | tables, contraintes, procédure, triggers, RANK, EXPLAIN | pgAdmin, `queries.sql` |
| 4:00–5:00 | A | backend : JWT, BCrypt, rôles, 404 | `decide_project`, contrôleurs |
| 5:00–6:30 | B | collections, `projectId`, validation, pipelines | Compass, `mongosh` |
| 6:30–8:30 | B | scénario : créer, soumettre, valider | interface |
| 8:30–9:30 | B | statistiques, CSV, déploiement Nginx et systemd | `/admin/statistics`, `deploy/` |
| 9:30–10:00 | A et B | limites et conclusion | — |

**Phrases de transition**
- A → B : « PostgreSQL garde l’état officiel du projet. Ma binôme montre comment MongoDB complète ces données. »
- Sur le déploiement : « La démonstration tourne sous Windows. Les fichiers Ubuntu sont fournis et documentés, mais nous ne les avons pas exécutés. »

Chacune doit pouvoir répondre sur **les deux** parties : les questions sont individuelles.

**⚠ Important :** l’énoncé demande une démonstration **à travers Nginx, avec les services lancés en production**. Demandez à l’enseignant, avant le jour J, si la démonstration Windows est acceptée.

---

## 9. 25 questions probables

1. **Pourquoi deux bases ?** Relations et intégrité dans PostgreSQL, données variables dans MongoDB.
2. **Comment sont-elles liées ?** Par l’UUID du projet, repris comme `projectId`.
3. **Qui fait foi pour l’avancement ?** PostgreSQL pour l’état courant ; MongoDB garde les rapports.
4. **Et si MongoDB tombe ?** L’écriture documentaire échoue et doit être journalisée dans `sync_errors`. Si la table PostgreSQL est utilisée, le journal reste disponible.
5. **Est-ce une transaction distribuée ?** Non. La cohérence peut être temporairement rompue.
6. **Différence entre clé primaire et étrangère ?** La première identifie une ligne, la seconde référence une ligne d’une autre table.
7. **Comment représenter une relation N–N ?** Par une table d’association, comme `user_roles`.
8. **Qu’est-ce qu’une vue ?** Une requête enregistrée ; elle ne stocke pas les résultats.
9. **Procédure ou fonction ?** La procédure s’appelle avec `CALL` ; la fonction retourne une valeur et s’utilise dans une requête.
10. **Pourquoi `FOR UPDATE` ?** Pour empêcher deux admins de décider en même temps.
11. **Qu’est-ce qu’un trigger ?** Un code exécuté automatiquement lors d’un événement sur une table.
12. **Différence `BEFORE` / `AFTER` ?** `BEFORE` peut modifier ou refuser la ligne ; `AFTER` agit une fois la ligne écrite.
13. **Pourquoi JSONB dans `history` ?** Pour stocker facilement les anciennes et nouvelles valeurs.
14. **`WHERE` ou `HAVING` ?** Avant ou après le regroupement.
15. **Que fait `RANK` en cas d’égalité ?** Même rang, puis un saut. `DENSE_RANK` ne saute pas.
16. **Pourquoi un Seq Scan malgré l’index ?** La table est petite.
17. **Un index a-t-il un coût ?** Oui : de l’espace et des écritures plus lentes.
18. **Pourquoi valider des documents MongoDB ?** Un schéma flexible ne doit pas accepter n’importe quoi.
19. **À quoi sert `$unwind` ?** À produire un document par élément de tableau.
20. **Comment sont protégés les mots de passe ?** Hachage BCrypt, qu’on ne déchiffre pas.
21. **Un JWT est-il chiffré ?** Non ici, il est signé.
22. **Comment évitez-vous les injections SQL ?** Par des paramètres liés (`?`) et JPA. **⚠ Vérifiez** qu’aucune saisie n’est concaténée dans les requêtes.
23. **Pourquoi contrôler le rôle au backend ?** On peut appeler l’API sans passer par l’interface.
24. **Les statistiques sont-elles codées en dur ?** Non, elles sont calculées à chaque appel depuis les bases.
25. **Quelles sont les limites ?** Voir ci-dessous.

### Limites à reconnaître

- **Justificatifs :** l’énoncé demande de les joindre et de stocker leurs métadonnées. D’après la description du projet, ni le dépôt de fichiers ni leurs métadonnées ne sont implémentés. **⚠ Vérifiez**, et dites-le clairement si c’est le cas.
- Déploiement Ubuntu documenté mais non exécuté.
- Jeton dans `localStorage`, exposé en cas de faille XSS.
- Pas de réparation automatique entre les deux bases.
- Compte `postgres` (superutilisateur) utilisé par l’application : en production, il faut un compte dédié à droits limités.
- Spring Boot 3.4 ne reçoit plus de correctifs gratuits : à mettre à jour avant une mise en production.
- HTTPS à configurer avant tout usage réel.

---

## 10. Fiche de triche

| Élément | Valeur |
|---|---|
| Interface | `http://127.0.0.1:3000` |
| API | `http://127.0.0.1:8000/api` |
| Santé | `http://127.0.0.1:8000/api/auth/health` |
| PostgreSQL | port 5432, base `innovation`, utilisateur `postgres` |
| MongoDB | port 27017, base `innovation` |
| Admin | `admin@innovation.test` / `Demo-2026-pass` |
| Mot de passe PostgreSQL local | `Demo-2026-pass` |

> Mots de passe **de démonstration uniquement**. L’énoncé exige des secrets hors Git : ne committez pas ce tableau tel quel, et vérifiez les fichiers `.bat` et de configuration.

```powershell
psql -U postgres -d innovation
psql -U postgres -d innovation -f db/postgresql/queries.sql
mongosh innovation
git status
```

```javascript
// dans mongosh
show collections
db.project_details.findOne()
db.progress_reports.countDocuments()
db.progress_reports.getIndexes()
```

**Fichiers clés :** `db/postgresql/{schema,views,functions,triggers,seed,queries}.sql`, `db/mongodb/`, `backend/`, `frontend/src/lib/api.ts`, `deploy/nginx/innovation.conf`, `deploy/systemd/`, `deploy/README_UBUNTU.md`.

---

## 11. ملخص بالعربية: نقاط أساسية للفهم السريع

1. المشروع منصة لإحصاء المخترعين وبراءات الاختراع والنماذج الأولية والشركات الناشئة.
2. يوجد دوران: المستخدم والمدير.
3. دورة المشروع: مسودة، ثم مُرسَل، ثم مقبول أو مرفوض.
4. الواجهة بـ Next.js على المنفذ 3000.
5. الخادم بـ Spring Boot على المنفذ 8000.
6. الطلبات التي تبدأ بـ `/api` تُحوَّل من الواجهة إلى الخادم.
7. PostgreSQL للبيانات المترابطة، مثل المستخدمين والمشاريع والقرارات.
8. MongoDB للبيانات المتغيرة، مثل التفاصيل التقنية وتقارير التقدم.
9. الربط بين القاعدتين يتم بواسطة `projectId`.
10. الحالة الرسمية للمشروع مصدرها PostgreSQL.
11. الإجراء `decide_project` يتأكد من المدير، ثم يسجل القرار.
12. الرفض يتطلب سبباً.
13. الـ Triggers تؤرخ التعديلات وتسجل التغييرات تلقائياً.
14. `RANK` ترتب الكليات، والمتساويتان تأخذان نفس المرتبة.
15. `Seq Scan` طبيعي لأن الجدول صغير.
16. MongoDB يرفض الوثائق غير الصحيحة بفضل التحقق (Validation).
17. كلمات المرور مشفرة بطريقة لا يمكن عكسها (BCrypt).
18. رمز JWT موقَّع لكنه غير مشفَّر.
19. الصلاحيات تُفحص في الخادم، وليس في الواجهة فقط.
20. عند الشرح: ابدئي بالمشكلة، ثم الحل، ثم أظهري الدليل على الشاشة. وإذا كان شيء غير منجز فقولي ذلك بصدق.

---

## ✅ Checklist avant la soutenance

- [ ] J’ai lancé le projet seule, du début à la fin.
- [ ] Je me suis connectée en utilisateur et en admin.
- [ ] J’ai créé, soumis, approuvé et rejeté un projet.
- [ ] J’ai vu les lignes correspondantes dans `history` et `validations`.
- [ ] J’ai ouvert les collections dans Compass et noté les noms des champs.
- [ ] J’ai vérifié le nombre de triggers.
- [ ] J’ai exécuté `queries.sql` et les pipelines.
- [ ] J’ai testé les statistiques et l’export CSV.
- [ ] Nous avons vérifié tous les points **⚠**.
- [ ] Nous savons quoi répondre sur les justificatifs et sur Ubuntu.
- [ ] Nous avons demandé si la démonstration Windows est acceptée.
- [ ] Nous avons répété les 10 minutes au moins deux fois.
- [ ] Chacune sait expliquer la partie de l’autre.
- [ ] Les contributions de chacune sont décrites honnêtement.
