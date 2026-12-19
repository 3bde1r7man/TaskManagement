# Task Management API

A RESTful task and project management backend built with ASP.NET Core. It supports user authentication, role-based access, project and task assignments, and stored notifications when projects or tasks are updated.

## Features

- User registration, login, JWT access tokens, and refresh tokens.
- Role-based authorization for administrator and user operations.
- Project management, project membership, and project status tracking.
- Task management, task assignments, task status tracking, and due-date queries.
- Search and retrieval of tasks and projects by user, status, date, and project.
- Persistent in-app notifications for assigned users when their task or project is updated.
- Notification retrieval, read status, and archive operations.
- Swagger/OpenAPI documentation for exploring and testing endpoints.

> Notifications are persisted in the database and retrieved through the API. Real-time push delivery is not currently implemented; clients should poll the notification endpoint.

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

## API overview

The API uses the `/api` route prefix. Exact enum values and request/response schemas are available in Swagger.

### Authentication — `/api/auth`

- `POST /register` — register a user.
- `POST /login` — sign in and receive access and refresh tokens.
- `POST /refresh-token` — exchange a valid refresh token for new tokens.
- `POST /logout` — sign out.

### Projects — `/api/Project`

Project endpoints support creating, updating, deleting, listing, searching, viewing project tasks/users, and adding or removing project members. Project updates notify project members.

### Tasks — `/api/Task`

Task endpoints support creating, updating, deleting, listing, searching, querying by project/user/status/due date, and adding or removing assignees. Task detail or status updates notify task assignees.

### Notifications — `/api/Notification`

These authenticated endpoints act on the caller's own notifications; the user ID is taken from the JWT:

- `GET /` — retrieve the current user's notifications, newest first.
- `PATCH /{notificationId}/read` — mark one of the caller's notifications as read.
- `PATCH /{notificationId}/archive` — archive one of the caller's notifications.

Notifications are created for users assigned to the task or project at the time of its update. Assign members first, then update the task or project to generate notifications.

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
- Role-aware UI: admins manage projects and members; everyone works with tasks. Pages use the endpoints each role is allowed to call.
- Dashboard with a day-by-day agenda, overdue tasks first, and a status breakdown.
- Projects list and detail (schedule progress, task completion, members tab for admins).
- Tasks as a filterable list or a drag-and-drop board; changing a task's status is optimistic and rolls back on failure.
- Notifications page and unread badge, polled every 30 seconds (the API has no push channel).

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

The dev server proxies `/api` to the API (`TaskManagement.Client/proxy.conf.js`), so the browser stays on one origin and the API needs no CORS configuration. To point at a different API address, set `API_URL` first, for example `$env:API_URL = "http://localhost:5020"; npm start`.

In Visual Studio you can instead right-click the solution, choose **Configure Startup Projects**, and start both `TaskManagement` and `TaskManagement.Client`.

**Publish as one app:** `dotnet publish TaskManagement -c Release` runs `npm ci` and `npm run build` in the client and copies the result into the published `wwwroot`. The API then serves the UI and falls back to `index.html` for client-side routes. Add `-p:SkipClientBuild=true` to publish the API alone.

**Other commands** (from `TaskManagement.Client`): `npm run build` (production build into `dist/`), `npm test` (unit tests).

**Things worth knowing**

- There is no endpoint to list users, so admins add project members and task assignees by typing a user ID.
- Registration lets anyone choose the Admin role, because the API accepts it. The form exposes that choice as-is.
