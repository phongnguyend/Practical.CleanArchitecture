using ClassifiedAds.IdentityServer.Models.ApiScopeModels;
using Duende.IdentityServer.EntityFramework.DbContexts;
using Duende.IdentityServer.EntityFramework.Entities;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ClassifiedAds.IdentityServer.Controllers;

public class ApiScopeController : AdministrationController
{
    private readonly ConfigurationDbContext _configurationDbContext;

    public ApiScopeController(ConfigurationDbContext configurationDbContext)
    {
        _configurationDbContext = configurationDbContext;
    }

    public IActionResult Index()
    {
        return View(_configurationDbContext.ApiScopes.AsNoTracking().OrderBy(scope => scope.Name).ToList());
    }

    [HttpGet]
    public IActionResult Edit(int id)
    {
        if (id == 0)
        {
            return View(new ApiScopeModel { Enabled = true, ShowInDiscoveryDocument = true });
        }

        var scope = _configurationDbContext.ApiScopes.Include(x => x.UserClaims).FirstOrDefault(x => x.Id == id);
        return scope == null ? NotFound() : View(ApiScopeModel.FromEntity(scope));
    }

    [HttpPost]
    public IActionResult Edit(ApiScopeModel model)
    {
        model.Name = model.Name?.Trim();
        if (_configurationDbContext.ApiScopes.Any(scope => scope.Id != model.Id && scope.Name == model.Name))
        {
            ModelState.AddModelError(nameof(model.Name), "This scope name is already in use.");
        }

        if (!ModelState.IsValid)
        {
            return View(model);
        }

        var scope = model.Id == 0
            ? new ApiScope { UserClaims = new List<ApiScopeClaim>() }
            : _configurationDbContext.ApiScopes.Include(x => x.UserClaims).FirstOrDefault(x => x.Id == model.Id);

        if (scope == null)
        {
            return NotFound();
        }

        model.UpdateEntity(scope);
        var claims = (model.UserClaimsItems ?? string.Empty)
            .Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries).ToHashSet();
        scope.UserClaims.RemoveAll(claim => !claims.Contains(claim.Type));
        foreach (var type in claims.Except(scope.UserClaims.Select(claim => claim.Type)).ToList())
        {
            scope.UserClaims.Add(new ApiScopeClaim { Type = type });
        }

        if (model.Id == 0)
        {
            _configurationDbContext.ApiScopes.Add(scope);
        }

        _configurationDbContext.SaveChanges();
        return RedirectToAction(nameof(Index));
    }

    [HttpGet]
    public IActionResult Delete(int id)
    {
        var scope = _configurationDbContext.ApiScopes.Find(id);
        return scope == null ? NotFound() : View(scope);
    }

    [HttpPost]
    [ActionName(nameof(Delete))]
    public IActionResult ConfirmDelete(int id)
    {
        var scope = _configurationDbContext.ApiScopes.Find(id);
        if (scope == null)
        {
            return NotFound();
        }

        _configurationDbContext.ApiScopes.Remove(scope);
        _configurationDbContext.SaveChanges();
        return RedirectToAction(nameof(Index));
    }
}
