using Application.Common.Interfaces;
using Application.Common.Results;
using Application.DTOs;
using Domain.Constants;
using Domain.Entities;

namespace Application.Service
{
    public class UserService : IUserService
    {
        private readonly IUserRepository _userRepository;

        public UserService(IUserRepository userRepository)
        {
            _userRepository = userRepository;
        }

        public async Task<ServiceResult<IEnumerable<UserResponse>>> GetAllUsersAsync()
        {
            var users = await _userRepository.GetAllUsersAsync();
            var responses = users.Select(ToResponse).ToList();
            return ServiceResult<IEnumerable<UserResponse>>.Success(responses, "Users retrieved successfully.");
        }

        public async Task<ServiceResult<UserResponse>> PromoteToAdminAsync(int userId)
        {
            var user = await _userRepository.FindByIdAsync(userId);
            if (user == null)
            {
                return ServiceResult<UserResponse>.Failure("User not found.", "not found");
            }

            if (user.Role == UserRole.Admin)
            {
                return ServiceResult<UserResponse>.Failure("User is already an admin.", "already admin");
            }

            // user.Role is what the JWT is built from; the Identity role membership is kept in step with it.
            user.Role = UserRole.Admin;
            user.UpdatedAt = DateTime.UtcNow;
            var updated = await _userRepository.UpdateUserAsync(user);
            if (!updated.Succeeded)
            {
                return ServiceResult<UserResponse>.Failure("Could not promote the user.", updated.Errors.Select(e => e.Description));
            }

            if (await _userRepository.IsInRoleAsync(user, RoleConstants.User))
            {
                await _userRepository.RemoveFromRoleAsync(user, RoleConstants.User);
            }
            if (!await _userRepository.IsInRoleAsync(user, RoleConstants.Admin))
            {
                var added = await _userRepository.AddToRoleAsync(user, RoleConstants.Admin);
                if (!added.Succeeded)
                {
                    return ServiceResult<UserResponse>.Failure("Could not promote the user.", added.Errors.Select(e => e.Description));
                }
            }

            return ServiceResult<UserResponse>.Success(ToResponse(user), $"{user.Name} is now an admin.");
        }

        private static UserResponse ToResponse(User u) => new()
        {
            Id = u.Id,
            Name = string.IsNullOrWhiteSpace(u.Name) ? (u.Email ?? string.Empty) : u.Name,
            Email = u.Email ?? string.Empty,
            Role = u.Role.ToString()
        };
    }
}
