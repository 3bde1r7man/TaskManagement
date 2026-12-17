using Domain.Entities.NotificationModels;

namespace Application.DTOs
{
    public class CreateNotificationRequest
    {
        public required int UserId { get; set; }
        public required string Title { get; set; }
        public string? Message { get; set; }
        public string? EntityType { get; set; }
        public int? EntityId { get; set; }
    }

    public class NotificationResponse
    {
        public int Id { get; set; }
        public required string Title { get; set; }
        public string? Message { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
        public NotificationStatus Status { get; set; }
        public int UserId { get; set; }
        public string? EntityType { get; set; }
        public int? EntityId { get; set; }
    }
}
