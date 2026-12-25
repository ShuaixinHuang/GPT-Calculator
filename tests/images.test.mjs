import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createServer } from "node:http";

const names = ["a.bin", "café.bin", "猫画像.bin", "abc😀漢字xyz.bin", "last.bin"];
for (const root of ["../server", "../GPT-Calculator/server"]) {
  test(`${root} image catalog keeps original filenames and ASCII page rows`, async () => {
    const old = process.cwd();
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "calculator-images-"));
    let server;
    try {
      fs.mkdirSync(path.join(tmp, "images"));
      for (const [i, name] of names.entries()) {
        fs.writeFileSync(path.join(tmp, "images", name), Buffer.alloc(756, i + 1));
      }
      const expected = fs.readdirSync(path.join(tmp, "images"), "utf8");
      const { default: express } = await import(`${root}/node_modules/express/index.js`);
      const { images } = await import(`${root}/routes/images.mjs`);
      process.chdir(tmp);
      const app = express();
      app.use("/image", images());
      server = createServer(app);
      await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
      const url = `http://127.0.0.1:${server.address().port}/image`;
      // Test all IDs independently so that absence of a particular file never
      // masks a bad row or another bad ID.
      const failures = [];
      for (const [id, name] of expected.entries()) {
        const response = await fetch(`${url}/get?id=${id}`);
        const body = Buffer.from(await response.arrayBuffer());
        try {
          assert.equal(response.status, 200);
          assert.deepEqual(body, fs.readFileSync(path.join(tmp, "images", name)));
        } catch (error) { failures.push(`GET ${name}: ${error.message.split("\n")[0]}`); }
      }
      for (let page = 0; page <= 2; page++) {
        const response = await fetch(`${url}/list?p=${page}`);
        const body = Buffer.from(await response.arrayBuffer());
        const rows = expected.slice(page * 4, page * 4 + 4).map((name, row) =>
          (row + ":" + name.replace(/[^ -~]/gu, "?")).padEnd(16).slice(0, 16)).join("");
        try {
          assert.equal(response.status, 200);
          assert.equal(body.length, rows.length);
          assert.equal(body.toString("ascii"), rows);
          assert.ok(body.every(byte => byte >= 32 && byte <= 126));
        } catch (error) { failures.push(`LIST page ${page}: ${error.message.split("\n")[0]}`); }
      }
      assert.equal((await fetch(`${url}/get?id=5`)).status, 400);
      assert.equal((await fetch(`${url}/get?id=-1`)).status, 400);
      assert.equal((await fetch(`${url}/list?p=-1`)).status, 400);
      assert.deepEqual(failures, []);
    } finally {
      if (server) await new Promise(resolve => server.close(resolve));
      process.chdir(old);
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
}
