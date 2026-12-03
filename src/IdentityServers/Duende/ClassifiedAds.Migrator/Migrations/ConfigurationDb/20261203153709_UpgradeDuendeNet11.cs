using Microsoft.EntityFrameworkCore.Migrations;
using System;

#nullable disable

namespace ClassifiedAds.Migrator.Migrations.ConfigurationDb;

/// <inheritdoc />
public partial class _20261203153709_UpgradeDuendeNet11 : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "SamlServiceProviders",
            schema: "idsv",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                EntityId = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                DisplayName = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true),
                Description = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                Enabled = table.Column<bool>(type: "bit", nullable: false),
                ClockSkewSeconds = table.Column<double>(type: "float", nullable: true),
                RequestMaxAgeSeconds = table.Column<double>(type: "float", nullable: true),
                AssertionLifetimeSeconds = table.Column<double>(type: "float", nullable: true),
                RequireSignedAuthnRequests = table.Column<bool>(type: "bit", nullable: true),
                RequireSignedLogoutResponses = table.Column<bool>(type: "bit", nullable: true),
                AllowIdpInitiated = table.Column<bool>(type: "bit", nullable: false),
                DefaultNameIdFormat = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: true),
                EmailNameIdClaimType = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true),
                SigningBehavior = table.Column<int>(type: "int", nullable: true),
                AllowedSignatureAlgorithms = table.Column<string>(type: "nvarchar(max)", nullable: true),
                Created = table.Column<DateTime>(type: "datetime2", nullable: false),
                Updated = table.Column<DateTime>(type: "datetime2", nullable: true),
                LastAccessed = table.Column<DateTime>(type: "datetime2", nullable: true),
                NonEditable = table.Column<bool>(type: "bit", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_SamlServiceProviders", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "SamlAllowedScopes",
            schema: "idsv",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                Scope = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                SamlServiceProviderId = table.Column<int>(type: "int", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_SamlAllowedScopes", x => x.Id);
                table.ForeignKey(
                    name: "FK_SamlAllowedScopes_SamlServiceProviders_SamlServiceProviderId",
                    column: x => x.SamlServiceProviderId,
                    principalSchema: "idsv",
                    principalTable: "SamlServiceProviders",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "SamlAssertionConsumerServices",
            schema: "idsv",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                Location = table.Column<string>(type: "nvarchar(400)", maxLength: 400, nullable: false),
                Binding = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                Index = table.Column<int>(type: "int", nullable: false),
                IsDefault = table.Column<bool>(type: "bit", nullable: false),
                SamlServiceProviderId = table.Column<int>(type: "int", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_SamlAssertionConsumerServices", x => x.Id);
                table.ForeignKey(
                    name: "FK_SamlAssertionConsumerServices_SamlServiceProviders_SamlServiceProviderId",
                    column: x => x.SamlServiceProviderId,
                    principalSchema: "idsv",
                    principalTable: "SamlServiceProviders",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "SamlAuthnContextMappings",
            schema: "idsv",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                OidcValue = table.Column<string>(type: "nvarchar(250)", maxLength: 250, nullable: false),
                SamlAuthnContextClassRef = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                SamlServiceProviderId = table.Column<int>(type: "int", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_SamlAuthnContextMappings", x => x.Id);
                table.ForeignKey(
                    name: "FK_SamlAuthnContextMappings_SamlServiceProviders_SamlServiceProviderId",
                    column: x => x.SamlServiceProviderId,
                    principalSchema: "idsv",
                    principalTable: "SamlServiceProviders",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "SamlCertificates",
            schema: "idsv",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                Data = table.Column<string>(type: "nvarchar(4000)", maxLength: 4000, nullable: false),
                Use = table.Column<int>(type: "int", nullable: false),
                SamlServiceProviderId = table.Column<int>(type: "int", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_SamlCertificates", x => x.Id);
                table.ForeignKey(
                    name: "FK_SamlCertificates_SamlServiceProviders_SamlServiceProviderId",
                    column: x => x.SamlServiceProviderId,
                    principalSchema: "idsv",
                    principalTable: "SamlServiceProviders",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "SamlClaimMappings",
            schema: "idsv",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                ClaimType = table.Column<string>(type: "nvarchar(250)", maxLength: 250, nullable: false),
                SamlAttributeName = table.Column<string>(type: "nvarchar(250)", maxLength: 250, nullable: false),
                SamlServiceProviderId = table.Column<int>(type: "int", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_SamlClaimMappings", x => x.Id);
                table.ForeignKey(
                    name: "FK_SamlClaimMappings_SamlServiceProviders_SamlServiceProviderId",
                    column: x => x.SamlServiceProviderId,
                    principalSchema: "idsv",
                    principalTable: "SamlServiceProviders",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "SamlRequestedClaimTypes",
            schema: "idsv",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                ClaimType = table.Column<string>(type: "nvarchar(250)", maxLength: 250, nullable: false),
                SamlServiceProviderId = table.Column<int>(type: "int", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_SamlRequestedClaimTypes", x => x.Id);
                table.ForeignKey(
                    name: "FK_SamlRequestedClaimTypes_SamlServiceProviders_SamlServiceProviderId",
                    column: x => x.SamlServiceProviderId,
                    principalSchema: "idsv",
                    principalTable: "SamlServiceProviders",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "SamlSingleLogoutServices",
            schema: "idsv",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                Location = table.Column<string>(type: "nvarchar(400)", maxLength: 400, nullable: false),
                Binding = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                SamlServiceProviderId = table.Column<int>(type: "int", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_SamlSingleLogoutServices", x => x.Id);
                table.ForeignKey(
                    name: "FK_SamlSingleLogoutServices_SamlServiceProviders_SamlServiceProviderId",
                    column: x => x.SamlServiceProviderId,
                    principalSchema: "idsv",
                    principalTable: "SamlServiceProviders",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "IX_SamlAllowedScopes_SamlServiceProviderId_Scope",
            schema: "idsv",
            table: "SamlAllowedScopes",
            columns: new[] { "SamlServiceProviderId", "Scope" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_SamlAssertionConsumerServices_SamlServiceProviderId_Location",
            schema: "idsv",
            table: "SamlAssertionConsumerServices",
            columns: new[] { "SamlServiceProviderId", "Location" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_SamlAuthnContextMappings_SamlServiceProviderId_OidcValue",
            schema: "idsv",
            table: "SamlAuthnContextMappings",
            columns: new[] { "SamlServiceProviderId", "OidcValue" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_SamlCertificates_SamlServiceProviderId",
            schema: "idsv",
            table: "SamlCertificates",
            column: "SamlServiceProviderId");

        migrationBuilder.CreateIndex(
            name: "IX_SamlClaimMappings_SamlServiceProviderId_ClaimType",
            schema: "idsv",
            table: "SamlClaimMappings",
            columns: new[] { "SamlServiceProviderId", "ClaimType" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_SamlRequestedClaimTypes_SamlServiceProviderId_ClaimType",
            schema: "idsv",
            table: "SamlRequestedClaimTypes",
            columns: new[] { "SamlServiceProviderId", "ClaimType" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_SamlServiceProviders_EntityId",
            schema: "idsv",
            table: "SamlServiceProviders",
            column: "EntityId",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_SamlSingleLogoutServices_SamlServiceProviderId_Binding",
            schema: "idsv",
            table: "SamlSingleLogoutServices",
            columns: new[] { "SamlServiceProviderId", "Binding" },
            unique: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "SamlAllowedScopes",
            schema: "idsv");

        migrationBuilder.DropTable(
            name: "SamlAssertionConsumerServices",
            schema: "idsv");

        migrationBuilder.DropTable(
            name: "SamlAuthnContextMappings",
            schema: "idsv");

        migrationBuilder.DropTable(
            name: "SamlCertificates",
            schema: "idsv");

        migrationBuilder.DropTable(
            name: "SamlClaimMappings",
            schema: "idsv");

        migrationBuilder.DropTable(
            name: "SamlRequestedClaimTypes",
            schema: "idsv");

        migrationBuilder.DropTable(
            name: "SamlSingleLogoutServices",
            schema: "idsv");

        migrationBuilder.DropTable(
            name: "SamlServiceProviders",
            schema: "idsv");
    }
}
