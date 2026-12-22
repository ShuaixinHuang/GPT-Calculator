import assert from "node:assert/strict";
import test from "node:test";

for (const root of ["../server", "../GPT-Calculator/server"]) {
  const { parseIndex, formatPage } = await import(`${root}/routes/util/paged.mjs`);

  test(`${root} handles partial, full and empty calculator pages`, () => {
    const names = ["a", "b", "c", "d", "last"];
    assert.equal(formatPage(names, 0).length, 64);
    assert.equal(formatPage(names, 1), "0:last".padEnd(16));
    assert.equal(formatPage(names, 2), "");
    assert.equal(formatPage([], 0), "");
    assert.equal(formatPage(["abcdefghijklmnopqrstuvwxyz"], 0), "0:abcdefghijklmn");
  });

  test(`${root} only accepts complete unsigned decimal indices`, () => {
    assert.equal(parseIndex("0"), 0);
    assert.equal(parseIndex("003"), 3);
    for (const bad of ["", " ", "-1", "1.5", "1a", "0xf", "1e2", "9007199254740992", ["1"], {}, undefined]) {
      assert.equal(parseIndex(bad), null);
    }
  });
}
