import { WebSocketServer, WebSocket } from "ws";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";
import { networkInterfaces } from "node:os";

const PORT = 1430;
const HOST = process.env.TAKEONE_HOST || "127.0.0.1";

const DATA_DIR = join(process.cwd(), "collaboration-data");
const DATA_FILE = join(DATA_DIR, "rooms.json");

mkdirSync(DATA_DIR, { recursive: true });

const rooms = new Map();

function clone(value) {
  return structuredClone(value);
}

function loadRooms() {
  try {
    const stored = JSON.parse(
      readFileSync(DATA_FILE, "utf8")
    );

    for (const room of stored) {
      rooms.set(room.code, {
        ...room,
        members: new Map(),
      });
    }

    console.log(`Restored ${rooms.size} room(s)`);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Room recovery failed:", error);
    }
  }
}

function persistRooms() {
  const data = [...rooms.values()].map((room) => ({
    code: room.code,
    project: room.project,
    revision: room.revision,
    sceneVersions: room.sceneVersions,
    comments: room.comments,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  }));

  writeFileSync(
    DATA_FILE + ".tmp",
    JSON.stringify(data, null, 2),
    "utf8"
  );

  renameSync(DATA_FILE + ".tmp", DATA_FILE);
}

loadRooms();

const wss = new WebSocketServer({
  host: HOST,
  port: PORT,
  maxPayload: 8 * 1024 * 1024,
});

const elementTypes = new Set([
  "Action",
  "Character",
  "Dialogue",
  "Parenthetical",
  "Transition",
  "Marker",
]);

function validScene(scene) {
  if (
    !scene ||
    typeof scene.id !== "string" ||
    typeof scene.heading !== "string" ||
    !Array.isArray(scene.blocks)
  ) {
    return false;
  }

  const ids = new Set();

  return scene.blocks.every((block) => {
    if (
      !block ||
      typeof block.id !== "string" ||
      typeof block.text !== "string" ||
      !elementTypes.has(block.type) ||
      ids.has(block.id)
    ) {
      return false;
    }

    ids.add(block.id);
    return true;
  });
}

function validProject(project) {
  if (
    !project ||
    typeof project.id !== "string" ||
    typeof project.title !== "string" ||
    typeof project.author !== "string" ||
    typeof project.updated !== "number" ||
    !["Short film", "Feature film", "Series"].includes(project.kind) ||
    !project.notes ||
    typeof project.notes !== "object" ||
    !Array.isArray(project.scenes)
  ) {
    return false;
  }

  const ids = new Set();

  return project.scenes.every((scene) => {
    if (!validScene(scene) || ids.has(scene.id)) {
      return false;
    }

    ids.add(scene.id);
    return true;
  });
}

function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function broadcast(room, data) {
  for (const member of room.members.values()) {
    send(member.socket, data);
  }
}

function membersOf(room) {
  return [...room.members.values()].map((member) => ({
    id: member.id,
    name: member.name,
    sceneId: member.sceneId,
  }));
}

function broadcastMembers(room) {
  broadcast(room, {
    type: "members",
    members: membersOf(room),
  });
}

function error(ws, message, requestId) {
  send(ws, {
    type: "error",
    message,
    requestId,
  });
}

function leaveRoom(ws) {
  const room = rooms.get(ws.roomCode);

  if (!room) return;

  room.members.delete(ws.clientId);
  ws.roomCode = null;

  broadcastMembers(room);
}

function joinRoom(ws, room, name) {
  leaveRoom(ws);

  ws.roomCode = room.code;

  room.members.set(ws.clientId, {
    id: ws.clientId,
    name: String(name || "Writer").trim().slice(0, 80),
    sceneId: null,
    socket: ws,
  });

  send(ws, {
    type: "joined",
    code: room.code,
    clientId: ws.clientId,
    project: room.project,
    revision: room.revision,
    sceneVersions: room.sceneVersions,
    comments: room.comments,
    members: membersOf(room),
  });

  broadcastMembers(room);
}

function roomCode() {
  let code;

  do {
    code = randomBytes(8)
      .toString("hex")
      .toUpperCase();
  } while (rooms.has(code));

  return code;
}

function commit(room, changes) {
  const next = {
    ...room,
    ...changes,
    updatedAt: Date.now(),
  };

  rooms.set(room.code, next);

  try {
    persistRooms();
  } catch (error) {
    rooms.set(room.code, room);
    throw error;
  }

  return next;
}

