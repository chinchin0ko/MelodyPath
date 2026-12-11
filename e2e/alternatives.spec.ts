import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";

// RF-18 y RF-20 (P3-01) en el navegador: las alternativas se generan en el
// Worker y elegir una cambia la melodía mostrada; la descarga MIDI es un
// archivo .mid válido. En la configuración por defecto las tres alternativas
// empatan en costo 10 (mismas alturas, distinto ritmo), así que el test
// distingue por las duraciones, no por el costo.
test("alternativas distintas en Worker y exportación MIDI válida", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await expect(page.getByTestId("search-status")).toContainText("Melodía encontrada");
  await expect(page.getByRole("button", { name: "Nota 2: Mi4, 8 ticks" })).toBeVisible();
  await expect(page.locator(".optimal-badge")).toBeVisible();

  await page.getByRole("tab", { name: "Alternativas" }).click();
  await page.getByRole("button", { name: "Buscar alternativas" }).click();
  await expect(page.getByRole("button", { name: "Alternativa 1 · Óptima · costo 10" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Alternativa 2 · Alternativa · costo 10" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Alternativa 3 · Alternativa · costo 10" })).toBeVisible();

  await page.getByRole("button", { name: "Alternativa 2 · Alternativa · costo 10" }).click();
  await expect(page.getByRole("button", { name: "Nota 2: Mi4, 16 ticks" })).toBeVisible();
  await expect(page.getByTestId("total-cost")).toHaveText("10");
  // Una alternativa no se presenta como óptima.
  await expect(page.locator(".optimal-badge")).toHaveCount(0);

  await page.getByRole("button", { name: "Alternativa 1 · Óptima · costo 10" }).click();
  await expect(page.getByRole("button", { name: "Nota 2: Mi4, 8 ticks" })).toBeVisible();
  await expect(page.locator(".optimal-badge")).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("tab", { name: "Exportar" }).click();
  await page.getByRole("button", { name: "Exportar MIDI (.mid)" }).click();
  const download = await downloadPromise;
  // En chrome-headless-shell el nombre sugerido de una descarga blob: es
  // siempre "download" (lo mismo pasa con el botón preexistente "Guardar
  // proyecto (.json)"): el nombre .mid lo pone el atributo download
  // estándar del enlace, que el navegador real sí respeta. Aquí se comprueba
  // el contenido del archivo.
  const path = await download.path();
  expect(path).not.toBeNull();
  const bytes = readFileSync(path!);
  expect(bytes.subarray(0, 4).toString("ascii")).toBe("MThd");
  expect(bytes.length).toBeGreaterThan(50);
  expect(errors).toEqual([]);
});
