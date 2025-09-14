import express from "express";
import http from "http";
import { Server } from "socket.io";
import path from "path";

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
  },
});

// Map<roomId, Map<socketId, userName>>
const rooms = new Map();

io.on("connection", (socket) => {
  console.log("User Connected:", socket.id);

  let currentRoom = null;

  // User joins a room
  socket.on("join", ({ roomId, userName }) => {
    currentRoom = roomId;

    if (!rooms.has(roomId)) {
      rooms.set(roomId, new Map());
    }

    rooms.get(roomId).set(socket.id, userName);

    // Emit updated users list
    io.to(roomId).emit(
      "userJoined",
      Array.from(rooms.get(roomId).values())
    );

    socket.join(roomId);
  });

  // Code changes
  socket.on("codeChange", ({ roomId, code }) => {
    socket.to(roomId).emit("codeUpdate", code);
  });

  // Typing indicator
  socket.on("typing", ({ roomId, userName }) => {
    socket.to(roomId).emit("userTyping", userName);
  });

  // Language change
  socket.on("languageChange", ({ roomId, language }) => {
    io.to(roomId).emit("languageUpdate", language);
  });

  // User leaves room
  socket.on("leaveRoom", () => {
    if (currentRoom && rooms.has(currentRoom)) {
      rooms.get(currentRoom).delete(socket.id);

      // Emit updated users list
      io.to(currentRoom).emit(
        "userJoined",
        Array.from(rooms.get(currentRoom).values())
      );

      socket.leave(currentRoom);

      // Delete room if empty
      if (rooms.get(currentRoom).size === 0) {
        rooms.delete(currentRoom);
      }

      currentRoom = null;
    }
  });

  // On disconnect
  socket.on("disconnect", () => {
    if (currentRoom && rooms.has(currentRoom)) {
      rooms.get(currentRoom).delete(socket.id);

      io.to(currentRoom).emit(
        "userJoined",
        Array.from(rooms.get(currentRoom).values())
      );

      // Delete room if empty
      if (rooms.get(currentRoom).size === 0) {
        rooms.delete(currentRoom);
      }
    }

    console.log("User Disconnected:", socket.id);
  });
});

// Serve frontend
const __dirname = path.resolve();
app.use(express.static(path.join(__dirname, "../frontend/real-time-editor/dist")));
app.get("/*", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/real-time-editor/dist", "index.html"));
});

const port = process.env.PORT || 5000;
server.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
