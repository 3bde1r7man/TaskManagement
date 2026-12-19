using Application.Common.Interfaces;
using Application.DTOs;
using Microsoft.AspNetCore.SignalR;

namespace TaskManagement.Hubs
{
    public class SignalRNotificationPublisher : INotificationPublisher
    {
        private readonly IHubContext<NotificationHub> _hub;

        public SignalRNotificationPublisher(IHubContext<NotificationHub> hub)
        {
            _hub = hub;
        }

        public async Task PublishAsync(IEnumerable<NotificationResponse> notifications, CancellationToken cancellationToken = default)
        {
            foreach (var notification in notifications)
            {
                await _hub.Clients
                    .User(notification.UserId.ToString())
                    .SendAsync(NotificationHub.NotificationReceived, notification, cancellationToken);
            }
        }
    }
}
