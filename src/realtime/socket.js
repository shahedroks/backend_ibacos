/** @format */

// src/realtime/socket.js – Socket.io server: auth, rooms, emit helpers
import { Server } from "socket.io";
import { verifyToken } from "../utils/jwt.js";

let io = null;

const ROOM_USER = (userId) => `user:${userId}`;
const ROOM_ROLE = (role) => `role:${role}`;

/**
 * Initialize Socket.io on the HTTP server. Call once from server.js.
 * @param {import('http').Server} httpServer - The HTTP server (from http.createServer(app))
 */
export function initRealtime(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL
        ? process.env.FRONTEND_URL.split(",").map((s) => s.trim())
        : ["http://localhost:3000", "http://localhost:3001"],
      methods: ["GET", "POST"],
      credentials: true,
    },
    path: "/socket.io/",
    transports: ["websocket", "polling"],
  });

  io.use((socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.query?.token ||
      socket.handshake.headers?.authorization?.replace?.("Bearer ", "");

    if (!token) {
      return next(new Error("Authentication required"));
    }

    try {
      const decoded = verifyToken(token);
      socket.userId = decoded.id;
      socket.role = decoded.role;
      socket.phone = decoded.phone;
      next();
    } catch (err) {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.userId;
    const role = socket.role;

    socket.join(ROOM_USER(userId));
    socket.join(ROOM_ROLE(role));

    console.log(
      `🔌 Realtime: user ${userId} (${role}) connected, socket ${socket.id}`
    );

    socket.on("disconnect", (reason) => {
      console.log(
        `🔌 Realtime: user ${userId} disconnected (${reason}), socket ${socket.id}`
      );
    });
  });

  return io;
}

/**
 * Get the Socket.io server instance. Returns null if initRealtime() has not been called.
 */
export function getIO() {
  return io;
}

/**
 * Emit to a specific user (all their tabs/devices).
 */
export function emitToUser(userId, event, data) {
  if (!io) return;
  io.to(ROOM_USER(Number(userId))).emit(event, data);
}

/**
 * Emit to all users with a given role (e.g. DISPATCHER, ADMIN).
 */
export function emitToRole(role, event, data) {
  if (!io) return;
  io.to(ROOM_ROLE(role)).emit(event, data);
}

/**
 * Emit to multiple roles.
 */
export function emitToRoles(roles, event, data) {
  if (!io || !Array.isArray(roles)) return;
  roles.forEach((role) => io.to(ROOM_ROLE(role)).emit(event, data));
}

/**
 * Emit to all connected clients.
 */
export function emitToAll(event, data) {
  if (!io) return;
  io.emit(event, data);
}
