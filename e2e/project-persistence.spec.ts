import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Regresiones de la segunda auditoría (P0): H-20 costo original/actual y
// H-21 tempo que sobrevive a guardar/recargar/abrir.

test("H-20: editar Mi4→Fa4 muestra costo original 10 y actual 13 con infracción, sin ÓPTIMO", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await expect(page.getByTestId("search-status")).toContainText("Melodía encontrada");
  await expect(page.getByTestId("total-cost")).toHaveText("10");
  // Nota 2 (Mi4) → Fa4 (65): salto Do4→Fa4 de 5 semitonos, mayor que el máximo 4.
  await page.getByRole("button", { name: "Nota 2: Mi4, 8 ticks" }).click();
  await page.getByRole("tab", { name: "Proyecto" }).click();
  await page.getByLabel("Altura MIDI").fill("65");
  await page.getByLabel("Altura MIDI").blur();
  await expect(page.getByTestId("inspector")).toContainText("Costo original: 10");
  await expect(page.getByTestId("inspector")).toContainText("Costo actual (melodía editable): 13");
  await expect(page.getByTestId("total-cost")).toHaveText("13");
  await expect(page.getByTestId("inspector")).toContainText("Infracción: Salto de 5 semitonos, mayor que el máximo 4.");
  await expect(page.getByTestId("inspector")).not.toContainText("ÓPTIMO");
  expect(errors).toEqual([]);
});

test("H-21: tempo 80 BPM sobrevive a guardar, recargar y abrir (interfaz y MIDI)", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await expect(page.getByTestId("search-status")).toContainText("Melodía encontrada");
  await page.getByLabel("Tempo en BPM").fill("80");
  await expect(page.getByLabel("Tempo en BPM")).toHaveValue("80");
  // Guardar proyecto (el tempo 80 debe quedar en el JSON).
  await page.getByRole("tab", { name: "Proyecto" }).click();
  const save = page.waitForEvent("download");
  await page.getByRole("button", { name: "Guardar proyecto (.json)" }).click();
  const file = join(tmpdir(), `melodypath-h21-${Date.now()}.json`);
  await (await save).saveAs(file);
  expect(JSON.parse(readFileSync(file, "utf8")).config.bpm).toBe(80);
  // Recargar y abrir el archivo (abrir exige un proyecto: generar primero, H-23).
  await page.reload();
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await expect(page.getByTestId("search-status")).toContainText("Melodía encontrada");
  await page.getByRole("tab", { name: "Proyecto" }).click();
  await page.setInputFiles("input[type='file']", file);
  await expect(page.getByLabel("Tempo en BPM")).toHaveValue("80");
  await expect(page.getByTestId("total-cost")).toHaveText("10");
  // El MIDI exportado usa el tempo del proyecto: 80 BPM = 750000 µs por negra.
  await page.getByRole("tab", { name: "Exportar" }).click();
  const midiDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar MIDI (.mid)" }).click();
  const midiFile = join(tmpdir(), `melodypath-h21-${Date.now()}.mid`);
  await (await midiDownload).saveAs(midiFile);
  const bytes = readFileSync(midiFile);
  expect(bytes.includes(Buffer.from([0xff, 0x51, 0x03, 0x0b, 0x71, 0xb0]))).toBe(true);
  expect(errors).toEqual([]);
});
