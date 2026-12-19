using Application.Common.Interfaces;
using Domain.Constants;
using Domain.Entities;

namespace TaskManagement.Seeding
{
    /// <summary>
    /// Public sign-up can only create normal users, so without this nobody could ever create a project.
    /// On startup: make sure both roles exist, and if no admin exists yet and SeedAdmin:Email and
    /// SeedAdmin:Password are configured, create that admin (or promote the user who already has that email).
    /// Once any admin exists this does nothing, so it never resets a password or resurrects a removed admin.
    /// </summary>
    public class AdminSeeder
    {
        public static async Task SeedAsync(IServiceProvider services)
        {
            using var scope = services.CreateScope();
            var logger = scope.ServiceProvider.GetRequiredService<ILogger<AdminSeeder>>();

            try
            {
                var config = scope.ServiceProvider.GetRequiredService<IConfiguration>();
                var users = scope.ServiceProvider.GetRequiredService<IUserRepository>();

                foreach (var role in RoleConstants.AllRoles)
                {
                    if (!await users.RoleExistsAsync(role))
                    {
                        await users.CreateRoleAsync(role);
                    }
                }

                if (await users.AnyAdminAsync())
                {
                    return;
                }

                var email = config["SeedAdmin:Email"]?.Trim();
                var password = config["SeedAdmin:Password"];
                if (string.IsNullOrEmpty(email) || string.IsNullOrEmpty(password))
                {
                    logger.LogWarning(
                        "There is no admin account and SeedAdmin:Email / SeedAdmin:Password are not set, so nobody can create projects. " +
                        "Set them (user-secrets or environment variables) and restart.");
                    return;
                }

                var existing = await users.FindByEmailAsync(email);
                if (existing != null)
                {
                    var userService = scope.ServiceProvider.GetRequiredService<IUserService>();
                    var promoted = await userService.PromoteToAdminAsync(existing.Id);
                    logger.LogInformation("Promoted {Email} to admin: {Message}", email, promoted.Message);
                    return;
                }

                var admin = new User
                {
                    FirstName = config["SeedAdmin:FirstName"] ?? "Admin",
                    LastName = config["SeedAdmin:LastName"] ?? "User",
                    Email = email,
                    UserName = email,
                    EmailConfirmed = true,
                    CreatedAt = DateTime.UtcNow,
                    Role = UserRole.Admin
                };

                var created = await users.CreateUserAsync(admin, password);
                if (!created.Succeeded)
                {
                    logger.LogError("Could not create the seeded admin: {Errors}",
                        string.Join("; ", created.Errors.Select(e => e.Description)));
                    return;
                }

                await users.AddToRoleAsync(admin, RoleConstants.Admin);
                logger.LogInformation("Created the first admin account {Email}.", email);
            }
            catch (Exception ex)
            {
                // Typically the database has not been migrated yet. Do not stop the API from starting.
                logger.LogWarning(ex, "Admin seeding was skipped. Apply the database migrations and restart.");
            }
        }
    }
}
