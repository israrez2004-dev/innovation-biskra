package dz.univbiskra.innovation.project;

import dz.univbiskra.innovation.user.User;
import dz.univbiskra.innovation.user.UserRepository;
import org.bson.Document;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {

    private final JdbcTemplate jdbc;
    private final MongoTemplate mongo;
    private final UserRepository userRepo;

    public ProjectController(JdbcTemplate jdbc, MongoTemplate mongo, UserRepository userRepo) {
        this.jdbc = jdbc;
        this.mongo = mongo;
        this.userRepo = userRepo;
    }

    private User currentUser(Authentication auth) {
        if (auth == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        return userRepo.findByEmailIgnoreCase(auth.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }

    private Map<String, Object> requireProject(UUID id) {
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT id, owner_id, department_id, title, description, objectives, domain, array_to_string(keywords, ',') AS keywords, type, launch_date, progress_stage, progress_percent, validation_status, created_at, updated_at FROM projects WHERE id = ?", id);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Project not found");
        return rows.get(0);
    }

    private void requireOwnerOrAdmin(Map<String, Object> project, User user) {
        Long ownerId = ((Number) project.get("owner_id")).longValue();
        if (!ownerId.equals(user.getId()) && !user.isAdmin()) {
            // 404 to not reveal existence of unpublished invention to third parties
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Project not found");
        }
    }

    private static String pgTextArray(List<String> values) {
        if (values == null || values.isEmpty()) return "{}";
        StringBuilder sb = new StringBuilder("{");
        for (int i = 0; i < values.size(); i++) {
            if (i > 0) sb.append(",");
            String v = values.get(i).replace("\\", "\\\\").replace("\"", "\\\"").replace(",", "\\,").replace("{", "\\{").replace("}", "\\}");
            sb.append("\"").append(v).append("\"");
        }
        sb.append("}");
        return sb.toString();
    }

    public record ProjectRequest(
            String title,
            String description,
            String objectives,
            String domain,
            List<String> keywords,
            String type,
            String launchDate,
            Integer departmentId
    ) {}

    public record StatusRequest(String status) {}

    public record ProgressRequest(String title, String content, Integer percentage, String stage) {}

    public record MemberRequest(Long userId, String externalName, String memberRole) {}

    public record PatentRequest(String title, String number, String filingDate, String office, String status) {}

    public record StartupRequest(String name, String sector, String createdOn, String legalStatus,
                                 String supportStructure, String productsServices, String partners) {}

    @GetMapping
    public List<Map<String, Object>> listMine(Authentication auth) {
        User u = currentUser(auth);
        if (u.isAdmin()) {
            return jdbc.queryForList("SELECT id, owner_id, department_id, title, description, objectives, domain, array_to_string(keywords, ',') AS keywords, type, launch_date, progress_stage, progress_percent, validation_status, created_at, updated_at FROM projects ORDER BY created_at DESC");
        }
        return jdbc.queryForList(
                "SELECT id, owner_id, department_id, title, description, objectives, domain, array_to_string(keywords, ',') AS keywords, type, launch_date, progress_stage, progress_percent, validation_status, created_at, updated_at FROM projects WHERE owner_id = ? ORDER BY created_at DESC",
                u.getId());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(Authentication auth, @RequestBody ProjectRequest req) {
        User u = currentUser(auth);
        UUID id = UUID.randomUUID();
        LocalDate launch = req.launchDate() == null || req.launchDate().isBlank()
                ? LocalDate.now() : LocalDate.parse(req.launchDate());

        jdbc.update("""
            INSERT INTO projects (id, owner_id, department_id, title, description, objectives,
                                  domain, keywords, type, launch_date, progress_stage, progress_percent,
                                  validation_status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?::text[], ?, ?, 'IDEA', 0, 'DRAFT')
            """,
                id, u.getId(), req.departmentId() != null ? req.departmentId() : u.getDepartmentId(),
                req.title(), req.description(), req.objectives(),
                req.domain(), pgTextArray(req.keywords()), req.type(), launch);

        // Create empty MongoDB project_details document linked by projectId
        Document details = new Document("projectId", id.toString())
                .append("technologies", List.of())
                .append("specifications", List.of())
                .append("resources", new Document("hardware", List.of()).append("software", List.of()))
                .append("updatedAt", new Date());
        mongo.getCollection("project_details").insertOne(details);

        return requireProject(id);
    }

    @GetMapping("/{id}")
    public Map<String, Object> getOne(Authentication auth, @PathVariable String id) {
        User u = currentUser(auth);
        UUID pid = UUID.fromString(id);
        Map<String, Object> p = requireProject(pid);
        requireOwnerOrAdmin(p, u);
        return p;
    }

    @PutMapping("/{id}")
    public Map<String, Object> update(Authentication auth, @PathVariable String id,
                                      @RequestBody ProjectRequest req) {
        User u = currentUser(auth);
        UUID pid = UUID.fromString(id);
        Map<String, Object> p = requireProject(pid);
        requireOwnerOrAdmin(p, u);

        // Editing an approved project resets it to DRAFT for re-submission
        String newStatus = "APPROVED".equals(p.get("validation_status")) ? "DRAFT" : (String) p.get("validation_status");

        jdbc.update("""
            UPDATE projects SET title=?, description=?, objectives=?, domain=?, keywords=?::text[],
                                type=?, launch_date=?, validation_status=?, updated_at=now()
            WHERE id=?
            """,
                req.title(), req.description(), req.objectives(), req.domain(),
                pgTextArray(req.keywords()), req.type(),
                req.launchDate() != null && !req.launchDate().isBlank() ? LocalDate.parse(req.launchDate()) : p.get("launch_date"),
                newStatus, pid);

        return requireProject(pid);
    }

    @PostMapping("/{id}/submit")
    public Map<String, Object> submit(Authentication auth, @PathVariable String id) {
        User u = currentUser(auth);
        UUID pid = UUID.fromString(id);
        Map<String, Object> p = requireProject(pid);
        Long ownerId = ((Number) p.get("owner_id")).longValue();
        if (!ownerId.equals(u.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only owner can submit");
        }
        if (!"DRAFT".equals(p.get("validation_status")) && !"REJECTED".equals(p.get("validation_status"))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Project not in DRAFT/REJECTED state");
        }
        jdbc.update("UPDATE projects SET validation_status='SUBMITTED', updated_at=now() WHERE id=?", pid);
        return requireProject(pid);
    }

    // ---------- MongoDB details ----------
    @GetMapping("/{id}/details")
    public Map<String, Object> getDetails(Authentication auth, @PathVariable String id) {
        User u = currentUser(auth);
        UUID pid = UUID.fromString(id);
        requireOwnerOrAdmin(requireProject(pid), u);
        Document doc = mongo.getCollection("project_details")
                .find(new Document("projectId", pid.toString())).first();
        return doc == null ? Map.of() : doc;
    }

    @PutMapping("/{id}/details")
    public Map<String, Object> updateDetails(Authentication auth, @PathVariable String id,
                                             @RequestBody Map<String, Object> body) {
        User u = currentUser(auth);
        UUID pid = UUID.fromString(id);
        requireOwnerOrAdmin(requireProject(pid), u);

        Document update = new Document();
        if (body.containsKey("technologies")) update.append("technologies", body.get("technologies"));
        if (body.containsKey("specifications")) update.append("specifications", body.get("specifications"));
        if (body.containsKey("resources")) update.append("resources", body.get("resources"));
        update.append("updatedAt", new Date());

        Document doc = mongo.getCollection("project_details").findOneAndUpdate(
                new Document("projectId", pid.toString()),
                new Document("$set", update));
        return doc == null ? update : doc;
    }

    // ---------- MongoDB progress reports ----------
    @GetMapping("/{id}/progress")
    public List<Document> listProgress(Authentication auth, @PathVariable String id) {
        User u = currentUser(auth);
        UUID pid = UUID.fromString(id);
        requireOwnerOrAdmin(requireProject(pid), u);
        return mongo.getCollection("progress_reports")
                .find(new Document("projectId", pid.toString()))
                .sort(new Document("createdAt", -1))
                .into(new ArrayList<>());
    }

    @PostMapping("/{id}/progress")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> addProgress(Authentication auth, @PathVariable String id,
                                           @RequestBody ProgressRequest req) {
        User u = currentUser(auth);
        UUID pid = UUID.fromString(id);
        requireOwnerOrAdmin(requireProject(pid), u);

        if (req.percentage() == null || req.percentage() < 0 || req.percentage() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "percentage must be 0..100");
        }
        List<String> allowedStages = List.of("IDEA", "PROTOTYPE", "TESTING", "MARKET");
        String stage = req.stage() == null ? "IDEA" : req.stage().toUpperCase();
        if (!allowedStages.contains(stage)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid stage");
        }

        Document doc = new Document("projectId", pid.toString())
                .append("authorId", u.getId())
                .append("title", req.title())
                .append("content", req.content())
                .append("percentage", req.percentage())
                .append("stage", stage)
                .append("milestones", List.of())
                .append("createdAt", new Date());
        mongo.getCollection("progress_reports").insertOne(doc);

        // Keep PostgreSQL as source of truth for current stage/percent
        jdbc.update("UPDATE projects SET progress_stage=?, progress_percent=?, updated_at=now() WHERE id=?",
                stage, req.percentage(), pid);

        return doc;
    }

    // ---------- Members (PostgreSQL) ----------
    @GetMapping("/{id}/members")
    public List<Map<String, Object>> listMembers(Authentication auth, @PathVariable String id) {
        User u = currentUser(auth);
        UUID pid = UUID.fromString(id);
        requireOwnerOrAdmin(requireProject(pid), u);
        return jdbc.queryForList("SELECT * FROM project_members WHERE project_id=? ORDER BY id", pid);
    }

    @PostMapping("/{id}/members")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> addMember(Authentication auth, @PathVariable String id,
                                         @RequestBody MemberRequest req) {
        User u = currentUser(auth);
        UUID pid = UUID.fromString(id);
        requireOwnerOrAdmin(requireProject(pid), u);
        jdbc.update("INSERT INTO project_members (project_id, user_id, external_name, member_role) VALUES (?, ?, ?, ?)",
                pid, req.userId(), req.externalName(), req.memberRole());
        return Map.of("status", "created");
    }

    // ---------- Patents (PostgreSQL) ----------
    @GetMapping("/{id}/patents")
    public List<Map<String, Object>> listPatents(Authentication auth, @PathVariable String id) {
        User u = currentUser(auth);
        UUID pid = UUID.fromString(id);
        requireOwnerOrAdmin(requireProject(pid), u);
        return jdbc.queryForList("SELECT * FROM patents WHERE project_id=? ORDER BY id", pid);
    }

    @PostMapping("/{id}/patents")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> addPatent(Authentication auth, @PathVariable String id,
                                         @RequestBody PatentRequest req) {
        User u = currentUser(auth);
        UUID pid = UUID.fromString(id);
        requireOwnerOrAdmin(requireProject(pid), u);
        jdbc.update("""
            INSERT INTO patents (project_id, title, number, filing_date, office, status)
            VALUES (?, ?, ?, ?::date, ?, ?)
            """,
                pid, req.title(), req.number(),
                req.filingDate() != null && !req.filingDate().isBlank() ? req.filingDate() : null,
                req.office(), req.status() != null ? req.status() : "PREPARATION");
        return Map.of("status", "created");
    }

    // ---------- Startup (PostgreSQL) ----------
    @GetMapping("/{id}/startup")
    public Map<String, Object> getStartup(Authentication auth, @PathVariable String id) {
        User u = currentUser(auth);
        UUID pid = UUID.fromString(id);
        requireOwnerOrAdmin(requireProject(pid), u);
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT * FROM startups WHERE project_id=?", pid);
        return rows.isEmpty() ? Map.of() : rows.get(0);
    }

    @PutMapping("/{id}/startup")
    public Map<String, Object> upsertStartup(Authentication auth, @PathVariable String id,
                                             @RequestBody StartupRequest req) {
        User u = currentUser(auth);
        UUID pid = UUID.fromString(id);
        requireOwnerOrAdmin(requireProject(pid), u);
        List<Map<String, Object>> existing = jdbc.queryForList("SELECT id FROM startups WHERE project_id=?", pid);
        if (existing.isEmpty()) {
            jdbc.update("""
                INSERT INTO startups (project_id, name, sector, created_on, legal_status, support_structure,
                                      products_services, partners)
                VALUES (?, ?, ?, ?::date, ?, ?, ?, ?)
                """,
                    pid, req.name(), req.sector(),
                    req.createdOn() != null && !req.createdOn().isBlank() ? req.createdOn() : null,
                    req.legalStatus(), req.supportStructure(), req.productsServices(), req.partners());
        } else {
            jdbc.update("""
                UPDATE startups SET name=?, sector=?, created_on=?::date, legal_status=?, support_structure=?,
                                    products_services=?, partners=?
                WHERE project_id=?
                """,
                    req.name(), req.sector(),
                    req.createdOn() != null && !req.createdOn().isBlank() ? req.createdOn() : null,
                    req.legalStatus(), req.supportStructure(), req.productsServices(), req.partners(), pid);
        }
        return jdbc.queryForMap("SELECT * FROM startups WHERE project_id=?", pid);
    }

    @GetMapping("/{id}/decisions")
    public List<Map<String, Object>> decisions(Authentication auth, @PathVariable String id) {
        User u = currentUser(auth);
        UUID pid = UUID.fromString(id);
        requireOwnerOrAdmin(requireProject(pid), u);
        return jdbc.queryForList("SELECT * FROM validations WHERE project_id=? ORDER BY decided_at DESC", pid);
    }

    @GetMapping("/{id}/history")
    public List<Map<String, Object>> history(Authentication auth, @PathVariable String id) {
        User u = currentUser(auth);
        UUID pid = UUID.fromString(id);
        requireOwnerOrAdmin(requireProject(pid), u);
        return jdbc.queryForList("SELECT * FROM history WHERE project_id=? ORDER BY changed_at DESC", pid);
    }
}
