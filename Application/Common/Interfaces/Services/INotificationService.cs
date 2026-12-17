using Application.Common.Results;
using Application.DTOs;

namespace Application.Common.Interfaces
{
    public interface INotificationService
    {
        Task<ServiceResult<bool>> CreateNotificationAsync(CreateNotificationRequest request);
        Task<ServiceResult<IEnumerable<NotificationResponse>>> GetNotificationsByUserIdAsync(int userId);
        Task<ServiceResult<bool>> MarkAsReadAsync(int notificationId, int userId);
        Task<ServiceResult<bool>> ArchiveAsync(int notificationId, int userId);
        Task<ServiceResult<bool>> NotifyTaskUpdatedAsync(int taskId, string taskTitle, IEnumerable<int> userIds);
        Task<ServiceResult<bool>> NotifyProjectUpdatedAsync(int projectId, string projectTitle, IEnumerable<int> userIds);
    }
}
