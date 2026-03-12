# Flutter: Realtime Technician Jobs & Notifications

This guide explains how to get **realtime updates** in your Flutter app for:

1. **Technician jobs** – `GET /api/technician/jobs` (incoming / active / done)
2. **Notifications** – in-app notifications as they arrive

The server uses **Socket.IO**. Your Flutter app connects once, listens for events, and refreshes data when the server says something changed.

---

## 1. Add dependency

In `pubspec.yaml`:

```yaml
dependencies:
  socket_io_client: ^2.0.3+1
  # and your existing: http / dio, etc.
```

Then run:

```bash
flutter pub get
```

---

## 2. Server details

| Item | Value |
|------|--------|
| **Base URL** | `http://103.208.183.248:4000` |
| **Socket path** | `/socket.io/` |
| **Auth** | JWT – same token you use for `Authorization: Bearer <token>` on REST APIs |

Technician jobs API:

- **URL:** `http://103.208.183.248:4000/api/technician/jobs`
- **Query:** `?status=incoming` \| `?status=active` \| `?status=done` (optional; omit for all)
- **Headers:** `Authorization: Bearer <your_jwt>`

Notifications API (if you have one, e.g. list notifications):

- Use your existing notifications endpoint with the same JWT.

---

## 3. Connect Socket.IO with JWT

Create a realtime service that connects when the user logs in and disconnects when they log out.

```dart
import 'package:socket_io_client/socket_io_client.dart' as IO;

class RealtimeService {
  IO.Socket? _socket;
  static const String baseUrl = 'http://103.208.183.248:4000';

  bool get isConnected => _socket?.connected ?? false;

  void connect(String jwtToken) {
    if (_socket?.connected == true) return;

    _socket = IO.io(
      baseUrl,
      IO.OptionBuilder()
          .setPath('/socket.io/')
          .setTransports(['websocket', 'polling'])
          .setAuth({'token': jwtToken})
          .enableForceNew()
          .build(),
    );

    _socket!.onConnect((_) {
      print('Realtime: connected');
    });

    _socket!.onConnectError((err) {
      print('Realtime: connect_error $err');
    });

    _socket!.onDisconnect((_) {
      print('Realtime: disconnected');
    });
  }

  void disconnect() {
    _socket?.disconnect();
    _socket?.dispose();
    _socket = null;
  }

  /// Call when JWT is refreshed (e.g. after login refresh).
  void updateTokenAndReconnect(String newJwt) {
    disconnect();
    connect(newJwt);
  }

  /// Listen for an event from server.
  void on(String event, void Function(dynamic) handler) {
    _socket?.on(event, handler);
  }

  /// Remove listener (optional, for cleanup).
  void off(String event) {
    _socket?.off(event);
  }
}
```

Use it after login:

```dart
final realtime = RealtimeService();
realtime.connect(userJwtToken);
```

On logout:

```dart
realtime.disconnect();
```

---

## 4. Realtime technician jobs

When the server changes a technician’s jobs (assign, accept, start, complete, cancel, paid), it emits:

**Event name:** `technician:jobs_updated`  
**Payload:** `{ "technicianId": number, "reason": string }`

When you receive this event, **refetch** `GET /api/technician/jobs` (and optionally with `?status=incoming`, `?status=active`, `?status=done`) and update your UI.

### Example: listen and refetch

```dart
import 'dart:convert';
import 'package:http/http.dart' as http;

class TechnicianJobsRealtime {
  final RealtimeService realtime;
  final String jwtToken;
  final void Function(Map<String, dynamic> jobsResponse) onJobsUpdated;

  TechnicianJobsRealtime({
    required this.realtime,
    required this.jwtToken,
    required this.onJobsUpdated,
  }) {
    realtime.on('technician:jobs_updated', _onJobsUpdated);
  }

  void _onJobsUpdated(dynamic data) async {
    print('technician:jobs_updated => $data');
    await _fetchAndNotify();
  }

  static const String _baseUrl = 'http://103.208.183.248:4000';

  Future<void> _fetchAndNotify() async {
    try {
      final response = await http.get(
        Uri.parse('$_baseUrl/api/technician/jobs'),
        headers: {'Authorization': 'Bearer $jwtToken'},
      );
      if (response.statusCode == 200) {
        final json = jsonDecode(response.body) as Map<String, dynamic>;
        onJobsUpdated(json); // { jobs: [...], count: n, status: "all" }
      }
    } catch (e) {
      print('Failed to refetch jobs: $e');
    }
  }

  void dispose() {
    realtime.off('technician:jobs_updated');
  }
}
```

Usage in your jobs screen (e.g. with a state notifier or setState):

```dart
// After login, connect socket and set up jobs realtime
realtime.connect(jwtToken);

final jobsRealtime = TechnicianJobsRealtime(
  realtime: realtime,
  jwtToken: jwtToken,
  onJobsUpdated: (response) {
    setState(() {
      jobs = response['jobs'] as List? ?? [];
      count = response['count'] as int? ?? 0;
    });
  },
);

// When leaving screen or logging out
jobsRealtime.dispose();
```

