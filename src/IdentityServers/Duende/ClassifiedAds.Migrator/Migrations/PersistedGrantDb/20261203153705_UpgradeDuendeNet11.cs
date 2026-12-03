using Microsoft.EntityFrameworkCore.Migrations;
using System;

#nullable disable

namespace ClassifiedAds.Migrator.Migrations.PersistedGrantDb;

/// <inheritdoc />
public partial class _20261203153705_UpgradeDuendeNet11 : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "SamlLogoutSessions",
            schema: "idsv",
            columns: table => new
            {
                Id = table.Column<long>(type: "bigint", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                LogoutId = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                SerializedSession = table.Column<string>(type: "nvarchar(max)", nullable: false),
                ExpiresAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                Version = table.Column<long>(type: "bigint", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_SamlLogoutSessions", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "SamlSigninStates",
            schema: "idsv",
            columns: table => new
            {
                Id = table.Column<long>(type: "bigint", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                StateId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                SerializedState = table.Column<string>(type: "nvarchar(max)", nullable: false),
                ExpiresAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                ServiceProviderEntityId = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_SamlSigninStates", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "SamlLogoutSessionRequestIndices",
            schema: "idsv",
            columns: table => new
            {
                Id = table.Column<long>(type: "bigint", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                RequestId = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                SamlLogoutSessionId = table.Column<long>(type: "bigint", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_SamlLogoutSessionRequestIndices", x => x.Id);
                table.ForeignKey(
                    name: "FK_SamlLogoutSessionRequestIndices_SamlLogoutSessions_SamlLogoutSessionId",
                    column: x => x.SamlLogoutSessionId,
                    principalSchema: "idsv",
                    principalTable: "SamlLogoutSessions",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "IX_SamlLogoutSessionRequestIndices_RequestId",
            schema: "idsv",
            table: "SamlLogoutSessionRequestIndices",
            column: "RequestId",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_SamlLogoutSessionRequestIndices_SamlLogoutSessionId",
            schema: "idsv",
            table: "SamlLogoutSessionRequestIndices",
            column: "SamlLogoutSessionId");

        migrationBuilder.CreateIndex(
            name: "IX_SamlLogoutSessions_ExpiresAtUtc",
            schema: "idsv",
            table: "SamlLogoutSessions",
            column: "ExpiresAtUtc");

        migrationBuilder.CreateIndex(
            name: "IX_SamlLogoutSessions_LogoutId",
            schema: "idsv",
            table: "SamlLogoutSessions",
            column: "LogoutId",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_SamlSigninStates_ExpiresAtUtc",
            schema: "idsv",
            table: "SamlSigninStates",
            column: "ExpiresAtUtc");

        migrationBuilder.CreateIndex(
            name: "IX_SamlSigninStates_StateId",
            schema: "idsv",
            table: "SamlSigninStates",
            column: "StateId",
            unique: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "SamlLogoutSessionRequestIndices",
            schema: "idsv");

        migrationBuilder.DropTable(
            name: "SamlSigninStates",
            schema: "idsv");

        migrationBuilder.DropTable(
            name: "SamlLogoutSessions",
            schema: "idsv");
    }
}
