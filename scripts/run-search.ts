import { readFile } from "node:fs/promises";
import { search } from "../src/core/search/search.js";

try {
  const file = process.argv[2];
  if (!file) throw new Error("Uso: npm run search -- <solicitud.json>");
  let input: unknown;
  const contents = await readFile(file, "utf8");
  try { input = JSON.parse(contents); }
  catch {
    console.log(JSON.stringify({ ...search(null), errors: ["El archivo no contiene JSON válido."] }, null, 2));
    process.exit(1);
  }
  const result = search(input);
  console.log(JSON.stringify(result, null, 2));
  if (result.status !== "SOLVED") process.exitCode = 1;
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
