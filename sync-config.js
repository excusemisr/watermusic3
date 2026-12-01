/* ============================================================
   watermusic . account server
   Fill these two values in and accounts stop being device-only:
   every username then keeps its stars, settings and game saves
   on the server and loads them on any browser.
   Leave them empty and the site still works exactly as before,
   with accounts stored locally.
   ============================================================ */
window.WM_SYNC = {
    url: 'https://ahyhkalptsakczsjuntj.supabase.co',   // origin only, no /rest/v1
    key: 'sb_publishable_WRiWV8sS7ahx4epjgKydWA__l0m631G'    // paste the project's publishable (or legacy anon) key here
};
