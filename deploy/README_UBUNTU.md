# Déploiement local sur Ubuntu 24.04

1. Installer Java 21, Node LTS, PostgreSQL 16, MongoDB 8, Nginx.
2. Créer base `innovation` dans PostgreSQL et lancer `db/postgresql/install.sql`.
3. Exécuter les scripts MongoDB (`db/mongodb/*.js`).
4. Copier backend jar dans /opt/innovation/backend, frontend dans /opt/innovation/frontend.
5. Copier `deploy/nginx/innovation.conf` dans /etc/nginx/sites-available/innovation et l'activer.
6. Copier les unités systemd dans /etc/systemd/system/, puis :
   sudo systemctl daemon-reload
   sudo systemctl enable --now innovation-backend innovation-frontend
7. Ajouter `127.0.0.1 innovation.local` dans /etc/hosts.