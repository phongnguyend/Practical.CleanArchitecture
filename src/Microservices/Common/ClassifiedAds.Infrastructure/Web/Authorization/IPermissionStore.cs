using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Infrastructure.Web.Authorization;

public interface IPermissionStore
{
    Task<List<string>> GetPermissionsAsync(Guid userId, CancellationToken cancellationToken);
}
