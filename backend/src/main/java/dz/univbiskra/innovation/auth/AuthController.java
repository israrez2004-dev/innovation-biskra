package dz.univbiskra.innovation.auth;

import dz.univbiskra.innovation.security.JwtService;
import dz.univbiskra.innovation.user.Role;
import dz.univbiskra.innovation.user.RoleRepository;
import dz.univbiskra.innovation.user.User;
import dz.univbiskra.innovation.user.UserRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository userRepo;
    private final RoleRepository roleRepo;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthController(UserRepository userRepo, RoleRepository roleRepo,
                          PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.userRepo = userRepo;
        this.roleRepo = roleRepo;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    public record RegisterRequest(
            @NotBlank @Email String email,
            @NotBlank @Size(min = 6) String password,
            @NotBlank String firstName,
            @NotBlank String lastName,
            String phone,
            String personStatus,
            String speciality,
            String levelGrade,
            Integer departmentId,
            Integer laboratoryId
    ) {}

    public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {}

    public record AuthResponse(String token, String email, List<String> roles, Long userId) {}

    public record MeResponse(Long id, String email, String firstName, String lastName,
                             String phone, String personStatus, String speciality,
                             String levelGrade, Integer departmentId, Integer laboratoryId,
                             List<String> roles, boolean admin) {}

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody RegisterRequest req) {
        if (userRepo.findByEmailIgnoreCase(req.email()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already exists");
        }
        User u = new User();
        u.setEmail(req.email().toLowerCase());
        u.setPasswordHash(passwordEncoder.encode(req.password()));
        u.setFirstName(req.firstName());
        u.setLastName(req.lastName());
        u.setPhone(req.phone());
        u.setPersonStatus(req.personStatus());
        u.setSpeciality(req.speciality());
        u.setLevelGrade(req.levelGrade());
        u.setDepartmentId(req.departmentId());
        u.setLaboratoryId(req.laboratoryId());
        u.setEnabled(true);

        Role userRole = roleRepo.findByCodeIgnoreCase("USER").orElse(null);
        if (userRole != null) {
            u.getRoles().add(userRole);
        }

        userRepo.save(u);

        List<String> roleCodes = u.getRoles().stream().map(Role::getCode).toList();
        String token = jwtService.generate(u.getEmail(), roleCodes);
        return new AuthResponse(token, u.getEmail(), roleCodes, u.getId());
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest req) {
        User u = userRepo.findByEmailIgnoreCase(req.email())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials"));
        if (!passwordEncoder.matches(req.password(), u.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
        }
        if (Boolean.FALSE.equals(u.getEnabled())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Account disabled");
        }
        List<String> roleCodes = u.getRoles().stream().map(Role::getCode).toList();
        String token = jwtService.generate(u.getEmail(), roleCodes);
        return new AuthResponse(token, u.getEmail(), roleCodes, u.getId());
    }

    @GetMapping("/me")
    public MeResponse me(Authentication auth) {
        if (auth == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        User u = userRepo.findByEmailIgnoreCase(auth.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        List<String> roleCodes = u.getRoles().stream().map(Role::getCode).toList();
        return new MeResponse(u.getId(), u.getEmail(), u.getFirstName(), u.getLastName(),
                u.getPhone(), u.getPersonStatus(), u.getSpeciality(),
                u.getLevelGrade(), u.getDepartmentId(), u.getLaboratoryId(),
                roleCodes, u.isAdmin());
    }

    @GetMapping("/health")
    public java.util.Map<String, Object> health() {
        return java.util.Map.of("status", "ok", "service", "innovation-backend");
    }
}
