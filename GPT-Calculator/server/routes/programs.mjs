import express from "express";
import path from "path";
import fs from "fs";
import { formatPage, parseIndex } from "./util/paged.mjs";
import * as p8 from "../../prepare8xp.mjs";

export function programs() {
  const router = express.Router();

  const programDir = path.join(process.cwd(), "programs");

  const programs = fs.readdirSync(programDir, {
    withFileTypes: false,
    encoding: "ascii",
  });

  router.get("/list", (req, res) => {
    const page = parseIndex(req.query.p ?? "0");
    if (page === null) return res.sendStatus(400);
    res.send(formatPage(programs, page));
  });

  router.get("/get_name", (req, res) => {
    const entry = parseIndex(req.query.id);
    if (entry === null || entry >= programs.length) return res.sendStatus(400);

    const program = programs[entry].substring(0, 10).toUpperCase();
    res.send(program);
  });

  router.get("/get", (req, res) => {
    const entry = parseIndex(req.query.id);
    if (entry === null || entry >= programs.length) return res.sendStatus(400);

    const program = programs[entry];

    console.log({ program });

    const bytes = Buffer.from(p8.prepare8xp(path.join(process.cwd(), "programs", program)));

    res.setHeader("Content-Type", "application/octet-stream");
    res.send(bytes);
  });

  return router;
}
