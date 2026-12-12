import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Regresiones de la segunda auditoría (P1): H-23 abrir sin generar y
// H-22 notas editadas fuera del rango, visibles dentro de la cuadrícula.

test("H-23: abrir un proyecto guardado nada más cargar la app, sin generar", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  // El botón de la cabecera está desde el inicio: antes de generar solo hay uno.
  await expect(page.getByRole("button", { name: "Abrir proyecto" })).toHaveCount(1);
  // Guardar un proyecto para tener un archivo que abrir (se genera solo para crearlo).
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await expect(page.getByTestId("search-status")).toContainText("Melodía encontrada");
  await page.getByRole("tab", { name: "Proyecto" }).click();
  const save = page.waitForEvent("download");
  await page.getByRole("button", { name: "Guardar proyecto (.json)" }).click();
  const file = join(tmpdir(), `melodypath-h23-${Date.now()}.json`);
  await (await save).saveAs(file);
  // Recargar y abrir SIN generar: el proyecto debe cargarse.
  await page.reload();
  await page.setInputFiles('[data-testid="open-project-input"]', file);
  await expect(page.getByTestId("total-cost")).toHaveText("10");
  await expect(page.getByTestId("inspector")).toContainText("Costo actual (melodía editable)");
  await expect(page.getByRole("button", { name: "Nota 1: Do4, 8 ticks" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("H-22: editar una nota por encima y por debajo del rango sigue visible y seleccionable", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await expect(page.getByTestId("search-status")).toContainText("Melodía encontrada");
  await page.getByRole("button", { name: "Nota 2: Mi4, 8 ticks" }).click();
  await page.getByRole("tab", { name: "Proyecto" }).click();
  // La nota debe quedar dentro de la cuadrícula del piano roll (antes: con
  // top negativo o mayor que la altura del roll, fuera de la vista).
  const withinGrid = () => page.evaluate(() => {
    const note = document.querySelector('button[aria-label^="Nota 2:"]')!.getBoundingClientRect();
    const grid = document.querySelector(".note-grid")!.getBoundingClientRect();
    return note.top >= grid.top - 1 && note.bottom <= grid.bottom + 1 && note.height > 0;
  });
  // Por encima del rango de búsqueda 60–72: Sol5 (79).
  await page.getByLabel("Altura MIDI").fill("79");
  await page.getByLabel("Altura MIDI").blur();
  await expect(page.getByRole("button", { name: "Nota 2: Sol5, 8 ticks" })).toBeVisible();
  expect(await withinGrid()).toBe(true);
  await expect(page.getByTestId("inspector")).toContainText("fuera del rango de búsqueda");
  // Reproducible: suena aunque esté fuera del rango.
  await page.getByRole("button", { name: "Reproducir", exact: true }).click();
  await expect(page.getByTestId("audio-state")).toHaveText("Reproduciendo");
  await expect(page.getByTestId("audio-state")).toHaveText("Piano local", { timeout: 15000 });
  // Por debajo del rango: Do3 (48).
  await page.getByRole("button", { name: "Nota 2: Sol5, 8 ticks" }).click();
  await page.getByRole("tab", { name: "Proyecto" }).click();
  await page.getByLabel("Altura MIDI").fill("48");
  await page.getByLabel("Altura MIDI").blur();
  await expect(page.getByRole("button", { name: "Nota 2: Do3, 8 ticks" })).toBeVisible();
  expect(await withinGrid()).toBe(true);
  await expect(page.getByTestId("inspector")).toContainText("fuera del rango de búsqueda");
  expect(errors).toEqual([]);
});
