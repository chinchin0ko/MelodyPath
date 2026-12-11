import { test, expect } from "@playwright/test";

test("generación real en Worker, selección, cambios y costo uniforme", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Encuentra tu siguiente frase." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reproducir", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await expect(page.getByTestId("search-status")).toContainText("Melodía encontrada");
  await expect(page.getByTestId("total-cost")).toHaveText("10");
  await expect(page.getByRole("button", { name: /Nota \d+:/ })).toHaveCount(3);
  await page.getByRole("button", { name: "Nota 2: Mi4, 8 ticks" }).click();
  await expect(page.locator(".selected-note")).toContainText("Mi4");
  await page.getByLabel("Algoritmo", { exact: true }).selectOption("uniform_cost");
  await expect(page.getByTestId("search-status")).toContainText("Listo para explorar");
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await expect(page.getByTestId("total-cost")).toHaveText("10");
  await page.getByLabel("Escala", { exact: true }).selectOption("minor");
  await expect(page.getByRole("button", { name: "Reproducir", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await expect(page.getByTestId("search-status")).toContainText("Melodía encontrada");
  expect(errors).toEqual([]);
});

test("audio local real, pausa, reanudación, tempo, mezcla y bucle", async ({ page }) => {
  await page.addInitScript(() => {
    const original = AudioNode.prototype.connect;
    const probes: AnalyserNode[] = [];
    (window as unknown as { probes: AnalyserNode[] }).probes = probes;
    AudioNode.prototype.connect = function (this: AudioNode, destination: AudioNode | AudioParam, ...args: number[]) {
      if (destination instanceof AudioDestinationNode) {
        const analyser = (this.context as AudioContext).createAnalyser();
        analyser.fftSize = 2048;
        (original as Function).call(this, analyser);
        (original as Function).call(analyser, destination);
        probes.push(analyser);
      }
      return (original as Function).call(this, destination, ...args);
    } as typeof original;
  });
  const samples: string[] = [];
  page.on("response", response => { if (response.url().endsWith(".mp3") && response.ok()) samples.push(response.url()); });
  await page.goto("/");
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await expect(page.getByTestId("search-status")).toContainText("Melodía encontrada");
  await page.getByLabel("Tempo en BPM").fill("60");
  await page.getByRole("button", { name: "Repetir en bucle" }).click();
  await page.getByRole("button", { name: "Reproducir", exact: true }).click();
  await expect(page.getByTestId("audio-state")).toHaveText("Reproduciendo");
  await expect.poll(() => page.evaluate(() => {
    const probes = (window as unknown as { probes: AnalyserNode[] }).probes;
    const data = new Float32Array(2048);
    probes[0]?.getFloatTimeDomainData(data);
    return Math.max(...data.map(Math.abs));
  })).toBeGreaterThan(0.001);
  expect(samples).toHaveLength(17);
  await page.getByRole("button", { name: "Pausar", exact: true }).click();
  await expect(page.getByTestId("audio-state")).toHaveText("En pausa");
  const paused = await page.getByTestId("playhead").getAttribute("style");
  await page.waitForTimeout(150);
  expect(await page.getByTestId("playhead").getAttribute("style")).toBe(paused);
  await page.getByRole("button", { name: "Reproducir", exact: true }).click();
  await expect(page.getByTestId("audio-state")).toHaveText("Reproduciendo");
  await page.getByLabel("Tempo en BPM").fill("240");
  await page.getByRole("button", { name: "Silenciar acompañamiento" }).click();
  await expect(page.getByRole("button", { name: "Silenciar acompañamiento" })).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(1300);
  await expect(page.getByTestId("audio-state")).toHaveText("Reproduciendo");
  await page.getByRole("button", { name: "Repetir en bucle" }).click();
  await expect(page.getByTestId("audio-state")).toHaveText("Piano local", { timeout: 4000 });
  await page.getByRole("button", { name: "Detener", exact: true }).click();
  await expect(page.getByTestId("playhead")).toHaveAttribute("style", "left: 0%;");
});

test("errores de muestras permiten reintentar sin reproducir audio ficticio", async ({ page }) => {
  await page.route("**/samples/piano/manifest.json", route => route.fulfill({ status: 404, body: "missing" }));
  await page.goto("/");
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await page.getByRole("button", { name: "Reproducir", exact: true }).click();
  await expect(page.getByTestId("audio-state")).toContainText("No se encontró el banco local");
  await page.unroute("**/samples/piano/manifest.json");
  await page.getByRole("button", { name: "Reproducir", exact: true }).click();
  await expect(page.getByTestId("audio-state")).toHaveText("Reproduciendo");
});

test("presupuesto, configuración inválida y problema sin solución se distinguen", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Restricciones y presupuestos", { exact: true }).click();
  await page.getByLabel("Expansiones máximas", { exact: true }).fill("1");
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await expect(page.getByTestId("search-status")).toContainText("Se alcanzó el límite de estados");
  await expect(page.getByRole("button", { name: "Reproducir", exact: true })).toBeDisabled();
  await page.getByLabel("Expansiones máximas", { exact: true }).fill("100000");
  await page.getByRole("slider", { name: /Salto máximo/ }).fill("0");
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await expect(page.getByTestId("search-status")).toContainText("No existe una solución");
  for (const name of ["Corchea", "Negra", "Blanca"]) await page.getByRole("checkbox", { name, exact: true }).uncheck();
  await expect(page.getByRole("alert")).toContainText("allowedDurations");
  await expect(page.getByRole("button", { name: "Generar melodía" })).toBeDisabled();
});

test("cancelación inmediata invalida respuestas y permite nueva búsqueda", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "4", exact: true }).click();
  await page.getByLabel("Algoritmo", { exact: true }).selectOption("uniform_cost");
  await page.getByText("Restricciones y presupuestos", { exact: true }).click();
  await page.getByLabel("Alturas mínimas", { exact: true }).fill("8");
  await page.getByLabel("Expansiones máximas", { exact: true }).fill("1000000");
  await page.getByLabel("Sucesores máximos", { exact: true }).fill("5000000");
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await page.getByRole("button", { name: "Cancelar búsqueda" }).click();
  await expect(page.getByTestId("search-status")).toContainText("Búsqueda cancelada");
  await page.getByRole("button", { name: "1", exact: true }).click();
  await page.getByLabel("Alturas mínimas", { exact: true }).fill("3");
  await page.getByLabel("Algoritmo", { exact: true }).selectOption("astar");
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await expect(page.getByTestId("total-cost")).toHaveText("10");
});

test("pantalla móvil sin desbordamiento global y composición de cuatro compases", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "4", exact: true }).click();
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await expect(page.getByTestId("search-status")).toContainText("Melodía encontrada");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
});

test("captura de escritorio y ejecución sin dependencias externas en el navegador", async ({ page }) => {
  const external: string[] = [];
  page.on("request", request => { if (!request.url().startsWith("http://127.0.0.1:4173/")) external.push(request.url()); });
  await page.goto("/");
  await page.getByRole("button", { name: "Generar melodía" }).click();
  await expect(page.getByTestId("search-status")).toContainText("Melodía encontrada");
  await page.screenshot({ path: "test-results/desktop.png", fullPage: true });
  expect(external).toEqual([]);
});
