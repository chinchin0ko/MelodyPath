import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { SearchRequest } from "../src/types/search.js";
import { search } from "../src/core/search/search.js";
import {
  analyzeMelody, createProject, parseProject, projectStatus, recomputeCost,
  restoreOriginal, serializeProject, validateEventsStructural, withMelody,
} from "../src/core/project/project.js";
import { changePitch } from "../src/core/project/editing.js";

const reference = (): SearchRequest => JSON.parse(readFileSync(new URL("../fixtures/core-reference.json", import.meta.url), "utf8"));

describe("proyecto versionado (H-05 / P1-04)", () => {
  it("crea un proyecto generado con certificación y costo recalculado igual al del buscador", () => {
    const request = reference();
    const result = search(request);
    expect(result.status).toBe("SOLVED");
    expect(result.totalCost).toBe(10);
    const project = createProject(request, result, "Prueba");
    expect(project.kind).toBe("melodypath-project");
    expect(project.version).toBe(1);
    expect(project.origin).toBe("generated");
    const status = projectStatus(project);
    expect(status.certifiedOptimal).toBe(true);
    expect(status.validation?.allConstraintsSatisfied).toBe(true);
    expect(status.warnings).toEqual([]);
    expect(recomputeCost(project.melody, project.config)?.total).toBe(10);
    expect(status.cost?.total).toBe(result.totalCost);
  });

  it("rechaza crear un proyecto a partir de una búsqueda sin solución", () => {
    const request = reference();
    request.config.maxInterval = 0; // Meta inalcanzable con salto cero.
    const result = search(request);
    expect(result.status).toBe("NO_SOLUTION");
    expect(() => createProject(request, result)).toThrow("SOLVED");
  });

  it("guardar y recuperar no produce falsa certificación: la importación reinicia la verificación", () => {
    const request = reference();
    const project = createProject(request, search(request));
    const parsed = parseProject(JSON.parse(serializeProject(project)));
    expect("errors" in parsed).toBe(false);
    if ("errors" in parsed) return;
    expect(parsed.project.melody).toEqual(project.melody);
    expect(parsed.project.config).toEqual(project.config);
    expect(parsed.project.origin).toBe("generated");
    // §26: una bandera optimal del archivo no demuestra optimalidad.
    expect(parsed.project.original?.optimal).toBe(true);
    expect(projectStatus(parsed.project).certifiedOptimal).toBe(false);
  });

  it("una copia editada pierde la certificación aunque el archivo diga lo contrario", () => {
    const request = reference();
    const project = createProject(request, search(request));
    const raw = JSON.parse(serializeProject(project)) as Record<string, unknown>;
    const melody = raw.melody as { pitch: number }[];
    melody[0]!.pitch = 61; // Fuera de escala (Do# en Do mayor).
    raw.origin = "generated";
    (raw.original as Record<string, unknown>).optimal = true;
    raw.optimalityVerified = true;
    const parsed = parseProject(raw);
    expect("errors" in parsed).toBe(false);
    if ("errors" in parsed) return;
    expect(parsed.project.origin).toBe("edited");
    const status = projectStatus(parsed.project);
    expect(status.certifiedOptimal).toBe(false);
    expect(status.validation?.allConstraintsSatisfied).toBe(false);
    expect(status.warnings.map(w => w.code)).toContain("out-of-scale");
  });

  it("editar una nota fuera de escala se permite con advertencia y la melodía sigue siendo reproducible", () => {
    const request = reference();
    const project = createProject(request, search(request));
    const edited = changePitch(project.melody, 1, 61, project.config);
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    // Estructuralmente válida (cobertura completa, MIDI válido): se puede reproducir.
    expect(validateEventsStructural(edited.melody, project.config)).toEqual([]);
    const warnings = analyzeMelody(edited.melody, project.config);
    expect(warnings.map(w => w.code)).toContain("out-of-scale");
    const editedProject = withMelody(project, edited.melody);
    expect(editedProject.origin).toBe("edited");
    expect(projectStatus(editedProject).certifiedOptimal).toBe(false);
    // Restaurar el original recupera la certificación en sesión.
    expect(projectStatus(restoreOriginal(editedProject)).certifiedOptimal).toBe(true);
  });

  it("rechaza archivos inválidos o manipulados con errores claros", () => {
    const request = reference();
    const project = createProject(request, search(request));
    const raw = () => JSON.parse(serializeProject(project)) as Record<string, any>;

    const wrongVersion = raw(); wrongVersion.version = 2;
    expect(parseProject(wrongVersion)).toMatchObject({ errors: expect.arrayContaining([expect.stringContaining("Versión")]) });

    const wrongKind = raw(); wrongKind.kind = "otro";
    expect(parseProject(wrongKind)).toMatchObject({ errors: expect.arrayContaining([expect.stringContaining("MelodyPath")]) });

    const badConfig = raw(); badConfig.config.tonic = 12;
    const badConfigResult = parseProject(badConfig);
    expect("errors" in badConfigResult && badConfigResult.errors.length).toBeGreaterThan(0);

    const overlap = raw(); overlap.melody[1].start = overlap.melody[0].start;
    expect(parseProject(overlap)).toMatchObject({ errors: expect.arrayContaining([expect.stringContaining("superposición")]) });

    const short = raw(); short.melody = short.melody.slice(0, -1);
    expect(parseProject(short)).toMatchObject({ errors: expect.arrayContaining([expect.stringContaining("no cubre")]) });

    const crossesBar = raw();
    crossesBar.melody = [
      { pitch: 60, start: 0, duration: 4, velocity: 90 },
      { pitch: 67, start: 4, duration: 8, velocity: 90 },
    ];
    expect(parseProject(crossesBar)).toMatchObject({ errors: expect.arrayContaining([expect.stringContaining("compás")]) });

    const badPitch = raw(); badPitch.melody[0].pitch = 200;
    expect(parseProject(badPitch)).toMatchObject({ errors: expect.arrayContaining([expect.stringContaining("altura")]) });
  });
});
