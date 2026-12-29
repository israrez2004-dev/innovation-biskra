-- Fictitious data. Run once, after triggers.sql.
-- Required psql variable: -v demo_password=YourPassword
BEGIN;

INSERT INTO faculties (name) VALUES
 ('Exact Sciences'), ('Science and Technology'), ('Natural and Life Sciences'),
 ('Economics'), ('Humanities');

INSERT INTO departments (faculty_id, name)
SELECT f.id, f.name || ' - Department ' || n FROM faculties f, generate_series(1, 2) n
 ORDER BY f.id, n;

INSERT INTO laboratories (faculty_id, name)
SELECT id, name || ' Laboratory' FROM faculties ORDER BY id;

-- User 1 is the admin, users 2..100 are ordinary users.
WITH h AS (SELECT crypt(:'demo_password', gen_salt('bf', 10)) AS hash)
INSERT INTO users (email, password_hash, first_name, last_name, phone, person_status,
                   speciality, level_grade, department_id, laboratory_id)
SELECT CASE WHEN i = 1 THEN 'admin@innovation.test'
            ELSE 'user' || lpad(i::text, 3, '0') || '@innovation.test' END,
       h.hash, 'First' || i, 'Last' || i, '0550' || lpad(i::text, 6, '0'),
       CASE WHEN i = 1 THEN 'STAFF'
            ELSE (ARRAY['STUDENT','PHD_STUDENT','RESEARCHER'])[1 + i % 3] END,
       'Computer Science', 'M' || (1 + i % 2),
       d.id,
       CASE WHEN i % 3 <> 0 THEN l.id END
  FROM h, generate_series(1, 100) i
  JOIN departments d  ON d.id = (SELECT id FROM departments ORDER BY id OFFSET (ARRAY[0,1,0,2,0,3,4,1,2,5,6,7,8,9,0,1,4])[1 + i % 17] LIMIT 1)
  JOIN laboratories l ON l.faculty_id = d.faculty_id
 ORDER BY i;

INSERT INTO user_roles
SELECT u.id, r.id FROM users u JOIN roles r
    ON r.code = CASE WHEN u.email = 'admin@innovation.test' THEN 'ADMIN' ELSE 'USER' END;

-- 50 projects with fixed UUIDs, so that the MongoDB seed can use the same projectId.
INSERT INTO projects (id, owner_id, department_id, title, description, objectives, domain,
                      keywords, type, launch_date)
SELECT ('00000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid,
       u.id, u.department_id,
       'Project ' || i, 'Description of project ' || i, 'Objectives of project ' || i,
       (ARRAY['AI','HEALTH','ENERGY','AGRICULTURE','ENVIRONMENT','INDUSTRY'])[1 + i % 6],
       ARRAY['innovation', 'topic' || (i % 5)],
       (ARRAY['INVENTION','PROTOTYPE','PATENT','STARTUP'])[1 + i % 4],
       DATE '2022-01-15' + (i * 34)
  FROM generate_series(1, 50) i
  JOIN users u ON u.email = 'user' || lpad((i + 1)::text, 3, '0') || '@innovation.test';

-- One supervisor and one member per project.
INSERT INTO project_members (project_id, user_id, member_role)
SELECT p.id, u.id, r.role
  FROM projects p
 CROSS JOIN (VALUES ('SUPERVISOR', 50), ('MEMBER', 25)) AS r(role, shift)
  JOIN users u ON u.email = 'user' ||
       lpad((right(p.id::text, 12)::int + r.shift)::text, 3, '0') || '@innovation.test';

-- Life cycle: 30 approved, 8 rejected, 7 submitted, 5 drafts (triggers fill the history).
DO $$
DECLARE
    v_admin BIGINT := (SELECT id FROM users WHERE email = 'admin@innovation.test');
    p RECORD;
    n INT;
BEGIN
    FOR p IN SELECT id, owner_id FROM projects ORDER BY id LOOP
        n := right(p.id::text, 12)::int;

        PERFORM set_config('app.user_id', p.owner_id::text, true);
        UPDATE projects
           SET progress_stage = (ARRAY['IDEA','STUDY','PROTOTYPE','TESTING','MARKET'])[1 + n % 5],
               progress_percent = (n % 5) * 20 + 10
         WHERE id = p.id;

        IF n <= 45 THEN
            UPDATE projects SET validation_status = 'SUBMITTED' WHERE id = p.id;
        END IF;
        IF n <= 30 THEN
            CALL decide_project(p.id, v_admin, 'APPROVED');
        ELSIF n <= 38 THEN
            CALL decide_project(p.id, v_admin, 'REJECTED', 'Incomplete technical file');
        END IF;
    END LOOP;
END $$;

-- 20 patents, 5 in each status.
INSERT INTO patents (project_id, title, number, filing_date, office, status)
SELECT p.id, 'Patent for ' || p.title,
       CASE WHEN s.status <> 'IN_PREPARATION' THEN 'DZ-' || lpad(s.n::text, 5, '0') END,
       CASE WHEN s.status <> 'IN_PREPARATION' THEN p.launch_date + 60 END,
       'INAPI', s.status
  FROM (SELECT n, (ARRAY['IN_PREPARATION','FILED','UNDER_REVIEW','GRANTED'])[1 + n % 4] AS status
          FROM generate_series(1, 20) n) s
  JOIN projects p ON right(p.id::text, 12)::int = s.n;

INSERT INTO patent_inventors (patent_id, user_id)
SELECT pt.id, p.owner_id FROM patents pt JOIN projects p ON p.id = pt.project_id
UNION
SELECT pt.id, m.user_id FROM patents pt
  JOIN project_members m ON m.project_id = pt.project_id AND m.member_role = 'MEMBER';

INSERT INTO startups (project_id, name, sector, created_on, legal_status,
                      support_structure, products_services, partners)
SELECT id, 'Startup ' || right(id::text, 2), domain, launch_date + 120, 'SARL',
       'University incubator', 'Prototype services', 'Local partner'
  FROM projects WHERE type = 'STARTUP';

INSERT INTO labels (code, name) VALUES
 ('INNOVATIVE', 'Innovative Project'), ('STARTUP', 'Startup Label');

INSERT INTO project_labels (project_id, label_id, awarded_on)
SELECT p.id, l.id, p.launch_date + 180
  FROM projects p
  JOIN labels l ON l.code = CASE WHEN p.type = 'STARTUP' THEN 'STARTUP' ELSE 'INNOVATIVE' END
 WHERE p.validation_status = 'APPROVED' AND right(p.id::text, 12)::int % 2 = 1;

COMMIT;
