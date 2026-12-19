# Task Management API

A RESTful task and project management backend built with ASP.NET Core. It supports user authentication, role-based access, project and task assignments, and stored notifications when projects or tasks are updated.

## Features

- User registration, login, JWT access tokens, and refresh tokens.
- Role-based authorization for administrator and user operations. Public sign-up always creates a normal user; admins come from a seeded first admin or from promotion by another admin.
- Project management, project membership, and project status tracking.
- Task management, task assignments, task status tracking, and due-date queries.
- Search and retrieval of tasks and projects by user, status, date, and project.
- Persistent in-app notifications for assigned users when their task or project is updated.
- Notification retrieval, read status, and archive operations.
- Swagger/OpenAPI documentation for exploring and testing endpoints.

> Notifications are persisted in the database and also pushed to the recipient's open browser tabs in real time over SignalR (see [Real-time notifications](#real-time-notifications)). The REST endpoints remain the source of truth and are used to load the list and to catch up after a reconnect.

## Architecture

The solution separates responsibilities across four projects:

- **Domain** — entities, statuses, and role constants.
- **Application** — DTOs, service and repository contracts, authentication, and business workflows.
- **Infrastructure** — Entity Framework Core database context, SQL Server configuration, repositories, and migrations.
- **TaskManagement** — ASP.NET Core API controllers, authentication setup, dependency injection, and Swagger configuration.

## Technology

- .NET 8 / ASP.NET Core Web API
- C#
- Entity Framework Core and SQL Server
- ASP.NET Core Identity
- JWT bearer authentication
- Swagger / Swashbuckle

## Prerequisites

- .NET 8 SDK
- SQL Server (LocalDB or a reachable SQL Server instance)
- Entity Framework Core command-line tools if you need to apply migrations (`dotnet tool install --global dotnet-ef`)

## Getting started

1. Clone the repository and open a terminal in its root directory.
2. Configure a SQL Server connection string and JWT settings for the API. Do not commit credentials or production signing keys. For local development, use .NET user-secrets or environment variables. For example, from the API project directory:

   ```powershell
   dotnet user-secrets init
   dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=localhost;Database=TaskManage;Trusted_Connection=True;TrustServerCertificate=True;"
   dotnet user-secrets set "Jwt:SecretKey" "replace-with-a-long-random-secret-key"
   dotnet user-secrets set "Jwt:Issuer" "https://localhost:7000"
   dotnet user-secrets set "Jwt:Audience" "https://localhost:7000"
   ```

   Keep the issuer and audience consistent with the URL/configuration used by your API. Configure `Jwt:ExpirationMinutes` and `Jwt:RefreshTokenExpirationDays` as needed in local settings.

3. Apply the database migrations from the repository root:

   ```powershell
   dotnet ef database update --project Infrastructure --startup-project TaskManagement
   ```

4. Run the API:

   ```powershell
   dotnet run --project TaskManagement
   ```

5. Open the Swagger URL printed by the application (typically `/swagger` in Development). Register or log in to receive a JWT. In Swagger, click **Authorize**, enter the access token from the login response, and confirm to call protected endpoints.

### First admin

Anyone can register, but registration only ever creates a normal **User**, and only admins can create projects and tasks. So the API creates the first admin for you at startup, from configuration:

```powershell
dotnet user-secrets set "SeedAdmin:Email" "you@example.com"
dotnet user-secrets set "SeedAdmin:Password" "a-strong-password-1!"
```

(Environment variables work too: `SeedAdmin__Email`, `SeedAdmin__Password`.) The seeder runs once at startup, after the migrations have been applied. If no admin exists yet it creates that account, or promotes the existing account with that email. As soon as any admin exists it does nothing, so it never resets a password. `appsettings.Development.json` ships a development-only account (`admin@taskmanagement.local`); never use it outside development. From then on, admins promote other people from the **People** page (or `POST /api/User/{userId}/promote`). If the app starts with no admin and nothing configured, it logs a warning saying so.

## API overview

The API uses the `/api` route prefix. Exact enum values and request/response schemas are available in Swagger.

### Authentication — `/api/auth`

- `POST /register` — register a user. The account is always a normal `User`; there is no role in the request.
- `POST /login` — sign in and receive access and refresh tokens.
- `POST /refresh-token` — exchange a valid refresh token for new tokens.
- `POST /logout` — sign out.

### Users — `/api/User` (admin only)