If you use **tabs** (incoming / active / done), you can refetch all three when `technician:jobs_updated` fires:

```dart
realtime.on('technician:jobs_updated', (_) async {
  await refreshIncomingJobs();
  await refreshActiveJobs();
  await refreshDoneJobs();
});
```

---

## 5. Realtime notifications

When the server creates a notification for the user, it emits:

**Event name:** `notification:new`  
**Payload (typical):**

```json
{
  "id": 123,
  "type": "WO_ASSIGNED",
  "title": "New job assigned",
  "message": "You have been assigned WO-12345.",
  "dataJson": "{\"workOrderId\":1,\"woNumber\":\"WO-12345\"}",
  "createdAt": "2025-03-13T10:00:00.000Z",
  "workOrderId": 1,
  "woNumber": "WO-12345"
}
```

- `id` – notification ID (for marking as read, etc.)
- `type` – e.g. `WO_ASSIGNED`, `WO_ACCEPTED`, `PAYMENT_VERIFIED`, etc.
- `title`, `message` – display text
- `dataJson` – optional JSON string with extra data; server may also send same fields at top level (e.g. `workOrderId`, `woNumber`)

### Example: listen and show in UI

```dart
void setupNotificationRealtime(RealtimeService realtime, void Function(Map<String, dynamic> notification) onNotification) {
  realtime.on('notification:new', (data) {
    if (data is Map<String, dynamic>) {
      onNotification(data);
      // e.g. show SnackBar, insert into notifications list, update badge
    }
  });
}
```

Example callback: add to list and refresh badge:

```dart
List<Map<String, dynamic>> notifications = [];
int unreadCount = 0;

setupNotificationRealtime(realtime, (notification) {
  setState(() {
    notifications.insert(0, notification);
    unreadCount++;
  });
  // Optional: show SnackBar
  ScaffoldMessenger.of(context).showSnackBar(
    SnackBar(content: Text(notification['title'] ?? 'New notification')),
  );
});
```

If you have a **GET notifications API**, you can instead refetch that list when `notification:new` arrives:

```dart
realtime.on('notification:new', (_) async {
  await fetchNotifications(); // your existing API call
});
```

---

## 6. Events relevant to technician app

| Event | When | What to do in Flutter |
|-------|------|------------------------|
| `technician:jobs_updated` | Jobs list changed (assign/accept/start/complete/cancel/paid) | Call `GET /api/technician/jobs` and update UI |
| `notification:new` | New in-app notification | Add to list / show SnackBar / update badge / or refetch notifications API |
| `work_order:assigned` | WO assigned to this technician | Optional: same as jobs_updated or show a toast |
| `work_order:accepted` | Technician accepted | Optional: refresh jobs |
| `work_order:cancelled` | WO cancelled | Refresh jobs (also sent via `technician:jobs_updated`) |
| `work_order:paid` | WO paid | Refresh jobs (also sent via `technician:jobs_updated`) |

For **technician jobs** and **notifications**, the two you must handle for realtime are:

- `technician:jobs_updated` → refetch **technician jobs**.
- `notification:new` → update **notifications** (and/or show in UI).

---

## 7. Full flow summary

1. **Login** → get JWT → `realtime.connect(jwt)`.
2. **Jobs screen** → subscribe to `technician:jobs_updated` → on event, call `GET /api/technician/jobs` and set state.
3. **Notifications** → subscribe to `notification:new` → on event, add to list or refetch notifications API and update UI.
4. **Logout** → `realtime.disconnect()`.
5. **Token refresh** → `realtime.updateTokenAndReconnect(newJwt)`.

---

## 8. Token expiry and reconnect

- If the server rejects the token, you get `connect_error`. Refresh the JWT (e.g. refresh token flow) and call `realtime.updateTokenAndReconnect(newJwt)`.
- Socket.IO will try to reconnect automatically; reconnection uses the same options (including `auth.token`), so after you call `updateTokenAndReconnect(newJwt)` the next connection uses the new token.

---

## 9. CORS / Android cleartext (if needed)

- For **Android**, if you use `http://` (no SSL), allow cleartext in `android/app/src/main/androidmanifest.xml` (or network security config) as needed for your HTTP client; Socket.IO uses the same base URL.
- **CORS** is handled on the server; ensure your app uses the same base URL and path (`/socket.io/`) as in this doc.

---

## 10. Quick reference

| What | Value |
|------|--------|
| Socket URL | `http://103.208.183.248:4000` |
| Path | `/socket.io/` |
| Auth | `auth: { token: jwt }` |
| Jobs API | `GET $baseUrl/api/technician/jobs?status=incoming` (or `active`, `done`) |
| Jobs refetch trigger | Event `technician:jobs_updated` |
| Notifications trigger | Event `notification:new` |

With this, your Flutter app will have **realtime technician jobs** and **realtime notifications** using the same Socket.IO connection.
