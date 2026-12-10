import { WebSocketServer } from "ws";

import {
  setupWSConnection,
  setPersistence,
} from "@y/websocket-server/utils";

import * as Y from "yjs";

import {
  mkdirSync,
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
} from "node:fs";

import {
  join,
} from "node:path";

import {
  createHash,
} from "node:crypto";

import {
  networkInterfaces,
} from "node:os";

const PORT = 1431;

const DIRECTORY = join(
  process.cwd(),
  "live-collaboration-data"
);

mkdirSync(DIRECTORY, {
  recursive: true,
});

function getPath(roomName) {
  const hash = createHash("sha256")
    .update(roomName)
    .digest("hex");

  return join(DIRECTORY, `${hash}.bin`);
}

function saveDocument(roomName, doc) {
  const path = getPath(roomName);

  const state = Y.encodeStateAsUpdate(doc);

  writeFileSync(
    path + ".tmp",
    Buffer.from(state)
  );

  renameSync(
    path + ".tmp",
    path
  );
}

setPersistence({
  bindState: async (roomName, doc) => {
    const path = getPath(roomName);

    if (existsSync(path)) {
      const data = readFileSync(path);

      Y.applyUpdate(
        doc,
        new Uint8Array(data)
      );
    }

    doc.on("update", () => {
      try {
        saveDocument(roomName, doc);
      } catch (error) {
        console.error(
          "Cannot persist room:",
          roomName,
          error
        );
      }
    });
  },

  writeState: async (roomName, doc) => {
    saveDocument(roomName, doc);
  },
});

const server = new WebSocketServer({
  host: process.env.TAKEONE_HOST || "127.0.0.1",
  port: PORT,
  maxPayload: 16 * 1024 * 1024,
});

server.on("connection", (socket, request) => {
  const roomName = String(
    request.url || ""
  ).split("?")[0].replace(/^\/+/, "");

  if (!/^takeone-[a-f0-9]{32}$/.test(roomName)) {
    socket.close(
      1008,
      "Invalid room"
    );

    return;
  }

  setupWSConnection(
    socket,
    request,
    {
      docName: roomName,
    }
  );
});

server.on("listening", () => {
  console.log("");
  console.log("==============================");
  console.log(" TAKE ONE LIVE COLLABORATION");
  console.log("==============================");
  console.log("");

  console.log(
    `Local: ws://localhost:${PORT}`
  );

  for (
    const addresses
    of Object.values(networkInterfaces())
  ) {
    for (const address of addresses || []) {
      if (
        address.family === "IPv4" &&
        !address.internal
      ) {
        console.log(
          `Network: ws://${address.address}:${PORT}`
        );
      }
    }
  }

  console.log("");
  console.log("Live collaboration is ready.");
  console.log("");
});

server.on("error", (error) => {
  console.error(error);
});