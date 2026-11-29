using ClassifiedAds.Domain.Entities;
using System;

namespace ClassifiedAds.Services.Configuration.Entities;

public class ConfigurationGroup : Entity<Guid>, IAggregateRoot
{
    public static readonly Guid DefaultId = new("62d7e06b-745b-4c13-8687-df0f22d18ad9");

    public string Name { get; set; }
}
