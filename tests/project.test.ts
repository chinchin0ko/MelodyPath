import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { SearchRequest } from "../src/types/search.js";
import { search } from "../src/core/search/search.js";
import { DEFAULT_SEARCH_LIMITS } from "../src/core/search/validation.js";
import {
  analyzeMelody, certifyProject, createProject, parseProject, projectStatus, recomputeCost,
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

  it("H-18: restaurar un original importado con optimal=true manipulado no certifica", () => {
    const request = reference();
    const result = search(request);
    expect(result.status).toBe("SOLVED");
    const project = createProject(request, result);
    // Melodía con infracción de salto (Do4→Fa4→Sol4, costo 13) que se hace
    // pasar por óptima en el JSON.
    const suboptimal = structuredClone(result.melody!);
    suboptimal.find(e => e.pitch === 64)!.pitch = 65;
    const raw = JSON.parse(serializeProject(project)) as Record<string, any>;
    raw.original.melody = suboptimal;
    raw.original.totalCost = 13;
    raw.original.optimal = true;
    raw.melody = structuredClone(suboptimal);
    raw.origin = "generated";
    raw.optimalityVerified = true;
    const parsed = parseProject(raw);
    expect("errors" in parsed).toBe(false);
    if ("errors" in parsed) return;
    expect(parsed.project.optimalityVerified).toBe(false);
    const restored = restoreOriginal(parsed.project);
    expect(restored.optimalityVerified).toBe(false);
    expect(projectStatus(restored).certifiedOptimal).toBe(false);
  });

  it("H-18: verificar en sesión y luego restaurar sí conserva la certificación", () => {
    const request = reference();
    const result = search(request);
    const project = createProject(request, result);
    const parsed = parseProject(JSON.parse(serializeProject(project)));
    expect("errors" in parsed).toBe(false);
    if ("errors" in parsed) return;
    // Importado: sin certificación aunque el archivo diga optimal=true.
    expect(projectStatus(parsed.project).certifiedOptimal).toBe(false);
    // Re-verificación real en sesión (vuelve a ejecutar la búsqueda).
    const certified = certifyProject(parsed.project, search(request));
    expect(projectStatus(certified).certifiedOptimal).toBe(true);
    const edited = changePitch(certified.melody, 1, 61, certified.config);
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    const editedProject = withMelody(certified, edited.melody);
    expect(projectStatus(editedProject).certifiedOptimal).toBe(false);
    expect(projectStatus(restoreOriginal(editedProject)).certifiedOptimal).toBe(true);
  });

  it("H-20: Do4→Fa4→Sol4 editada cuesta 13 (original 10), con infracción de salto máximo", () => {
    const request = reference();
    const result = search(request);
    const project = createProject(request, result);
    const edited = changePitch(project.melody, 1, 65, project.config); // Mi4→Fa4.
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    const editedProject = withMelody(project, edited.melody);
    const status = projectStatus(editedProject);
    expect(project.original?.totalCost).toBe(10);
    expect(status.cost?.total).toBe(13);
    // El desglose suma el costo actual mostrado.
    expect(status.cost?.breakdown.reduce((sum, b) => sum + b.total, 0)).toBe(13);
    expect(status.validation?.allConstraintsSatisfied).toBe(false);
    expect(status.warnings.map(w => w.code)).toContain("large-interval");
    expect(status.certifiedOptimal).toBe(false);
  });

  it("H-21: los límites y el tempo guardados sobreviven a guardar/recargar", () => {
    const request = reference();
    const result = search(request);
    const project = createProject(request, result);
    project.limits = { ...DEFAULT_SEARCH_LIMITS, maxExecutionTimeMs: 1234 };
    const parsed = parseProject(JSON.parse(serializeProject(project)));
    expect("errors" in parsed).toBe(false);
    if ("errors" in parsed) return;
    expect(parsed.project.config.bpm).toBe(120);
    expect(parsed.project.limits?.maxExecutionTimeMs).toBe(1234);
  });
});

