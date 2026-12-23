import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "calculator-chat-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return { dir, file: join(dir, "chat.json") };
}

for (const root of ["../server", "../GPT-Calculator/server"]) {
  const { createChatStore } = await import(`${root}/routes/util/chat.mjs`);

  test(`${root} preserves all rooms on the first send and after restart`, (t) => {
    const { file } = fixture(t);
    const initial = { 1: ["A:你好"], 2: ["B:old"] };
    writeFileSync(file, JSON.stringify(initial));
    const store = createChatStore(file);
    assert.equal(store.send({ c: "01", id: "AB😀C", m: "消息" }), true);
    assert.equal(store.send({ c: "1", id: "DEFG", m: "123" }), true);
    assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), {
      1: ["A:你好", "AB😀:消息", "DEF:123"],
      2: ["B:old"],
    });
    const fresh = createChatStore(file);
    assert.equal(fresh.messages({ c: "1" }), "A:你好        AB😀:消息   DEF:123         ");
    assert.equal(fresh.messages({ c: "2" }), "B:old".padEnd(16));
  });

  test(`${root} paginates backwards without overlaps or repeated history`, (t) => {
    const { file } = fixture(t);
    const rows = Array.from({ length: 15 }, (_, i) => String(i).padEnd(16));
    writeFileSync(file, JSON.stringify({ 0: [rows.slice(0, 5).join(""), ...rows.slice(5)] }));
    const store = createChatStore(file);
    assert.equal(store.messages({ c: "0" }), rows.slice(8).join(""));
    assert.equal(store.messages({ c: "0", p: "1" }), rows.slice(1, 8).join(""));
    assert.equal(store.messages({ c: "0", p: "2" }), rows[0]);
    assert.equal(store.messages({ c: "0", p: "3" }), "");
    assert.equal(store.messages({ c: "9" }), "");
  });

  test(`${root} wraps whole UTF-8 characters within the calculator buffer`, (t) => {
    const { file } = fixture(t);
    const store = createChatStore(file);
    assert.equal(store.messages({ c: "0" }), "");
    assert.ok(store.send({ c: "0", id: "A", m: "字".repeat(5) + "😀".repeat(21) }));
    const page = store.messages({ c: "0" });
    assert.equal(Buffer.byteLength(page), 112);
    assert.equal(page.replaceAll(" ", ""), "A:" + "字".repeat(5) + "😀".repeat(21));
    assert.equal(store.messages({ c: "0", p: "1" }), "");
  });

  test(`${root} rejects invalid room, page, sender and message before writing`, (t) => {
    const { file, dir } = fixture(t);
    const store = createChatStore(file);
    const valid = { c: "1", id: "u", m: "hi" };
    for (const bad of ["1x", "-1", "1.5", ["0"], {}, "9007199254740992"]) {
      assert.equal(store.messages({ c: bad }), null);
      assert.equal(store.messages({ c: "1", p: bad }), null);
      assert.equal(store.send({ ...valid, c: bad }), false);
    }
    for (const bad of [undefined, "", ["x"], {}]) {
      assert.equal(store.send({ ...valid, id: bad }), false);
      assert.equal(store.send({ ...valid, m: bad }), false);
    }
    assert.deepEqual(readdirSync(dir), []);
  });

  test(`${root} never replaces unreadable or invalid history with an empty room`, (t) => {
    const { file } = fixture(t);
    const store = createChatStore(file);
    for (const raw of ["{", "[]", '{"0":[1]}', Buffer.from([0xff])]) {
      writeFileSync(file, raw);
      assert.throws(() => store.send({ c: "0", id: "A", m: "hi" }));
      assert.deepEqual(readFileSync(file), Buffer.from(raw));
    }
  });

  test(`${root} a failed replacement leaves no phantom message or temporary file`, (t) => {
    const { file, dir } = fixture(t);
    const store = createChatStore(file);
    assert.equal(store.messages({ c: "0" }), "");
    mkdirSync(file);
    assert.throws(() => store.send({ c: "0", id: "A", m: "hi" }));
    assert.equal(store.messages({ c: "0" }), "");
    assert.deepEqual(readdirSync(dir), ["chat.json"]);
  });
}
