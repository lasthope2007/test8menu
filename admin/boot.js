async function startCMS() {
  const message = document.getElementById("admin-message");
  try {
    const configLink = document.querySelector('link[rel="cms-config-url"]');
    const response = await fetch(configLink.href, { cache: "no-cache" });
    if (!response.ok) throw new Error(`Config HTTP ${response.status}`);
    const config = await response.text();
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
    // The setup guide places the HTTPS origin on this line of the backend block.
    const hasProxy = /^  base_url:\s*["']?https:\/\/[^\s"']+/m.test(config);
    if (!local && !hasProxy) {
      message.textContent = "برای فعال شدن ورود با گیت‌هاب، مدیر مخزن باید سرویس واسط OAuth را راه‌اندازی کند.";
      return;
    }

    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/decap-cms@3.9.0/dist/decap-cms.js";
    script.integrity = "sha384-iKWz3FTq6ztLAJCOsUcN+HMprsHWCEIc8XA7UsW2taWGadrOEwj2LjmXthxQIDTy";
    script.crossOrigin = "anonymous";
    script.onload = () => {
      document.getElementById("admin-status").hidden = true;
      document.documentElement.dir = "ltr";
    };
    script.onerror = () => { message.textContent = "بارگیری Decap CMS انجام نشد. صفحه را دوباره بارگیری کنید."; };
    document.head.append(script);
  } catch (error) {
    console.error("Decap CMS startup failed", error);
    message.textContent = "تنظیمات پنل مدیریت بارگیری نشد.";
  }
}

startCMS();
