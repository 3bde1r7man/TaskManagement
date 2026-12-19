using Application.Common.Authorization;
using Application.Common.Interfaces;
using Application.DTOs;
using Microsoft.AspNetCore.Mvc;

namespace TaskManagement.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class UserController : ControllerBase
    {
        private readonly IUserService _userService;

        public UserController(IUserService userService)
        {
            _userService = userService;
        }

        /// <summary>Every user with their role. Admin only: feeds the member/assignee pickers and the People page.</summary>
        [HttpGet]
        [AuthorizeAdmin]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        public async Task<IActionResult> GetAllUsers()
        {
            var result = await _userService.GetAllUsersAsync();
            return Ok(result);
        }

        /// <summary>Promotes a user to admin. Admin only. The promoted user gets the role in their token the next time they sign in or refresh.</summary>
        [HttpPost("{userId:int}/promote")]
        [AuthorizeAdmin]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ErrorResponse), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ErrorResponse), StatusCodes.Status404NotFound)]
        public async Task<IActionResult> PromoteToAdmin(int userId)
        {
            var result = await _userService.PromoteToAdminAsync(userId);
            if (result.IsSuccess)
            {
                return Ok(result);
            }

            var error = new ErrorResponse { Message = result.Message, Errors = result.Errors };
            return result.Errors.Contains("not found") ? NotFound(error) : BadRequest(error);
        }
    }
}
