package dz.univbiskra.innovation.statistics;

import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.*;

@RestController
@RequestMapping("/api/statistics")
public class StatisticsController {

    private final JdbcTemplate jdbc;
    private final MongoTemplate mongo;

    public StatisticsController(JdbcTemplate jdbc, MongoTemplate mongo) {
        this.jdbc = jdbc;
        this.mongo = mongo;
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, Object> stats() {
        Map<String, Object> out = new LinkedHashMap<>();

        // KPI counters from PostgreSQL
        out.put("inventors", jdbc.queryForObject(
            "SELECT COUNT(DISTINCT owner_id) FROM projects WHERE validation_status='APPROVED'", Long.class));
        out.put("projects", jdbc.queryForObject("SELECT COUNT(*) FROM projects", Long.class));
        out.put("approvedProjects", jdbc.queryForObject(
            "SELECT COUNT(*) FROM projects WHERE validation_status='APPROVED'", Long.class));
        out.put("labels", jdbc.queryForObject("SELECT COUNT(*) FROM project_labels", Long.class));
        out.put("filedPatents", jdbc.queryForObject(
            "SELECT COUNT(*) FROM patents WHERE filing_date IS NOT NULL", Long.class));
        out.put("grantedPatents", jdbc.queryForObject(
            "SELECT COUNT(*) FROM patents WHERE status IN ('GRANTED','DELIVERED','DELIVRE')", Long.class));
        out.put("startups", jdbc.queryForObject("SELECT COUNT(*) FROM startups", Long.class));

        // Distribution by faculty
        out.put("byFaculty", jdbc.queryForList("""
            SELECT f.name AS faculty, COUNT(p.id) AS total
            FROM projects p
            JOIN departments d ON d.id = p.department_id
            JOIN faculties f ON f.id = d.faculty_id
            GROUP BY f.name
            ORDER BY total DESC
            """));

        // Distribution by domain
        out.put("byDomain", jdbc.queryForList("""
            SELECT domain, COUNT(*) AS total
            FROM projects
            GROUP BY domain
            ORDER BY total DESC
            """));

        // Distribution by validation status
        out.put("byStatus", jdbc.queryForList("""
            SELECT validation_status AS status, COUNT(*) AS total
            FROM projects
            GROUP BY validation_status
            ORDER BY total DESC
            """));

        // Yearly evolution
        out.put("yearlyEvolution", jdbc.queryForList("""
            SELECT EXTRACT(YEAR FROM launch_date)::int AS year, COUNT(*) AS total
            FROM projects
            WHERE launch_date IS NOT NULL
            GROUP BY year
            ORDER BY year
            """));

        // Faculty ranking with RANK() window function
        out.put("facultyRanking", jdbc.queryForList("""
            SELECT RANK() OVER (ORDER BY COUNT(p.id) DESC) AS position,
                   f.name AS faculty,
                   COUNT(p.id) FILTER (WHERE p.validation_status='APPROVED') AS approved_projects
            FROM faculties f
            LEFT JOIN departments d ON d.faculty_id = f.id
            LEFT JOIN projects p ON p.department_id = d.id
            GROUP BY f.name
            ORDER BY position, faculty
            """));

        // Average progress by stage from MongoDB (aggregation)
        List<org.bson.Document> stageAgg = mongo.getCollection("progress_reports").aggregate(List.of(
                new org.bson.Document("$match", new org.bson.Document("percentage",
                        new org.bson.Document("$gte", 0))),
                new org.bson.Document("$group", new org.bson.Document("_id", "$stage")
                        .append("avgProgress", new org.bson.Document("$avg", "$percentage"))
                        .append("totalReports", new org.bson.Document("$sum", 1))),
                new org.bson.Document("$sort", new org.bson.Document("avgProgress", -1))
        )).into(new ArrayList<>());
        out.put("avgProgressByStageMongo", stageAgg);

        return out;
    }
}
