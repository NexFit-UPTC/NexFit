package com.nexfit.organization;

import com.nexfit.organization.PublicGymService.GymPage;
import com.nexfit.shared.AnyAuthenticated;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Gimnasios visibles sin sesión (NEX-97): /api/public/gyms. Solo lectura y solo datos públicos. */
@RestController
@RequestMapping("/public/gyms")
class PublicGymController {

    private final PublicGymService gyms;

    PublicGymController(PublicGymService gyms) {
        this.gyms = gyms;
    }

    // Declarativo: estas dos rutas GET son públicas por SecurityConfig, no por esta anotación.
    @AnyAuthenticated
    @GetMapping
    GymPage list(@RequestParam(defaultValue = "0") int page,
                 @RequestParam(defaultValue = "" + PublicGymService.DEFAULT_SIZE) int size) {
        return gyms.list(page, size);
    }

    // Declarativo: ruta pública por SecurityConfig.
    @AnyAuthenticated
    @GetMapping("/{id}")
    ResponseEntity<?> get(@PathVariable long id) {
        return gyms.find(id)
            .map(gym -> ResponseEntity.ok((Object) gym))
            .orElseGet(PublicGymController::notFound);
    }

    /**
     * 404 con el cuerpo {@code {code, message}} del resto de la API (CES-04, NEX-119). Es el mismo para un ID que
     * no existe y para un gimnasio inactivo: quien consulta no puede distinguirlos.
     */
    private static ResponseEntity<Object> notFound() {
        Map<String, String> body = new LinkedHashMap<>();
        body.put("code", "NOT_FOUND");
        body.put("message", "Gimnasio no encontrado");
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(body);
    }
}
