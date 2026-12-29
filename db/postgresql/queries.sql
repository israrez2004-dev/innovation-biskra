-- 1. JOIN: projects with their owner and supervisor.
SELECT v.title, v.owner_name, s.first_name || ' ' || s.last_name AS supervisor
  FROM v_project_details v
  LEFT JOIN project_members m ON m.project_id = v.id AND m.member_role = 'SUPERVISOR'
  LEFT JOIN users s ON s.id = m.user_id
 ORDER BY v.launch_date DESC LIMIT 5;

-- 2. Correlated subquery: approved projects that have no label.
SELECT p.title FROM projects p
 WHERE p.validation_status = 'APPROVED'
   AND NOT EXISTS (SELECT 1 FROM project_labels pl WHERE pl.project_id = p.id)
 ORDER BY p.title LIMIT 5;

-- 3. Scalar subquery: domains above the average number of projects per domain.
SELECT domain, count(*) AS total FROM projects GROUP BY domain
HAVING count(*) > (SELECT count(*)::numeric / count(DISTINCT domain) FROM projects);

-- 4. GROUP BY + HAVING: departments with at least 5 projects.
SELECT department_name, count(*) AS total, round(avg(progress_percent), 1) AS avg_progress
  FROM v_project_details
 GROUP BY department_name HAVING count(*) >= 5
 ORDER BY total DESC, department_name;

-- 5. FILTER: one column per status, per faculty.
SELECT faculty_name,
       count(*) FILTER (WHERE validation_status = 'APPROVED')  AS approved,
       count(*) FILTER (WHERE validation_status = 'REJECTED')  AS rejected,
       count(*) FILTER (WHERE validation_status = 'SUBMITTED') AS submitted,
       count(*) FILTER (WHERE validation_status = 'DRAFT')     AS draft
  FROM v_project_details GROUP BY faculty_name ORDER BY faculty_name;

-- 6. RANK: faculty ranking.
SELECT position, faculty_name, approved_projects FROM v_faculty_ranking ORDER BY position, faculty_name;

-- 7. Window function: yearly evolution and running total.
SELECT year, total, sum(total) OVER (ORDER BY year) AS running_total
  FROM (SELECT extract(YEAR FROM launch_date)::int AS year, count(*) AS total
          FROM projects WHERE validation_status = 'APPROVED'
         GROUP BY 1) y
 ORDER BY year;

-- 8. Dashboard totals.
SELECT * FROM v_dashboard_totals;

-- 9. CRUD demonstration, cancelled at the end so the data stays unchanged.
BEGIN;
INSERT INTO labels (code, name) VALUES ('DEMO', 'Demo label');
SELECT * FROM labels WHERE code = 'DEMO';
UPDATE labels SET name = 'Demo label (updated)' WHERE code = 'DEMO';
DELETE FROM labels WHERE code = 'DEMO';
ROLLBACK;

-- 10. EXPLAIN ANALYZE: it really executes the query and reports the plan.
-- On 50 rows PostgreSQL normally picks a sequential scan, because reading the whole
-- small table costs less than going through an index.
ANALYZE projects;
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM projects
 WHERE validation_status = 'APPROVED' AND launch_date >= DATE '2023-06-01';

-- Same query with sequential scans discouraged, to show that ix_projects_status is usable.
BEGIN;
SET LOCAL enable_seqscan = off;
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM projects
 WHERE validation_status = 'APPROVED' AND launch_date >= DATE '2023-06-01';
ROLLBACK;
