using ClassifiedAds.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using System;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Infrastructure.Notification;

public sealed class NotificationStore
{
    private readonly DbContext _context;

    public NotificationStore(DbContext context)
    {
        _context = context;
    }

    public DbSet<NotificationMessage> Messages => _context.Set<NotificationMessage>();

    public DatabaseFacade Database => _context.Database;

    public async Task<Guid> CreateAsync(string userId, string title, string body, string messageType = "General", string jsonPayload = null, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(userId) || userId.Length > 200 || string.IsNullOrWhiteSpace(title) || title.Length > 200 || string.IsNullOrWhiteSpace(body) || body.Length > 10000 || string.IsNullOrWhiteSpace(messageType) || messageType.Length > 100)
        {
            throw new ArgumentException("Invalid notification message.");
        }

        if (jsonPayload != null)
        {
            using var payload = JsonDocument.Parse(jsonPayload);
        }

        var message = new NotificationMessage { UserId = userId, Title = title, Body = body, MessageType = messageType, JsonPayload = jsonPayload, CreatedAt = DateTime.UtcNow };
        Messages.Add(message);
        await _context.SaveChangesAsync(ct);
        return message.Id;
    }
}
