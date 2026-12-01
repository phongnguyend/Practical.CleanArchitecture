using ClassifiedAds.Domain.Entities;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore;
using System.Threading.Tasks;
using System.Threading;

namespace ClassifiedAds.Infrastructure.Notification.WebPush;

public sealed class WebPushStore
{
    private readonly DbContext _context;

    public WebPushStore(DbContext context)
    {
        _context = context;
    }

    public DbSet<WebPushSubscription> Subscriptions => _context.Set<WebPushSubscription>();

    public DbSet<WebPushMessage> Messages => _context.Set<WebPushMessage>();

    public DbSet<WebPushDelivery> Deliveries => _context.Set<WebPushDelivery>();

    public DatabaseFacade Database => _context.Database;

    public Task<int> SaveChangesAsync(CancellationToken cancellationToken) => _context.SaveChangesAsync(cancellationToken);
}
