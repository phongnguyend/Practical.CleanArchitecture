using ClassifiedAds.IdentityServer.Filters;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ClassifiedAds.IdentityServer.Controllers;

[Authorize]
[ServiceFilter(typeof(AdministrationFilter))]
[AutoValidateAntiforgeryToken]
public abstract class AdministrationController : Controller
{
}
