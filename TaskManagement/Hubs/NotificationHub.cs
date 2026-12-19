using Application.Common.Authorization;
using Domain.Constants;
using Microsoft.AspNetCore.SignalR;

namespace TaskManagement.Hubs
{
    /// <summary>
    /// One connection per signed-in browser tab. The server pushes to a user with
    /// <c>Clients.User(userId)</c>; SignalR maps that to the JWT's NameIdentifier claim, so every
    /// tab and device of the same user receives the notification. Clients never send to the hub.
    /// </summary>
    [AuthorizeRoles(RoleConstants.Admin, RoleConstants.User)]
    public class NotificationHub : Hub
    {
        /// <summary>Under /api so the dev proxy and any reverse proxy that already forwards /api cover it.</summary>
        public const string Route = "/api/hubs/notifications";

        /// <summary>Client-side handler name; the payload is a NotificationResponse.</summary>
        public const string NotificationReceived = "notificationReceived";
    }
}
