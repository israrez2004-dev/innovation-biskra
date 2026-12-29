package dz.univbiskra.innovation.admin;

import dz.univbiskra.innovation.user.User;
import dz.univbiskra.innovation.user.UserRepository;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api")
public class AdminController {

    private final JdbcTemplate jdbc;
    private final UserRepository userRepo;

    public AdminController(JdbcTemplate jdbc, UserRepository userRepo) {
        this.jdbc = jdbc;
        this.userRepo = userRepo;
    }

    private User requireAdmin(Authentication auth) {
        if (auth == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        User u = userRepo.findByEmailIgnoreCase(auth.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        if (!u.isAdmin()) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin only");
        return u;
    }

    public record DecisionRequest(String decision, String reason) {}

    @GetMapping("/admin/users")
    public List<Map<String, Object>> listUsers(Authentication auth) {
        requireAdmin(auth);
        return jdbc.queryForList("""
            SELECT u.id, u.email, u.first_name, u.last_name, u.person_status, u.speciality,
                   u.level_grade, u.department_id, u.enabled,
                   string_agg(r.code, ',') AS roles
            FROM users u
            LEFT JOIN user_roles ur ON ur.user_id = u.id
            LEFT JOIN roles r ON r.id = ur.role_id
            GROUP BY u.id
            ORDER BY u.id
            """);
    }

    @PatchMapping("/admin/users/{id}")
    public Map<String, Object> toggleUser(Authentication auth, @PathVariable Long id,
                                          @RequestBody Map<String, Object> body) {
        requireAdmin(auth);
        Boolean enabled = (Boolean) body.get("enabled");
        jdbc.update("UPDATE users SET enabled=?, updated_at=now() WHERE id=?", enabled, id);
        return jdbc.queryForMap("SELECT id, email, enabled FROM users WHERE id=?", id);
    }

    @GetMapping("/admin/projects")
    public List<Map<String, Object>> listProjects(
            Authentication auth,
            @RequestParam(required = false) String faculty,
            @RequestParam(required = false) String domain,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to) {
        requireAdmin(auth);

        StringBuilder sql = new StringBuilder("""
            SELECT p.id, p.title, p.domain, p.type, p.launch_date, p.progress_stage,
                   p.progress_percent, p.validation_status, p.owner_id,
                   d.name AS department_name, f.name AS faculty_name
            FROM projects p
            JOIN departments d ON d.id = p.department_id
            JOIN faculties f ON f.id = d.faculty_id
            WHERE 1=1
            """);
        java.util.List<Object> args = new java.util.ArrayList<>();

        if (faculty != null && !faculty.isBlank()) { sql.append(" AND f.name = ?"); args.add(faculty); }
        if (domain != null && !domain.isBlank()) { sql.append(" AND p.domain = ?"); args.add(domain); }
        if (type != null && !type.isBlank()) { sql.append(" AND p.type = ?"); args.add(type); }
        if (status != null && !status.isBlank()) { sql.append(" AND p.validation_status = ?"); args.add(status); }
        if (from != null && !from.isBlank()) { sql.append(" AND p.launch_date >= ?::date"); args.add(from); }
        if (to != null && !to.isBlank()) { sql.append(" AND p.launch_date <= ?::date"); args.add(to); }

        sql.append(" ORDER BY p.created_at DESC LIMIT 500");
        return jdbc.queryForList(sql.toString(), args.toArray());
    }

    @PatchMapping("/projects/{id}/status")
    public Map<String, Object> decide(Authentication auth, @PathVariable String id,
                                      @RequestBody DecisionRequest req) {
        User admin = requireAdmin(auth);
        UUID pid = UUID.fromString(id);
        String decision = req.decision() == null ? "" : req.decision().toUpperCase();
        if (!List.of("APPROVED", "REJECTED").contains(decision)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "decision must be APPROVED or REJECTED");
        }
        if ("REJECTED".equals(decision) && (req.reason() == null || req.reason().isBlank())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "reason is required for REJECTED");
        }
        // Call PostgreSQL stored procedure (it validates admin role and trigger logs history)
        jdbc.update("CALL decide_project(?::uuid, ?::bigint, ?::varchar, ?::text)",
                pid, admin.getId(), decision, req.reason());
        return jdbc.queryForMap("SELECT id, owner_id, department_id, title, description, objectives, domain, array_to_string(keywords, ',') AS keywords, type, launch_date, progress_stage, progress_percent, validation_status, created_at, updated_at FROM projects WHERE id=?", pid);
    }

    @GetMapping("/admin/export/projects.csv")
    public ResponseEntity<byte[]> exportCsv(Authentication auth) {
        requireAdmin(auth);
        List<Map<String, Object>> rows = jdbc.queryForList("""
            SELECT p.id, p.title, p.domain, p.type, p.launch_date, p.progress_stage,
                   p.progress_percent, p.validation_status, u.email AS owner_email,
                   d.name AS department, f.name AS faculty
            FROM projects p
            LEFT JOIN users u ON u.id = p.owner_id
            LEFT JOIN departments d ON d.id = p.department_id
            LEFT JOIN faculties f ON f.id = d.faculty_id
            ORDER BY p.created_at DESC
            """);
        StringBuilder csv = new StringBuilder();
        csv.append("id,title,domain,type,launch_date,progress_stage,progress_percent,validation_status,owner_email,department,faculty\n");
        for (Map<String, Object> r : rows) {
            csv.append(csvEscape(r.get("id"))).append(',')
               .append(csvEscape(r.get("title"))).append(',')
               .append(csvEscape(r.get("domain"))).append(',')
               .append(csvEscape(r.get("type"))).append(',')
               .append(csvEscape(r.get("launch_date"))).append(',')
               .append(csvEscape(r.get("progress_stage"))).append(',')
               .append(csvEscape(r.get("progress_percent"))).append(',')
               .append(csvEscape(r.get("validation_status"))).append(',')
               .append(csvEscape(r.get("owner_email"))).append(',')
               .append(csvEscape(r.get("department"))).append(',')
               .append(csvEscape(r.get("faculty"))).append('\n');
        }
        byte[] bytes = csv.toString().getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=projects.csv")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(bytes);
    }

    private String csvEscape(Object val) {
        if (val == null) return "";
        String s = val.toString();
        if (s.contains(",") || s.contains("\"") || s.contains("\n")) {
            return "\"" + s.replace("\"", "\"\"") + "\"";
        }
        return s;
    }
}
