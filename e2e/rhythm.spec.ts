import { test, expect } from "@playwright/test";

for (const [name, ticks, notes, duration] of [["Semicorchea", 2, 16, 0.125], ["Fusa", 1, 32, 0.0625]] as const) {
  test(`${name}: selección, generación, cuadrícula y duración real del audio`, async ({ page }) => {
    await page.addInitScript(() => {
      const starts = new WeakMap<AudioBufferSourceNode, number>();
      const scheduled: { start: number; duration: number }[] = [];
      (window as unknown as { scheduled: typeof scheduled }).scheduled = scheduled;
      const start = AudioBufferSourceNode.prototype.start;
      const stop = AudioBufferSourceNode.prototype.stop;
      AudioBufferSourceNode.prototype.start = function(when = 0, offset?: number, duration?: number) {
        starts.set(this, when); start.call(this, when, offset, duration);
      };
      AudioBufferSourceNode.prototype.stop = function(when?: number) {
        if (when !== undefined && starts.has(this)) scheduled.push({ start: starts.get(this)!, duration: when - starts.get(this)! });
        stop.call(this, when);
      };
    });
    await page.goto("/");
    await expect(page.getByRole("checkbox", { name, exact: true })).not.toBeChecked();
    await page.getByRole("checkbox", { name, exact: true }).check();
    for (const old of ["Blanca", "Negra", "Corchea"]) await page.getByRole("checkbox", { name: old, exact: true }).uncheck();
    await page.getByRole("combobox", { name: "Nota objetivo", exact: true }).selectOption("60");
    await page.getByRole("slider", { name: /Salto máximo/ }).fill("0");
    await page.getByText("Restricciones y presupuestos", { exact: true }).click();
    await page.getByLabel("Alturas mínimas", { exact: true }).fill("1");
    await page.getByLabel("Repeticiones máx.", { exact: true }).fill("32");
    await page.getByRole("button", { name: "Generar melodía" }).click();
    await expect(page.getByTestId("search-status")).toContainText("Melodía encontrada");
    await expect(page.getByRole("button", { name: new RegExp(`Nota \\d+: Do4, ${ticks} ticks`) })).toHaveCount(notes);
    await expect(page.locator(".selected-note")).toContainText(name);
    await page.getByRole("button", { name: "Reproducir", exact: true }).click();
    await expect(page.getByTestId("audio-state")).toHaveText("Reproduciendo");
    const scheduled = await page.evaluate(() => (window as unknown as { scheduled: { start: number; duration: number }[] }).scheduled);
    const shortNotes = scheduled.filter(e => Math.abs(e.duration - duration) < 1e-6);
    expect(shortNotes).toHaveLength(notes);
    for (let i = 1; i < shortNotes.length; i++) expect(shortNotes[i].start - shortNotes[i-1].start).toBeCloseTo(duration, 6);
    expect(shortNotes.at(-1)!.start + duration - shortNotes[0].start).toBeCloseTo(2, 6);
    await expect(page.getByTestId("audio-state")).toHaveText("Piano local");
    if (name === "Fusa") await page.screenshot({ path: "test-results/fusas.png", fullPage: true });
  });
}
