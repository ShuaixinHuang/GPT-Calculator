import { randomUUID } from "node:crypto";
import { closeSync, openSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { parseIndex } from "./paged.mjs";

const ROW_BYTES = 16;
const PAGE_ROWS = 7;

function loadRooms(file) {
  let bytes;
  try {
    bytes = readFileSync(file);
  } catch (error) {
    if (error.code === "ENOENT") return {};
    throw error;
  }
  const rooms = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  if (!rooms || typeof rooms !== "object" || Array.isArray(rooms) ||
      !Object.values(rooms).every(room => Array.isArray(room) && room.every(m => typeof m === "string"))) {
    throw new Error("Invalid chat history");
  }
  return rooms;
}

// Publish a complete JSON snapshot before exposing the new message to readers.
function saveRooms(file, rooms) {
  const temp = `${file}.${randomUUID()}.tmp`;
  const fd = openSync(temp, "wx", 0o600);
  try {
    try {
      writeFileSync(fd, JSON.stringify(rooms), "utf8");
    } finally {
      closeSync(fd);
    }
    renameSync(temp, file);
  } catch (error) {
    rmSync(temp, { force: true });
    throw error;
  }
}

// The ESP32 receives bytes in a fixed buffer. Never cut a UTF-8 character in two.
function wrap(message) {
  const rows = [];
  let row = "";
  let used = 0;
  for (const char of message) {
    const size = Buffer.byteLength(char);
    if (used + size > ROW_BYTES) {
      rows.push(row + " ".repeat(ROW_BYTES - used));
      row = "";
      used = 0;
    }
    row += char;
    used += size;
  }
  if (used) rows.push(row + " ".repeat(ROW_BYTES - used));
  return rows;
}

function chatPage(messages, page) {
  let skip = page * PAGE_ROWS;
  const rows = [];
  for (let i = messages.length - 1; i >= 0; i--) {
    const lines = wrap(messages[i]);
    if (skip >= lines.length) {
      skip -= lines.length;
      continue;
    }
    for (let j = lines.length - 1 - skip; j >= 0; j--) {
      rows.push(lines[j]);
      if (rows.length === PAGE_ROWS) return rows.reverse().join("");
    }
    skip = 0;
  }
  return rows.reverse().join("");
}

export function createChatStore(file = "chat.json") {
  // One router owns the history. Load on demand so a damaged file cannot block other routes.
  let rooms;
  return {
    messages({ c, p = "0" }) {
      const room = parseIndex(c);
      const page = parseIndex(p);
      if (room === null || page === null) return null;
      rooms ??= loadRooms(file);
      return chatPage(rooms[room] ?? [], page);
    },

    send({ c, id, m }) {
      const room = parseIndex(c);
      if (room === null || typeof id !== "string" || !id.trim() || typeof m !== "string" || !m) {
        return false;
      }
      rooms ??= loadRooms(file);
      const message = `${Array.from(id).slice(0, 3).join("")}:${m}`;
      const next = { ...rooms, [room]: [...(rooms[room] ?? []), message] };
      saveRooms(file, next);
      rooms = next;
      return true;
    },
  };
}
