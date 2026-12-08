import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

test("aucun marqueur de conflit de fusion dans le code (<<<<<<<, =======, >>>>>>>)", () => {
  // git grep : code 1 = rien trouvé (ce qu’on veut), 0 = des marqueurs, autre = git absent.
  const r = spawnSync("git", ["grep", "-nE", "^(<<<<<<<|=======|>>>>>>>)( |$)", "--", ".", ":!*.md"], { encoding: "utf8" });
  if (r.error || r.status > 1) return;
  assert.equal(r.status, 1, `Marqueurs de conflit :\n${r.stdout}`);
});