- `GET /` — list every user with their role. Feeds the member and assignee pickers and the People page.
- `POST /{userId}/promote` — make a user an admin. The promoted user's current access token still says `User`; they get admin access when they next sign in or refresh their token (the access token lives 30 minutes).

### Projects — `/api/Project`

Project endpoints support creating, updating, deleting, listing, searching, viewing project tasks/users, and adding or removing project members. Project updates notify project members.

### Tasks — `/api/Task`

Task endpoints support creating, updating, deleting, listing, searching, querying by project/user/status/due date, and adding or removing assignees. Task detail or status updates notify task assignees.

Permissions, enforced on the API:

- `POST /` (create a task) and `PATCH /{taskId}/status/{status}` (change status) are **admin only**; a user gets `403`.
- `PUT /` (edit a task) is open to users for the task's details, but a request that **changes `status`** is rejected with `403` for a user. Sending the unchanged status is accepted.
- Assigning and unassigning people stays admin only. Deleting a task is unchanged (still open to both roles).

### Notifications — `/api/Notification`

These authenticated endpoints act on the caller's own notifications; the user ID is taken from the JWT:

- `GET /` — retrieve the current user's notifications, newest first.
- `PATCH /{notificationId}/read` — mark one of the caller's notifications as read.
- `PATCH /{notificationId}/archive` — archive one of the caller's notifications.

Notifications are created for users assigned to the task or project at the time of its update. Assign members first, then update the task or project to generate notifications.

### Real-time notifications

`/api/hubs/notifications` is a SignalR hub. A client connects with its JWT (browsers can't set headers on a WebSocket, so the SignalR client passes it as `?access_token=`, which is accepted on this path only). Whenever a notification is stored, the server calls the client method `notificationReceived` on every connection of the recipient with the same JSON as `GET /api/Notification` returns (enums as strings). Clients never send anything to the hub. A failed push is logged and ignored, because the notification is already saved; the client re-fetches the list each time it (re)connects.

If you put a reverse proxy in front of the API, it must forward WebSocket upgrades for `/api/hubs/notifications`.

## Database migrations

Create a migration after changing the EF Core model:

```powershell
dotnet ef migrations add <MigrationName> --project Infrastructure --startup-project TaskManagement
```

Apply migrations with `dotnet ef database update --project Infrastructure --startup-project TaskManagement`.

## Frontend (Angular)

The web client lives in `TaskManagement.Client` and is part of the same solution (a Visual Studio JavaScript project, `.esproj`). It is an Angular app (standalone components, signals, no UI library) that talks to this API.

**What it includes**

- Sign in, registration, and silent token refresh (an expired access token is refreshed once and the request replayed).
- Role-aware UI: admins manage projects, members, tasks and task status, and promote people from the **People** page; regular users work on the tasks they are given (they can edit details but not create tasks or change status, and the controls are hidden or read-only for them). Pages use the endpoints each role is allowed to call.
- Members and assignees are chosen from a list of people, not by typing a user ID.
- Dashboard with a day-by-day agenda, overdue tasks first, and a status breakdown.
- Projects list and detail (schedule progress, task completion, members tab for admins).
- Tasks as a filterable list or a drag-and-drop board; changing a task's status is optimistic and rolls back on failure.
- Notifications page and unread badge, updated live over SignalR (no polling); a toast appears when a new one arrives.

**Prerequisites:** Node.js 22.22.3 or newer (or 24.15+), plus the .NET 8 SDK for the API.

**Run it in development** (two processes):

```powershell
# 1. API: use the "https" launch profile (https://localhost:7291), or from a terminal:
dotnet run --project TaskManagement --launch-profile https

# 2. Angular dev server
cd TaskManagement.Client
npm install
npm start          # http://localhost:4200
```

The dev server proxies `/api` (including the SignalR WebSocket) to the API (`TaskManagement.Client/proxy.conf.js`), so the browser stays on one origin and the API needs no CORS configuration. To point at a different API address, set `API_URL` first, for example `$env:API_URL = "http://localhost:5020"; npm start`.

In Visual Studio you can instead right-click the solution, choose **Configure Startup Projects**, and start both `TaskManagement` and `TaskManagement.Client`.

**Publish as one app:** `dotnet publish TaskManagement -c Release` runs `npm ci` and `npm run build` in the client and copies the result into the published `wwwroot`. The API then serves the UI and falls back to `index.html` for client-side routes. Add `-p:SkipClientBuild=true` to publish the API alone.

**Other commands** (from `TaskManagement.Client`): `npm run build` (production build into `dist/`), `npm test` (unit tests).

