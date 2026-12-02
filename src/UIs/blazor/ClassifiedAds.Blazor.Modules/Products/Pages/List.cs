using ClassifiedAds.Blazor.Modules.Core.Components;
using ClassifiedAds.Blazor.Modules.Products.Components;
using ClassifiedAds.Blazor.Modules.Products.Models;
using ClassifiedAds.Blazor.Modules.Products.Services;
using Microsoft.AspNetCore.Components;
using Microsoft.AspNetCore.Components.Authorization;
using Microsoft.Extensions.Logging;
using Microsoft.JSInterop;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ClassifiedAds.Blazor.Modules.Products.Pages;

public partial class List
{
    private FileImportDialog ImportDialog;
    private string ImportMessage;

    private void OpenImport()
    {
        ImportMessage = null;
        ImportDialog.Show();
    }

    private void Imported(int count)
    {
        ImportMessage = $"File processed: {count} records read.";
    }

    protected bool IsLoaded { get; set; }

    [CascadingParameter]
    Task<AuthenticationState> AuthenticationStateTask { get; set; }

    [Inject]
    public ProductService ProductService { get; set; }

    [Inject]
    public NavigationManager NavManager { get; set; }

    [Inject]
    public IJSRuntime JSRuntime { get; set; }

    [Inject]
    public ILogger<List> Logger { get; set; }

    protected AuditLogsDialog AuditLogsDialog { get; set; }

    protected ConfirmDialog DeleteDialog { get; set; }

    public List<ProductModel> Products { get; set; }

    public ProductModel DeletingProduct { get; private set; }

    protected string SearchText { get; set; }

    protected string FilterText { get; set; } = string.Empty;

    protected bool ShowImages { get; set; }

    protected IEnumerable<ProductModel> FilteredProducts => (Products ?? Enumerable.Empty<ProductModel>())
        .Where(product => string.IsNullOrWhiteSpace(FilterText)
            || (product.Name?.Contains(FilterText.Trim(), StringComparison.OrdinalIgnoreCase) ?? false)
            || (product.Code?.Contains(FilterText.Trim(), StringComparison.OrdinalIgnoreCase) ?? false)
            || (product.Description?.Contains(FilterText.Trim(), StringComparison.OrdinalIgnoreCase) ?? false));

    public bool ShowSimilarityScore { get; set; }

    protected override async Task OnInitializedAsync()
    {
        Products = await ProductService.GetProductsAsync();
        IsLoaded = true;
    }

    protected void QuickAddProduct()
    {
        NavManager.NavigateTo("/products/add");
    }

    protected async Task EditProduct(ProductModel product)
    {
        var authenticationState = await AuthenticationStateTask;
        NavManager.NavigateTo($"/products/edit/{product.Id}");
    }

    protected async Task ViewAuditLogs(ProductModel product)
    {
        var logs = await ProductService.GetAuditLogsAsync(product.Id);
        AuditLogsDialog.Show(logs);
    }

    protected void DeleteProduct(ProductModel product)
    {
        DeletingProduct = product;
        DeleteDialog.Show();
    }

    public async void ConfirmedDeleteProduct()
    {
        await ProductService.DeleteProductAsync(DeletingProduct.Id);
        DeleteDialog.Close();
        Products = await ProductService.GetProductsAsync();
        StateHasChanged();
    }

    protected async Task ExportAsPdf()
    {
        var token = await ProductService.GetAccessToken();
        await JSRuntime.Log(token);
        await JSRuntime.InvokeVoidAsync("interop.downloadFile", ProductService.GetExportPdfUrl(), token, "Products.pdf");
    }

    protected async Task ExportAsCsv()
    {
        var token = await ProductService.GetAccessToken();
        await JSRuntime.Log(token);
        await JSRuntime.InvokeVoidAsync("interop.downloadFile", ProductService.GetExportCsvUrl(), token, "Products.csv");
    }

    protected async Task VectorSearch()
    {
        if (string.IsNullOrWhiteSpace(SearchText))
        {
            return;
        }

        Products = await ProductService.VectorSearchProductsAsync(SearchText);
        ShowSimilarityScore = true;
    }

    protected async Task ClearSearch()
    {
        SearchText = string.Empty;
        Products = await ProductService.GetProductsAsync();
        ShowSimilarityScore = false;
    }
}
