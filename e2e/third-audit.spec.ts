import { readFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { search } from "../src/core/search/search.js";
import { createProject } from "../src/core/project/project.js";
import type { SearchRequest } from "../src/types/search.js";

const legacyProject = () => {
  const request: SearchRequest = JSON.parse(readFileSync("fixtures/core-reference.json", "utf8"));
  return createProject(request, search(request));
};
async function open(page: Page, project: unknown) {
  await page.getByTestId("open-project-input").setInputFiles({ name: "project.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(project)) });
}
async function save(page: Page) {
  await page.getByRole("tab", { name: "Proyecto", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Guardar proyecto (.json)" }).click();
  return JSON.parse(readFileSync((await (await download).path())!, "utf8"));
}

test("H-28: Q=2 conserva figuras, acordes, compases y persistencia", async ({ page }) => {
  await page.goto("/");
  await open(page, legacyProject());
  for (const name of ["Corchea", "Negra", "Blanca"]) await expect(page.getByRole("checkbox", { name, exact: true })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Fusa", exact: true })).toHaveCount(0);
  await page.getByLabel("Raíz del acorde 1").selectOption("7");
  await page.getByRole("button", { name: "2", exact: true }).click();
  await expect(page.getByRole("button", { name: "Generar melodía" })).toBeEnabled();
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await expect(page.getByTestId("search-status")).toContainText("Melodía encontrada");
  const stored = await save(page);
  expect(stored.config.ticksPerQuarter ?? 2).toBe(2);
  expect(stored.config.allowedDurations).toEqual([1, 2, 4]);
  expect(stored.config.progression.map((c: { start: number; duration: number }) => [c.start, c.duration])).toEqual([[0, 8], [8, 8]]);
  await page.reload();
  await open(page, stored);
  await expect(page.getByTestId("total-cost")).toHaveText(String(stored.original.totalCost));
  expect((await save(page)).melody).toEqual(stored.melody);
});

test("H-29: rechaza original sin melodía y permite abrir después un proyecto válido", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  for (const original of [{ status: "SOLVED" }, { status: "SOLVED", melody: null, totalCost: 10 }]) {
    await open(page, { ...legacyProject(), original });
    await page.getByRole("tab", { name: "Proyecto", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("Melodía original inválida");
  }
  const valid = legacyProject();
  valid.original!.totalCost = 999;
  await open(page, valid);
  await expect(page.getByTestId("inspector")).toContainText("Costo original: 10");
  expect(errors).toEqual([]);
});

test("H-30: importar durante verificación no convierte la próxima generación en verificación", async ({ page }) => {
  // Retiene el inicio del worker hasta después de importar: carrera determinista.
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function(message: unknown) {
      setTimeout(() => post.call(this, message), 500);
    };
  });
  await page.goto("/");
  await open(page, legacyProject());
  await page.getByRole("tab", { name: "Proyecto", exact: true }).click();
  await page.getByRole("button", { name: "Verificar optimalidad" }).click();
  await expect(page.getByRole("button", { name: "Cancelar búsqueda" })).toBeVisible();
  const next = legacyProject();
  next.config.bpm = 80;
  await open(page, next);
  await expect(page.getByLabel("Tempo en BPM")).toHaveValue("80");
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await page.getByLabel("Tempo en BPM").fill("90");
  await expect(page.getByTestId("search-status")).toContainText("Melodía encontrada");
  await expect(page.locator(".optimal-badge")).toBeVisible();
  expect((await save(page)).config.bpm).toBe(90);
});

test("H-30: verifica una melodía empatada y conserva el original histórico", async ({ page }) => {
  const project = legacyProject();
  project.melody[1].duration = 4;
  project.melody[2].start = 6;
  project.melody[2].duration = 2;
  await page.goto("/");
  await open(page, project);
  await page.getByRole("tab", { name: "Proyecto", exact: true }).click();
  await page.getByRole("button", { name: "Verificar optimalidad" }).click();
  await expect(page.locator(".optimal-badge")).toBeVisible();
  const stored = await save(page);
  expect(stored.melody).toEqual(project.melody);
  expect(stored.original.melody).toEqual(project.original!.melody);
});