wss.on("connection", (ws) => {
  ws.clientId = randomUUID();
  ws.roomCode = null;
  ws.isAlive = true;

  ws.on("pong", () => {
    ws.isAlive = true;
  });

  send(ws, {
    type: "connected",
    clientId: ws.clientId,
  });

  ws.on("message", (raw) => {
    let message;

    try {
      message = JSON.parse(raw.toString());
    } catch {
      error(ws, "Invalid message.");
      return;
    }

    try {
      if (message.type === "create-room") {
        if (!validProject(message.project)) {
          error(ws, "Invalid project.");
          return;
        }

        const code = roomCode();

        const room = {
          code,
          project: clone(message.project),
          revision: 0,
          sceneVersions: Object.fromEntries(
            message.project.scenes.map((scene) => [
              scene.id,
              0,
            ])
          ),
          comments: [],
          members: new Map(),
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };

        rooms.set(code, room);

        try {
          persistRooms();
        } catch (err) {
          rooms.delete(code);
          throw err;
        }

        joinRoom(ws, room, message.name);
        return;
      }

      if (message.type === "join-room") {
        const code = String(message.code || "")
          .trim()
          .toUpperCase();

        const room = rooms.get(code);

        if (!room) {
          error(ws, "Room not found.");
          return;
        }

        joinRoom(ws, room, message.name);
        return;
      }

      if (message.type === "leave-room") {
        leaveRoom(ws);
        return;
      }

      const room = rooms.get(ws.roomCode);

      if (!room) {
        error(ws, "Join a room first.");
        return;
      }

      const member = room.members.get(ws.clientId);

      if (!member) return;

      if (message.type === "presence") {
        member.sceneId = room.project.scenes.some(
          (scene) => scene.id === message.sceneId
        )
          ? message.sceneId
          : null;

        broadcastMembers(room);
        return;
      }

      if (message.type === "save-scene") {
        const scene = message.scene;

        if (!validScene(scene)) {
          error(
            ws,
            "Invalid scene.",
            message.requestId
          );
          return;
        }

        const existing = room.project.scenes.find(
          (item) => item.id === scene.id
        );

        if (!existing) {
          error(
            ws,
            "Scene no longer exists.",
            message.requestId
          );
          return;
        }

        const currentVersion =
          room.sceneVersions[scene.id] ?? 0;

        if (message.baseVersion !== currentVersion) {
          send(ws, {
            type: "scene-conflict",
            requestId: message.requestId,
            scene: existing,
            version: currentVersion,
          });

          return;
        }

        const version = currentVersion + 1;

        const updatedRoom = commit(room, {
          project: {
            ...room.project,
            updated: Date.now(),

            scenes: room.project.scenes.map(
              (item) =>
                item.id === scene.id
                  ? clone(scene)
                  : item
            ),
          },

          sceneVersions: {
            ...room.sceneVersions,
            [scene.id]: version,
          },

          revision: room.revision + 1,
        });

        broadcast(updatedRoom, {
          type: "scene-updated",
          requestId: message.requestId,
          scene,
          version,
          revision: updatedRoom.revision,
          authorId: ws.clientId,
          authorName: member.name,
        });

        return;
      }

      if (message.type === "add-scene") {
        const scene = message.scene;

        if (
          !validScene(scene) ||
          room.project.scenes.some(
            (item) => item.id === scene.id
          )
        ) {
          error(ws, "Invalid new scene.");
          return;
        }

        const updatedRoom = commit(room, {
          project: {
            ...room.project,
            updated: Date.now(),
            scenes: [
              ...room.project.scenes,
              clone(scene),
            ],
          },

          sceneVersions: {
            ...room.sceneVersions,
            [scene.id]: 0,
          },

          revision: room.revision + 1,
        });

        broadcast(updatedRoom, {
          type: "scene-added",
          scene,
          version: 0,
          revision: updatedRoom.revision,
          authorId: ws.clientId,
          authorName: member.name,
        });

        return;
      }

      if (message.type === "add-comment") {
        const sceneExists = room.project.scenes.some(
          (scene) => scene.id === message.sceneId
        );

        const text = String(message.text || "").trim();

        if (!sceneExists || !text || text.length > 10000) {
          error(ws, "Invalid comment.");
          return;
        }

        const comment = {
          id: randomUUID(),
          sceneId: message.sceneId,
          author: member.name,
          text,
          createdAt: Date.now(),
          resolved: false,
        };

        const updatedRoom = commit(room, {
          comments: [...room.comments, comment],
        });

        broadcast(updatedRoom, {
          type: "comments",
          comments: updatedRoom.comments,
        });

        return;
      }

      if (message.type === "resolve-comment") {
        const updatedRoom = commit(room, {
          comments: room.comments.map((comment) =>
            comment.id === message.commentId
              ? {
                  ...comment,
                  resolved: !comment.resolved,
                }
              : comment
          ),
        });

        broadcast(updatedRoom, {
          type: "comments",
          comments: updatedRoom.comments,
        });

        return;
      }

      if (message.type === "refresh") {
        send(ws, {
          type: "snapshot",
          project: room.project,
          revision: room.revision,
          sceneVersions: room.sceneVersions,
          comments: room.comments,
        });

        return;
      }

      error(ws, "Unknown collaboration command.");
    } catch (err) {
      console.error(err);

      error(
        ws,
        "Operation failed. Shared data was not updated.",
        message?.requestId
      );
    }
  });

  ws.on("close", () => {
    leaveRoom(ws);
  });

  ws.on("error", console.error);
});

const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) {
      ws.terminate();
      continue;
    }

    ws.isAlive = false;
    ws.ping();
  }
}, 30000);

wss.on("close", () => {
  clearInterval(heartbeat);
});

wss.on("listening", () => {
  console.log("\nTAKE ONE COLLABORATION SERVER");
  console.log(`Local: ws://localhost:${PORT}`);

  const interfaces = networkInterfaces();

  for (const values of Object.values(interfaces)) {
    for (const address of values || []) {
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

  console.log("\nServer is ready.");
});