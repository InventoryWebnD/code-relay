/** Runs before the page: browsers offer installing once, often before React is ready. */
export const CATCH_INSTALL = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__install=e;dispatchEvent(new Event("cr5-install"))});addEventListener("appinstalled",function(){window.__install=null;window.__installed=true;dispatchEvent(new Event("cr5-install"))})`;
