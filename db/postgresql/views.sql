-- View 1: flat project record (lists, filters, CSV export).
CREATE OR REPLACE VIEW v_project_details AS
SELECT p.id, p.title, p.type, p.domain, p.validation_status, p.progress_stage,
       p.progress_percent, p.launch_date, p.owner_id,
       u.first_name || ' ' || u.last_name AS owner_name,
       d.id AS department_id, d.name AS department_name,
       f.id AS faculty_id, f.name AS faculty_name
  FROM projects p
  JOIN users u       ON u.id = p.owner_id
  JOIN departments d ON d.id = p.department_id
  JOIN faculties f   ON f.id = d.faculty_id;

-- View 2: faculty ranking, approved projects only (window function RANK).
CREATE OR REPLACE VIEW v_faculty_ranking AS
SELECT f.id AS faculty_id, f.name AS faculty_name,
       count(v.id) AS approved_projects,
       count(v.id) FILTER (WHERE v.type = 'STARTUP') AS startup_projects,
       RANK() OVER (ORDER BY count(v.id) DESC) AS position
  FROM faculties f
  LEFT JOIN v_project_details v ON v.faculty_id = f.id AND v.validation_status = 'APPROVED'
 GROUP BY f.id, f.name;

-- View 3: dashboard totals, computed from approved projects.
-- An inventor is a distinct owner of a project or inventor of one of its patents.
CREATE OR REPLACE VIEW v_dashboard_totals AS
WITH ap AS (SELECT id, owner_id FROM projects WHERE validation_status = 'APPROVED')
SELECT
  (SELECT count(*) FROM (
       SELECT owner_id FROM ap
       UNION
       SELECT pi.user_id FROM patent_inventors pi
         JOIN patents pt ON pt.id = pi.patent_id
         JOIN ap ON ap.id = pt.project_id) x)                                   AS inventors,
  (SELECT count(*) FROM ap)                                                     AS projects,
  (SELECT count(*) FROM project_labels WHERE project_id IN (SELECT id FROM ap)) AS labels,
  (SELECT count(*) FROM patents WHERE filing_date IS NOT NULL
      AND project_id IN (SELECT id FROM ap))                                    AS filed_patents,
  (SELECT count(*) FROM patents WHERE status = 'GRANTED'
      AND project_id IN (SELECT id FROM ap))                                    AS granted_patents,
  (SELECT count(*) FROM startups WHERE project_id IN (SELECT id FROM ap))       AS startups;
