import express from "express";
import path from "path";
import fs from "fs";
import { formatPage, parseIndex } from "./util/paged.mjs";

export function images() {
  const router = express.Router();

  const imageDir = path.join(process.cwd(), "images");

  const images = fs.readdirSync(imageDir, {
    withFileTypes: false,
    encoding: "utf8",
  });

  const imageLabels = images.map((name) => name.replace(/[^ -~]/gu, "?"));

  router.get("/list", (req, res) => {
    const page = parseIndex(req.query.p ?? "0");
    if (page === null) return res.sendStatus(400);
    res.send(formatPage(imageLabels, page));
  });

  router.get("/get", (req, res) => {
    const entry = parseIndex(req.query.id);
    if (entry === null || entry >= images.length) return res.sendStatus(400);

    const image = images[entry];

    console.log({ image });

    res.sendFile(path.join(process.cwd(), "images", image), {
      headers: {
        "Content-Type": "application/octet-stream",
      },
    });
  });

  return router;
}
