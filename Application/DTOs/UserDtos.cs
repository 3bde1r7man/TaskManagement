namespace Application.DTOs
{
    public class UserResponse
    {
        public int Id { get; set; }
        public required string Email { get; set; }
        public required string Name { get; set; }
        /// <summary>"Admin" or "User". Filled by the user list; omitted (null) where it is not needed.</summary>
        public string? Role { get; set; }
    }
}
