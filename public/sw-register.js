(function registerPawStockServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  function register() {
    navigator.serviceWorker.register("/sw.js").catch(function reportRegistrationFailure(error) {
      console.warn("Paw Stock service worker registration failed", error);
    });
  }

  if (document.readyState === "complete") {
    register();
    return;
  }

  window.addEventListener("load", register, { once: true });
})();
