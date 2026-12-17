using System.Security.Claims;
using Application.Common.Authorization;
using Application.Common.Interfaces;
using Application.DTOs;
using Domain.Constants;
using Microsoft.AspNetCore.Mvc;

namespace TaskManagement.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [AuthorizeRoles(RoleConstants.Admin, RoleConstants.User)]
    public class NotificationController : ControllerBase
    {
        private readonly INotificationService _notificationService;

        public NotificationController(INotificationService notificationService)
        {
            _notificationService = notificationService;
        }

        [HttpGet]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        public async Task<IActionResult> GetMyNotifications()
        {
            if (!TryGetCurrentUserId(out var userId))
            {
                return Unauthorized();
            }

            var result = await _notificationService.GetNotificationsByUserIdAsync(userId);
            return Ok(result);
        }

        [HttpPatch("{notificationId:int}/read")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ErrorResponse), StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        public async Task<IActionResult> MarkAsRead(int notificationId)
        {
            if (!TryGetCurrentUserId(out var userId))
            {
                return Unauthorized();
            }

            var result = await _notificationService.MarkAsReadAsync(notificationId, userId);
            if (!result.IsSuccess)
            {
                return NotFound(new ErrorResponse { Message = result.Message, Errors = result.Errors });
            }

            return Ok(result);
        }

        [HttpPatch("{notificationId:int}/archive")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ErrorResponse), StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        public async Task<IActionResult> Archive(int notificationId)
        {
            if (!TryGetCurrentUserId(out var userId))
            {
                return Unauthorized();
            }

            var result = await _notificationService.ArchiveAsync(notificationId, userId);
            if (!result.IsSuccess)
            {
                return NotFound(new ErrorResponse { Message = result.Message, Errors = result.Errors });
            }

            return Ok(result);
        }

        private bool TryGetCurrentUserId(out int userId)
        {
            return int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out userId);
        }
    }
}
