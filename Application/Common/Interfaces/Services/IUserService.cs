using Application.Common.Results;
using Application.DTOs;

namespace Application.Common.Interfaces
{
    public interface IUserService
    {
        Task<ServiceResult<IEnumerable<UserResponse>>> GetAllUsersAsync();

        /// <summary>
        /// Makes an existing user an admin. Fails with the error "not found" for an unknown user and
        /// "already admin" when there is nothing to do.
        /// </summary>
        Task<ServiceResult<UserResponse>> PromoteToAdminAsync(int userId);
    }
}