describe("tercera auditoría: importación y certificación", () => {
  const rawProject = () => {
    const request = reference();
    return JSON.parse(serializeProject(createProject(request, search(request))));
  };
  it.each([
    { status: "SOLVED" },
    { status: "SOLVED", melody: null, totalCost: 10 },
    { status: "inventado", melody: [], totalCost: 10 },
  ])("H-29: rechaza originales incompletos sin lanzar excepciones", original => {
    expect(parseProject({ ...rawProject(), original })).toHaveProperty("errors");
  });
  it.each([null, [], "100", 100, true, { maxExpandedStates: "100" }])("H-29: rechaza límites malformados %j", limits => {
    expect(parseProject({ ...rawProject(), limits })).toHaveProperty("errors");
  });
  it("H-29: recalcula costo, desglose y validación; descarta estadísticas externas", () => {
    const raw = rawProject();
    raw.original.totalCost = 999;
    raw.original.costBreakdown = "falso";
    raw.original.validation = "falso";
    raw.original.statistics = { expandedStates: -99 };
    const parsed = parseProject(raw);
    if ("errors" in parsed) throw new Error(parsed.errors.join(" "));
    expect(parsed.project.original?.totalCost).toBe(10);
    expect(parsed.project.original?.validation?.allConstraintsSatisfied).toBe(true);
    expect(parsed.project.original?.statistics).toBeNull();
    expect(projectStatus(restoreOriginal(parsed.project)).certifiedOptimal).toBe(false);
  });
  it.each([-1, "10", null, Infinity])("H-29: rechaza costos no numéricos o inválidos %j", totalCost => {
    const raw = rawProject();
    raw.original.totalCost = totalCost;
    expect(parseProject(raw)).toHaveProperty("errors");
  });
  it("H-31: una melodía válida de costo 14 no recupera falsa optimalidad al restaurar", () => {
    const raw = rawProject();
    const melody = [
      { pitch: 60, start: 0, duration: 2, velocity: 90 },
      { pitch: 62, start: 2, duration: 1, velocity: 90 },
      { pitch: 64, start: 3, duration: 1, velocity: 90 },
      { pitch: 67, start: 4, duration: 4, velocity: 90 },
    ];
    const status = projectStatus(withMelody(raw, melody));
    expect(status.validation?.allConstraintsSatisfied).toBe(true);
    expect(status.cost?.total).toBe(14);
    raw.melody = melody;
    raw.original.melody = melody;
    raw.original.totalCost = 14;
    raw.original.optimal = raw.optimalityVerified = raw.originalVerifiedInSession = true;
    const parsed = parseProject(raw);
    if ("errors" in parsed) throw new Error(parsed.errors.join(" "));
    expect(projectStatus(restoreOriginal(parsed.project)).certifiedOptimal).toBe(false);
    expect(() => certifyProject(parsed.project, search(reference()))).toThrow();
  });
  it("H-30: certifica un empate sin reemplazar la melodía ni el original", () => {
    const request = reference();
    const result = search(request);
    const project = createProject(request, result);
    const melody = structuredClone(project.melody);
    melody[1].duration = 4;
    melody[2].start = 6;
    melody[2].duration = 2;
    expect(melody).not.toEqual(result.melody);
    const edited = withMelody(project, melody);
    expect(projectStatus(edited).validation?.allConstraintsSatisfied).toBe(true);
    expect(projectStatus(edited).cost?.total).toBe(result.totalCost);
    const certified = certifyProject(edited, result);
    expect(certified.melody).toEqual(melody);
    expect(certified.original).toEqual(project.original);
    expect(certified.origin).toBe("edited");
    expect(projectStatus(certified).certifiedOptimal).toBe(true);
    expect(projectStatus(withMelody(certified, melody)).certifiedOptimal).toBe(false);
  });
});
