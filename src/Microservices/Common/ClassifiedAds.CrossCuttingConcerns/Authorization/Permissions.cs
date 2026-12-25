using System.Collections.Generic;
using System.Linq;

namespace ClassifiedAds.CrossCuttingConcerns.Authorization;

public static class Permissions
{
    public sealed record Item(string Key, string Label);

    public sealed record Group(string Name, Item[] Permissions);

    public const string GetAuditLogs = "GetAuditLogs";
    public const string GetConfigurationEntries = "GetConfigurationEntries";
    public const string GetConfigurationEntry = "GetConfigurationEntry";
    public const string AddConfigurationEntry = "AddConfigurationEntry";
    public const string UpdateConfigurationEntry = "UpdateConfigurationEntry";
    public const string DeleteConfigurationEntry = "DeleteConfigurationEntry";
    public const string GetFiles = "GetFiles";
    public const string UploadFile = "UploadFile";
    public const string GetFile = "GetFile";
    public const string DownloadFile = "DownloadFile";
    public const string UpdateFile = "UpdateFile";
    public const string DeleteFile = "DeleteFile";
    public const string GetFileAuditLogs = "GetFileAuditLogs";
    public const string GetProducts = "GetProducts";
    public const string GetProduct = "GetProduct";
    public const string AddProduct = "AddProduct";
    public const string UpdateProduct = "UpdateProduct";
    public const string DeleteProduct = "DeleteProduct";
    public const string GetProductAuditLogs = "GetProductAuditLogs";
    public const string GetRoles = "GetRoles";
    public const string GetRole = "GetRole";
    public const string GetRolePermissions = "GetRolePermissions";
    public const string AddRole = "AddRole";
    public const string UpdateRole = "UpdateRole";
    public const string UpdateRolePermissions = "UpdateRolePermissions";
    public const string DeleteRole = "DeleteRole";
    public const string GetUsers = "GetUsers";
    public const string GetUser = "GetUser";
    public const string GetUserPermissions = "GetUserPermissions";
    public const string AddUser = "AddUser";
    public const string UpdateUser = "UpdateUser";
    public const string SetPassword = "SetPassword";
    public const string DeleteUser = "DeleteUser";
    public const string SendResetPasswordEmail = "SendResetPasswordEmail";
    public const string SendConfirmationEmailAddressEmail = "SendConfirmationEmailAddressEmail";

    public static IReadOnlyList<Group> Groups { get; } =
    [
        new("Audit logs",
        [
            new(GetAuditLogs, "View audit logs"),
        ]),
        new("Configuration entries",
        [
            new(GetConfigurationEntries, "View configuration entries"),
            new(GetConfigurationEntry, "View configuration entry"),
            new(AddConfigurationEntry, "Add configuration entry"),
            new(UpdateConfigurationEntry, "Update configuration entry"),
            new(DeleteConfigurationEntry, "Delete configuration entry"),
        ]),
        new("Files",
        [
            new(GetFiles, "View files"),
            new(UploadFile, "Upload file"),
            new(GetFile, "View file"),
            new(DownloadFile, "Download file"),
            new(UpdateFile, "Update file"),
            new(DeleteFile, "Delete file"),
            new(GetFileAuditLogs, "View file audit logs"),
        ]),
        new("Products",
        [
            new(GetProducts, "View products"),
            new(GetProduct, "View product"),
            new(AddProduct, "Add product"),
            new(UpdateProduct, "Update product"),
            new(DeleteProduct, "Delete product"),
            new(GetProductAuditLogs, "View product audit logs"),
        ]),
        new("Roles",
        [
            new(GetRoles, "View roles"),
            new(GetRole, "View role"),
            new(GetRolePermissions, "View role permissions"),
            new(AddRole, "Add role"),
            new(UpdateRole, "Update role"),
            new(UpdateRolePermissions, "Update role permissions"),
            new(DeleteRole, "Delete role"),
        ]),
        new("Users",
        [
            new(GetUsers, "View users"),
            new(GetUser, "View user"),
            new(GetUserPermissions, "View user permissions"),
            new(AddUser, "Add user"),
            new(UpdateUser, "Update user"),
            new(SetPassword, "Set password"),
            new(DeleteUser, "Delete user"),
            new(SendResetPasswordEmail, "Send reset password email"),
            new(SendConfirmationEmailAddressEmail, "Send email confirmation"),
        ]),
    ];

    public static string ClaimType => "permission";

    public static IReadOnlySet<string> Keys { get; } = Groups
        .SelectMany(group => group.Permissions).Select(item => item.Key).ToHashSet();
}
