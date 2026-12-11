import { test, expect } from "@playwright/test";

// Inspector pegado al piano roll (rediseño UI/UX): pestañas justo debajo
// del piano, tooltip de análisis al hover/foco, y estado conservado al
// cambiar de pestaña. Configuración con secciones colapsables.
test("inspector pegado al piano: pestañas, tooltip y estado conservado", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await expect(page.getByTestId("search-status")).toContainText("Melodía encontrada");

  // El inspector vive pegado al piano roll: su parte superior está justo
  // debajo del roll (solo el pie del roll en medio), sin bajar la página.
  const roll = await page.getByTestId("piano-roll").boundingBox();
  const inspector = await page.getByTestId("inspector").boundingBox();
  expect(roll).not.toBeNull();
  expect(inspector).not.toBeNull();
  expect(inspector!.y).toBeGreaterThan(roll!.y);
  expect(inspector!.y - (roll!.y + roll!.height)).toBeLessThan(120);

  // Pestañas: solo una visible a la vez.
  await page.getByRole("tab", { name: "Métricas" }).click();
  await expect(page.getByText("Métricas de la melodía")).toBeVisible();
  await expect(page.getByText("Análisis de la nota")).toBeHidden();
  await page.getByRole("tab", { name: "Proyecto" }).click();
  await expect(page.getByTestId("project-panel")).toBeVisible();
  // Volver a Análisis conserva la nota seleccionada y su análisis.
  await page.getByRole("tab", { name: "Análisis" }).click();
  await expect(page.locator(".selected-note")).toContainText("Do4");
  await expect(page.getByText("Análisis de la nota")).toBeVisible();

  // Hover sobre una nota: tooltip rápido con lo esencial.
  await page.getByRole("button", { name: "Nota 2: Mi4, 8 ticks" }).hover();
  await expect(page.getByTestId("note-tooltip")).toContainText("Mi4");
  await expect(page.getByTestId("note-tooltip")).toContainText("tercera mayor");
  await expect(page.getByTestId("note-tooltip")).toContainText("Grado III");
  // Teclado: el foco también muestra el tooltip.
  await page.getByRole("button", { name: "Nota 3: Sol4, 16 ticks" }).focus();
  await expect(page.getByTestId("note-tooltip")).toContainText("Sol4");
  // Clic: selecciona y muestra el análisis completo en el inspector.
  await page.getByRole("button", { name: "Nota 2: Mi4, 8 ticks" }).click();
  await expect(page.locator(".selected-note")).toContainText("Mi4");
  await expect(page.getByText("tercera mayor ascendente · 4 semitonos", { exact: true })).toBeVisible();

  // Secciones colapsables de configuración (ley de Hick: menos a la vez).
  await page.getByText("TIEMPO Y RITMO", { exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Negra", exact: true })).toBeHidden();
  await page.getByText("TIEMPO Y RITMO", { exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Negra", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
