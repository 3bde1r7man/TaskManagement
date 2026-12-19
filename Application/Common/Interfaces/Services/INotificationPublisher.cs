using Application.DTOs;

namespace Application.Common.Interfaces
{
    /// <summary>
    /// Pushes freshly stored notifications to connected clients in real time.
    /// Implemented by the API host (SignalR); the Application layer only knows this contract.
    /// </summary>
    public interface INotificationPublisher
    {
        Task PublishAsync(IEnumerable<NotificationResponse> notifications, CancellationToken cancellationToken = default);
    }
}
