(async () => {
  const origin = "https://www.takealantern.com";
  const pages = new Map([
    ["/", "Take a Lantern"],
    ["/classic.html", "Classic adventures"],
    ["/about.html", "About Take a Lantern"],
    ["/history.html", "History of Adventure"],
  ]);
  const path = location.pathname === "/index.html" ? "/" : location.pathname;
  if (location.origin !== origin || !pages.has(path) ||
      navigator.globalPrivacyControl || navigator.doNotTrack === "1") return;

  try {
    const response = await fetch("/api/analytics", {
      cache: "no-store", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok || await response.json() !== true) return;
  } catch { return; }

  const id = "G-3YP3Q9Y44S";
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag("consent", "default", {
    ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
  });
  window.gtag("set", "ads_data_redaction", true);
  window.gtag("js", new Date());
  // Fixed page metadata only. The stream has enhanced measurement disabled.
  window.gtag("config", id, {
    page_location: origin + path, page_title: pages.get(path), page_referrer: "",
    allow_google_signals: false, allow_ad_personalization_signals: false,
    cookie_domain: "none", cookie_flags: "SameSite=Lax;Secure",
    cookie_expires: 90 * 86400, cookie_update: false,
  });
  const tag = document.createElement("script");
  tag.async = true;
  tag.referrerPolicy = "no-referrer";
  tag.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
  document.head.append(tag);
})();
