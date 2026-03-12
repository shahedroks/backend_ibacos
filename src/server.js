/** @format */
import http from "http";
import app from "./app.js";
import { initializeFirebase } from "./utils/firebase.js";
import { checkDatabaseConnection } from "./prisma.js";
import { initRealtime } from "./realtime/index.js";

try {
  initializeFirebase();
} catch (error) {
  console.error("❌ Failed to initialize Firebase:", error);
}
const host = "103.208.183.248" || "0.0.0.0";

const startServer = async () => {
  const PORT = Number(process.env.PORT) || 5000;

  try {
    const dbConnected = await checkDatabaseConnection(3, 2000);
    if (!dbConnected) {
      console.warn("⚠️ DB not confirmed, starting server anyway.");
    }
  } catch (e) {
    console.warn("⚠️ DB check threw error, starting server anyway:", e?.message);
  }

  const httpServer = http.createServer(app);
  initRealtime(httpServer);

  httpServer.listen(PORT, host, () => {
    console.log(`🚀 FSM Server running on port ${PORT}`);
    console.log(`🔌 Realtime (Socket.io) enabled at path /socket.io/`);
  });
};

startServer();
