-- PostgreSQL schema. Run once on an empty database.
CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- BCrypt hashes for the seed

CREATE TABLE roles (
    id   SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(20) NOT NULL UNIQUE
);
CREATE TABLE faculties (
    id   INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(150) NOT NULL UNIQUE
);
CREATE TABLE departments (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    faculty_id INTEGER NOT NULL REFERENCES faculties(id),
    name       VARCHAR(150) NOT NULL,
    UNIQUE (faculty_id, name)
);
CREATE TABLE laboratories (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    faculty_id INTEGER NOT NULL REFERENCES faculties(id),
    name       VARCHAR(150) NOT NULL UNIQUE
);
CREATE TABLE users (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email         VARCHAR(254) NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    first_name    VARCHAR(80)  NOT NULL,
    last_name     VARCHAR(80)  NOT NULL,
    phone         VARCHAR(20),
    person_status VARCHAR(20)  NOT NULL CHECK (person_status IN
                  ('STUDENT','PHD_STUDENT','RESEARCHER','STAFF')),
    speciality    VARCHAR(120),
    level_grade   VARCHAR(80),
    department_id INTEGER REFERENCES departments(id),
    laboratory_id INTEGER REFERENCES laboratories(id),
    enabled       BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ux_users_email ON users (lower(email));

CREATE TABLE user_roles (
    user_id BIGINT   NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id SMALLINT NOT NULL REFERENCES roles(id),
    PRIMARY KEY (user_id, role_id)
);
CREATE TABLE projects (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),  -- projectId in MongoDB
    owner_id          BIGINT       NOT NULL REFERENCES users(id),
    department_id     INTEGER      NOT NULL REFERENCES departments(id),
    title             VARCHAR(200) NOT NULL CHECK (btrim(title) <> ''),
    description       TEXT         NOT NULL,
    objectives        TEXT         NOT NULL,
    domain            VARCHAR(30)  NOT NULL CHECK (domain IN
                      ('AI','HEALTH','ENERGY','AGRICULTURE','ENVIRONMENT','INDUSTRY')),
    keywords          TEXT[]       NOT NULL DEFAULT '{}',
    type              VARCHAR(20)  NOT NULL CHECK (type IN ('INVENTION','PROTOTYPE','PATENT','STARTUP')),
    launch_date       DATE         NOT NULL,
    progress_stage    VARCHAR(20)  NOT NULL DEFAULT 'IDEA' CHECK (progress_stage IN
                      ('IDEA','STUDY','PROTOTYPE','TESTING','MARKET')),
    progress_percent  SMALLINT     NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
    validation_status VARCHAR(12)  NOT NULL DEFAULT 'DRAFT' CHECK (validation_status IN
                      ('DRAFT','SUBMITTED','APPROVED','REJECTED')),
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_projects_owner      ON projects (owner_id);
CREATE INDEX ix_projects_department ON projects (department_id);
CREATE INDEX ix_projects_status     ON projects (validation_status, launch_date);
CREATE INDEX ix_projects_keywords   ON projects USING GIN (keywords);

CREATE TABLE project_members (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    project_id    UUID   NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id       BIGINT REFERENCES users(id),
    external_name VARCHAR(160),
    member_role   VARCHAR(12) NOT NULL CHECK (member_role IN ('MEMBER','SUPERVISOR')),
    CHECK ((user_id IS NULL) <> (external_name IS NULL)),
    UNIQUE (project_id, user_id)
);
CREATE TABLE patents (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    project_id UUID         NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title      VARCHAR(200) NOT NULL,
    number     VARCHAR(60)  UNIQUE,
    filing_date DATE,
    office     VARCHAR(120) NOT NULL,
    status     VARCHAR(16)  NOT NULL CHECK (status IN ('IN_PREPARATION','FILED','UNDER_REVIEW','GRANTED')),
    CHECK ((status = 'IN_PREPARATION') = (filing_date IS NULL)),
    CHECK ((status = 'IN_PREPARATION') = (number IS NULL))
);
CREATE INDEX ix_patents_project ON patents (project_id);

CREATE TABLE patent_inventors (
    patent_id BIGINT NOT NULL REFERENCES patents(id) ON DELETE CASCADE,
    user_id   BIGINT NOT NULL REFERENCES users(id),
    PRIMARY KEY (patent_id, user_id)
);
CREATE TABLE startups (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    project_id        UUID         NOT NULL UNIQUE REFERENCES projects(id) ON DELETE CASCADE,
    name              VARCHAR(150) NOT NULL,
    sector            VARCHAR(100) NOT NULL,
    created_on        DATE         NOT NULL,
    legal_status      VARCHAR(60),
    support_structure VARCHAR(150),
    products_services TEXT,
    partners          TEXT
);
CREATE TABLE labels (
    id   INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(40)  NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL
);
CREATE TABLE project_labels (
    project_id UUID    NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    label_id   INTEGER NOT NULL REFERENCES labels(id),
    awarded_on DATE    NOT NULL,
    PRIMARY KEY (project_id, label_id)
);
CREATE TABLE validations (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    project_id UUID        NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    admin_id   BIGINT      NOT NULL REFERENCES users(id),
    decision   VARCHAR(10) NOT NULL CHECK (decision IN ('APPROVED','REJECTED')),
    reason     TEXT,
    decided_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (decision <> 'REJECTED' OR btrim(coalesce(reason, '')) <> '')
);
CREATE INDEX ix_validations_project ON validations (project_id);

CREATE TABLE history (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    project_id UUID   NOT NULL,   -- no FK: the audit survives a deleted project
    user_id    BIGINT REFERENCES users(id),
    old_values JSONB,
    new_values JSONB  NOT NULL,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_history_project ON history (project_id, changed_at);

-- Simple consistency control: failed MongoDB writes are recorded here.
CREATE TABLE sync_errors (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    project_id  UUID        NOT NULL,
    collection  VARCHAR(40) NOT NULL,
    error       TEXT        NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    resolved_at TIMESTAMPTZ
);

INSERT INTO roles (code) VALUES ('USER'), ('ADMIN');
