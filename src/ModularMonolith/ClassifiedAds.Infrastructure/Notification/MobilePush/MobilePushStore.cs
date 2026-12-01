using ClassifiedAds.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Infrastructure.Notification.MobilePush;

public sealed class MobilePushStore
{
    private readonly DbContext _context;

    public MobilePushStore(DbContext context)
    {
        _context = context;
    }

    public DbSet<MobilePushDevice> Devices => _context.Set<MobilePushDevice>();

    public DbSet<MobilePushMessage> Messages => _context.Set<MobilePushMessage>();

    public DbSet<MobilePushDelivery> Deliveries => _context.Set<MobilePushDelivery>();

    public DatabaseFacade Database => _context.Database;

    public Task<int> SaveChangesAsync(CancellationToken cancellationToken) => _context.SaveChangesAsync(cancellationToken);
}
