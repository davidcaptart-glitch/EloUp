import { expect, it } from "vitest";
import pkg from "../package.json";
import { RELEASES, VERSION } from "../src/lib/changelog";

it("documents the version being shipped, newest first and without repeats", () => {
  expect(VERSION).toBe(pkg.version);
  const key = (v: string) => v.split(".").reduce((n, p) => n * 1000 + Number(p), 0);
  const keys = RELEASES.map((r) => key(r.version));
  expect(keys).toEqual([...new Set(keys)].sort((a, b) => b - a));
  for (const r of RELEASES) expect(r.changes.every((c) => c.what && c.why)).toBe(true);
});
