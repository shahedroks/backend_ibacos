# Real-time updates (Socket.io)

The backend uses **Socket.io** so web and mobile clients can receive live updates without polling.

## Server setup

- Socket.io is attached to the same HTTP server as Express.
- Path: **`/socket.io/`** (default).
- **Authentication**: JWT required. Pass the token in one of:
  - `auth.token` (handshake auth object)
  - `query.token`
  - `Authorization: Bearer <token>` header

## Connecting (Web)

```javascript
import { io } from 'socket.io-client';

const socket = io('https://your-api.com', {
  path: '/socket.io/',
  auth: {
    token: 'YOUR_JWT_TOKEN'
  },
  transports: ['websocket', 'polling']
});

socket.on('connect', () => {
  console.log('Realtime connected');
});

socket.on('connect_error', (err) => {
  console.error('Realtime error:', err.message); // e.g. "Invalid or expired token"
});

// Listen for events (see Event names below)
socket.on('notification:new', (data) => {
  console.log('New notification', data);
});

socket.on('work_order:assigned', (data) => {
  console.log('WO assigned to you', data);
  // data: { workOrderId, woNumber, status, ... }
});
```

## Connecting (Mobile – React Native / Flutter / etc.)

Use the same Socket.io client with your API base URL and JWT:

- **React Native**: `socket.io-client` (same as web).
- **Flutter**: `socket_io_client` package. **→ Full Flutter guide (technician jobs + notifications): [REALTIME_FLUTTER.md](./REALTIME_FLUTTER.md)**
- **Native iOS/Android**: use a WebSocket client that supports Socket.io protocol, or the official Socket.io client for your platform.

Example (React Native):

```javascript
import { io } from 'socket.io-client';

const socket = io(API_BASE_URL, {
  path: '/socket.io/',
  auth: { token: await getAuthToken() },
  transports: ['websocket', 'polling']
});
```

## Event names and payloads

Clients receive **server → client** events only (no custom client events required).

| Event | Who receives | Typical payload |
|-------|----------------|-----------------|
| `notification:new` | Specific user | `{ id, type, title, message, dataJson, createdAt, ... }` |
| `work_order:created` | Dispatcher, Admin, Call center | `{ workOrderId, woNumber, status, srId, customerId, technicianId, dispatcherId }` |
| `work_order:assigned` | Assigned technician + Dispatcher/Admin/Call center | Same shape |
| `work_order:accepted` | Dispatcher, Admin, Call center + technician | Same shape |
| `work_order:declined` | Dispatcher, Admin, Call center | Same shape |
| `work_order:started` | Dispatcher, Admin, Call center + customer | Same shape |
| `work_order:completed` | Dispatcher, Admin, Call center + customer | Same shape |
| `work_order:cancelled` | Technician, customer, Dispatcher/Admin/Call center | + `cancelReason` |
| `work_order:paid` | Technician, customer, Dispatcher/Admin/Call center | + `paymentId` |
| `technician:status` | Dispatcher, Admin, Call center | `{ technicianId, locationStatus, lastUpdated?, lastLatitude?, lastLongitude? }` |
| `technician:location` | Dispatcher, Admin, Call center | `{ technicianId, latitude, longitude, locationStatus, locationUpdatedAt }` |
| `technician:jobs_updated` | Specific technician | `{ technicianId, reason }` – client should refetch `/api/technician/jobs` |
| `service_request:created` | Dispatcher, Admin, Call center | `{ serviceRequestId, srNumber, status, customerId, categoryId, source }` |
| `payment:verified` | Customer | Same as `work_order:paid` payload when payment is approved |

## Rooms

- Each socket is placed in **`user:<userId>`** and **`role:<role>`** (e.g. `role:DISPATCHER`).
- The server emits by user or by role, so you only need to subscribe to the event names above; no room subscription on the client.

## CORS

Allowed origins come from `FRONTEND_URL` (comma-separated) or default `http://localhost:3000`, `http://localhost:3001`. Set `FRONTEND_URL` in production (e.g. `https://app.example.com`).

## Reconnecting and token refresh

- If the JWT expires, the client will get `connect_error`. Refresh the token and reconnect with the new token.
- Socket.io handles reconnect automatically; pass the latest token in `auth.token` on each connection.
