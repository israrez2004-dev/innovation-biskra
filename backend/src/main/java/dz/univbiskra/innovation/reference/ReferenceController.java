package dz.univbiskra.innovation.reference;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/references")
public class ReferenceController {

    private final JdbcTemplate jdbc;

    public ReferenceController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/faculties")
    public List<Map<String, Object>> faculties() {
        return jdbc.queryForList("SELECT id, name FROM faculties ORDER BY name");
    }

    @GetMapping("/departments")
    public List<Map<String, Object>> departments() {
        return jdbc.queryForList("SELECT id, faculty_id, name FROM departments ORDER BY name");
    }

    @GetMapping("/laboratories")
    public List<Map<String, Object>> laboratories() {
        return jdbc.queryForList("SELECT id, faculty_id, name FROM laboratories ORDER BY name");
    }

    @GetMapping("/domains")
    public List<String> domains() {
        return jdbc.queryForList(
            "SELECT DISTINCT domain FROM projects WHERE domain IS NOT NULL ORDER BY domain",
            String.class
        );
    }

    @GetMapping("/labels")
    public List<Map<String, Object>> labels() {
        return jdbc.queryForList("SELECT id, code, name FROM labels ORDER BY name");
    }
}
