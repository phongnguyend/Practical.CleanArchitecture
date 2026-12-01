using ClassifiedAds.Infrastructure.Notification.Email;
using ClassifiedAds.Infrastructure.Notification.InApp;
using ClassifiedAds.Infrastructure.Notification.MobilePush;
using ClassifiedAds.Infrastructure.Notification.Sms;
using ClassifiedAds.Infrastructure.Notification.WebPush;

namespace ClassifiedAds.Infrastructure.Notification;

public class NotificationOptions
{
    public EmailOptions Email { get; set; }

    public SmsOptions Sms { get; set; }

    public InAppOptions InApp { get; set; }

    public WebPushOptions WebPush { get; set; } = new();

    public MobilePushOptions MobilePush { get; set; } = new();
}
