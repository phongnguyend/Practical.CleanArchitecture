using System.Runtime.InteropServices;

namespace ClassifiedAds.Mobile.Features.Admin;

internal static class DeviceAccess
{
    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate void Callback(IntPtr context, IntPtr result);

    private static readonly Callback Completion = Complete;

    [DllImport("__Internal", EntryPoint = "ClassifiedAdsCalendar")]
    private static extern void Calendar(string request, IntPtr context, Callback callback);

    [DllImport("__Internal", EntryPoint = "ClassifiedAdsContacts")]
    private static extern void Contacts(string request, IntPtr context, Callback callback);

    [ObjCRuntime.MonoPInvokeCallback(typeof(Callback))]
    private static void Complete(IntPtr context, IntPtr result)
    {
        var handle = GCHandle.FromIntPtr(context);
        var pending = (TaskCompletionSource<string>)handle.Target!;
        handle.Free();
        if (Marshal.PtrToStringUTF8(result) is string json)
        {
            pending.SetResult(json);
        }
        else
        {
            pending.SetException(new InvalidOperationException("Could not complete the request."));
        }
    }

    public static Task<string> Execute(string name, string request)
    {
        var pending = new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
        var handle = GCHandle.Alloc(pending);
        try
        {
            if (name == "Calendar")
            {
                Calendar(request, GCHandle.ToIntPtr(handle), Completion);
            }
            else
            {
                Contacts(request, GCHandle.ToIntPtr(handle), Completion);
            }
        }
        catch
        {
            handle.Free();
            throw;
        }

        return pending.Task;
    }
}
