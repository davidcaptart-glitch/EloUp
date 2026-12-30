import { expect, it } from "vitest";
import { isQuiet } from "../src/lib/update";

it("only updates where nothing can be lost", () => {
  for (const path of ["/", "/partidas/", "/academia/", "/coach/", "/novedades/"]) expect(isQuiet(path, "", false), path).toBe(true);
  for (const path of ["/jugar/", "/entrenar/", "/tablero/", "/partida/", "/variante/", "/ajustes/"]) expect(isQuiet(path, "", false), path).toBe(false);
  expect(isQuiet("/academia/", "?leccion=coz", false)).toBe(false);
  expect(isQuiet("/partidas/", "", true)).toBe(false);
});
