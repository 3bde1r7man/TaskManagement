using Application.Common.Interfaces;
using Application.Common.Results;
using Application.DTOs;
using Domain.Entities.NotificationModels;
using Microsoft.Extensions.Logging;

namespace Application.Service
{
    public class NotificationService : INotificationService
    {
        private readonly IGenericRepository<Notification> _notificationRepository;
        private readonly INotificationPublisher _publisher;
        private readonly ILogger<NotificationService> _logger;

        public NotificationService(
            IGenericRepository<Notification> notificationRepository,
            INotificationPublisher publisher,
            ILogger<NotificationService> logger)
        {
            _notificationRepository = notificationRepository;
            _publisher = publisher;
            _logger = logger;
        }

        private static NotificationResponse ToResponse(Notification n) => new()
        {
            Id = n.Id,
            Title = n.Title,
            Message = n.Message,
            CreatedAt = n.CreatedAt,
            UpdatedAt = n.UpdatedAt,
            Status = n.Status,
            UserId = n.UserId,
            EntityType = n.EntityType,
            EntityId = n.EntityId
        };

        /// <summary>
        /// Pushes already-saved notifications to their recipients. The rows are the source of truth,
        /// so a failed push is logged and swallowed: clients catch up the next time they connect.
        /// </summary>
        private async System.Threading.Tasks.Task PushAsync(IReadOnlyCollection<Notification> saved)
        {
            if (saved.Count == 0) return;
            try
            {
                await _publisher.PublishAsync(saved.Select(ToResponse).ToList());
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Could not push {Count} notification(s) in real time.", saved.Count);
            }
        }

        public async Task<ServiceResult<bool>> CreateNotificationAsync(CreateNotificationRequest request)
        {
            var notification = new Notification
            {
                UserId = request.UserId,
                Title = request.Title,
                Message = request.Message,
                EntityType = request.EntityType,
                EntityId = request.EntityId
            };

            await _notificationRepository.AddAsync(notification);
            await _notificationRepository.SaveChangesAsync();
            await PushAsync(new[] { notification });
            return ServiceResult<bool>.Success(true, "Notification created successfully.");
        }

        public async Task<ServiceResult<IEnumerable<NotificationResponse>>> GetNotificationsByUserIdAsync(int userId)
        {
            var notifications = await _notificationRepository.FindAsync(n => n.UserId == userId);
            var responses = notifications
                .OrderByDescending(n => n.CreatedAt)
                .Select(ToResponse);

            return ServiceResult<IEnumerable<NotificationResponse>>.Success(responses);
        }

        public async Task<ServiceResult<bool>> MarkAsReadAsync(int notificationId, int userId)
        {
            var notification = await _notificationRepository.GetByIdAsync(notificationId);
            if (notification == null || notification.UserId != userId)
            {
                return ServiceResult<bool>.Failure("Notification not found.");
            }

            notification.Status = NotificationStatus.Read;
            notification.UpdatedAt = DateTime.UtcNow;
            _notificationRepository.Update(notification);
            await _notificationRepository.SaveChangesAsync();
            return ServiceResult<bool>.Success(true, "Notification marked as read.");
        }

        public async Task<ServiceResult<bool>> ArchiveAsync(int notificationId, int userId)
        {
            var notification = await _notificationRepository.GetByIdAsync(notificationId);
            if (notification == null || notification.UserId != userId)
            {
                return ServiceResult<bool>.Failure("Notification not found.");
            }

            notification.Status = NotificationStatus.Archived;
            notification.UpdatedAt = DateTime.UtcNow;
            _notificationRepository.Update(notification);
            await _notificationRepository.SaveChangesAsync();
            return ServiceResult<bool>.Success(true, "Notification archived.");
        }

        public async Task<ServiceResult<bool>> NotifyTaskUpdatedAsync(int taskId, string taskTitle, IEnumerable<int> userIds)
        {
            var notifications = userIds.Distinct().Select(userId => new Notification
            {
                UserId = userId,
                Title = "Task updated",
                Message = $"Task '{taskTitle}' was updated.",
                EntityType = "Task",
                EntityId = taskId
            }).ToList();

            await _notificationRepository.AddRangeAsync(notifications);
            await _notificationRepository.SaveChangesAsync();
            await PushAsync(notifications);
            return ServiceResult<bool>.Success(true);
        }

        public async Task<ServiceResult<bool>> NotifyProjectUpdatedAsync(int projectId, string projectTitle, IEnumerable<int> userIds)
        {
            var notifications = userIds.Distinct().Select(userId => new Notification
            {
                UserId = userId,
                Title = "Project updated",
                Message = $"Project '{projectTitle}' was updated.",
                EntityType = "Project",
                EntityId = projectId
            }).ToList();

            await _notificationRepository.AddRangeAsync(notifications);
            await _notificationRepository.SaveChangesAsync();
            await PushAsync(notifications);
            return ServiceResult<bool>.Success(true);
        }
    }
}
