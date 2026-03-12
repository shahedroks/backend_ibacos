/** @format */

// src/realtime/index.js – Public API for realtime
export {
  initRealtime,
  getIO,
  emitToUser,
  emitToRole,
  emitToRoles,
  emitToAll,
} from "./socket.js";
export { REALTIME_EVENTS } from "./events.js";
