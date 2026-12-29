-- Installs everything and checks the result (works on Windows, Linux and macOS).
-- psql -U postgres -d innovation -v demo_password=YourPassword -f db/postgresql/install.sql
\set ON_ERROR_STOP on
\ir schema.sql
\ir views.sql
\ir functions.sql
\ir triggers.sql
\ir seed.sql
SELECT (SELECT count(*) FROM users)       AS users,
       (SELECT count(*) FROM projects)    AS projects,
       (SELECT count(*) FROM patents)     AS patents,
       (SELECT count(*) FROM startups)    AS startups,
       (SELECT count(*) FROM validations) AS validations,
       (SELECT count(*) FROM history)     AS history;
