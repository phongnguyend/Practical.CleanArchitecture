export function start(element) {
    const update = () => {
        const now = new Date();
        const pad = value => String(value).padStart(2, "0");
        element.dateTime = now.toISOString();
        element.textContent = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    };
    update();
    const timer = setInterval(update, 1000);
    const dispose = () => {
        clearInterval(timer);
        observer.disconnect();
    };
    const observer = new MutationObserver(() => {
        if (!element.isConnected) {
            dispose();
        }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return { dispose };
}
