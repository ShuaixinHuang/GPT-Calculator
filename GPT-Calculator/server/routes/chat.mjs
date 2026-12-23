import express from "express";
import { createChatStore } from "./util/chat.mjs";

export async function chat() {
  const routes = express.Router();
  const store = createChatStore();

  routes.get("/messages", (req, res) => {
    const page = store.messages(req.query);
    if (page === null) return res.sendStatus(400);
    res.type("text/plain").send(page);
  });

  routes.get("/send", (req, res) => {
    res.sendStatus(store.send(req.query) ? 200 : 400);
  });

  return routes;
}
