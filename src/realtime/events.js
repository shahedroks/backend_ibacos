/** @format */

// src/realtime/events.js – Event names for Socket.io (shared with clients)

export const REALTIME_EVENTS = {
  // Work orders
  WORK_ORDER_CREATED: "work_order:created",
  WORK_ORDER_ASSIGNED: "work_order:assigned",
  WORK_ORDER_ACCEPTED: "work_order:accepted",
  WORK_ORDER_DECLINED: "work_order:declined",
  WORK_ORDER_STARTED: "work_order:started",
  WORK_ORDER_COMPLETED: "work_order:completed",
  WORK_ORDER_CANCELLED: "work_order:cancelled",
  WORK_ORDER_PAID: "work_order:paid",

  // Technician availability / location
  TECHNICIAN_STATUS: "technician:status",
  TECHNICIAN_LOCATION: "technician:location",
  // Technician jobs list should be refreshed (incoming/active/done)
  TECHNICIAN_JOBS_UPDATED: "technician:jobs_updated",

  // Notifications (new in-app notification)
  NOTIFICATION_NEW: "notification:new",

  // Service requests
  SERVICE_REQUEST_CREATED: "service_request:created",
  SERVICE_REQUEST_CONVERTED: "service_request:converted",

  // Payment / Payout
  PAYMENT_VERIFIED: "payment:verified",
  PAYOUT_PROCESSED: "payout:processed",
};

export default REALTIME_EVENTS;
