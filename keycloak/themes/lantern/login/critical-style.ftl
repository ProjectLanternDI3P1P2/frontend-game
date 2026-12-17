<#--
  Applied while the external theme stylesheet is still downloading. Keep this
  intentionally small: it prevents an unstyled flash without duplicating the
  complete Lantern theme.
-->
<style>
  html, body { margin: 0; min-height: 100%; background: #18141d; color: #f6eede; font-family: "Atkinson Hyperlegible Next", system-ui, sans-serif; }
  .auth { position: relative; display: flex; align-items: center; justify-content: center; gap: 4rem; min-height: 100dvh; overflow: hidden; background: #18141d; }
  .auth::before { position: absolute; z-index: 1; inset: 0; background: linear-gradient(90deg, rgb(16 13 20 / 66%), rgb(16 13 20 / 44%)), linear-gradient(180deg, rgb(16 13 20 / 14%), rgb(16 13 20 / 52%)); content: ""; }
  .auth__dungeon-background { position: absolute; z-index: 0; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: .72; }
  .auth__side, .auth > .login-pf-page { position: relative; z-index: 2; }
  .login-pf-page .card-pf { width: min(33.333vw, 40rem); max-width: 40rem; padding: 2rem; border: 0; background: #18141d; box-shadow: 0 -3px #7a6a84, 0 3px #7a6a84, -3px 0 #7a6a84, 3px 0 #7a6a84; }
</style>
