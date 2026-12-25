using ClassifiedAds.CrossCuttingConcerns.Authorization;
using ClassifiedAds.CrossCuttingConcerns.Csv;
using ClassifiedAds.Infrastructure.Web.Authorization;
using ClassifiedAds.Services.Product.Csv;
using ClassifiedAds.Services.Product.RateLimiterPolicies;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using System.Threading.Tasks;

namespace ClassifiedAds.Services.Product.Api.Endpoints;

public class ImportCsvRequest
{
    public IFormFile FormFile { get; set; }
}

public class ImportCsvRequestHandler
{
    public static void Map(IEndpointRouteBuilder builder)
    {
        builder.MapPost("api/products/importcsv", HandleAsync)
        .RequirePermission(Permissions.AddProduct)
        .RequireRateLimiting(RateLimiterPolicyNames.DefaultPolicy)
        .WithName("ImportCsv")
        .Produces<CreateProductResponse>(StatusCodes.Status200OK, contentType: "application/json")
        .ProducesProblem(StatusCodes.Status400BadRequest)
        .WithTags("Products")
        .DisableAntiforgery();
    }

    private static async Task<IResult> HandleAsync(ICsvReader<ImportProductsFromCsv> productCsvReader, [FromForm] ImportCsvRequest request)
    {
        using var stream = request.FormFile.OpenReadStream();
        var result = await productCsvReader.ReadAsync(stream);

        // TODO: import to database
        return Results.Ok(result.Products);
    }
}