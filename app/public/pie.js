// Footer común de las páginas de Dropper: <footer id="pie"></footer><script src="/pie.js"></script>
// Para cambiar un link o el contacto, se cambia aquí y queda en todas las páginas.
(function () {
  var CORREO = 'hola@dropper.site';
  var WHATSAPP = ''; // solo dígitos con 56 (ej. 56912345678). Vacío = no se muestra
  var anio = new Date().getFullYear();
  var css = document.createElement('style');
  css.textContent = [
    '#pie{background:#FFD100;color:#111;border-top:3px solid #111;font-family:Archivo,system-ui,sans-serif;margin-top:60px;border-radius:40px 40px 0 0;position:relative;overflow:hidden}',
    '#pie .pie-in{max-width:1120px;margin:0 auto;padding:56px 22px 34px;display:grid;grid-template-columns:1.3fr repeat(3,1fr);gap:30px}',
    '#pie .pie-marca img{height:34px;display:inline-block;vertical-align:middle}',
    '#pie .pie-abrir{color:#fff !important}',
    '#pie .pie-marca p{color:#111;font-size:15px;margin:14px 0 18px;max-width:280px;line-height:1.45}',
    '#pie .pie-abrir{display:inline-flex;align-items:center;min-height:46px;padding:0 18px;border-radius:14px;background:#111;color:#fff;font-weight:800;text-decoration:none;border:2px solid #111;box-shadow:4px 4px 0 #E30A2F}',
    '#pie h4{font-size:12px;letter-spacing:2px;color:#111;opacity:.6;margin:4px 0 14px;font-weight:800;text-transform:uppercase}',
    '#pie ul{list-style:none;margin:0;padding:0;display:grid;gap:10px}',
    '#pie a{color:#111;text-decoration:none;font-weight:700;font-size:15px}',
    '#pie ul a:hover{text-decoration:underline;text-decoration-color:#E30A2F;text-decoration-thickness:3px}',
    '#pie .pie-base{max-width:1120px;margin:0 auto;padding:18px 70px 30px 22px;border-top:2px solid #111;display:flex;flex-wrap:wrap;gap:10px 22px;justify-content:space-between;color:#111;font-size:13px}',
    '#pie .pie-base a{color:#111;font-weight:600;font-size:13px}',
    '#pie .pie-circ{position:absolute;right:-70px;top:-70px;width:170px;height:170px;border-radius:50%;background:#E30A2F}',
    '#pie .pie-cuad{position:absolute;right:0;bottom:0;width:46px;height:46px;background:#1E5AA8}',
    '@media (max-width:860px){#pie .pie-in{grid-template-columns:1fr 1fr}#pie .pie-marca{grid-column:1/-1}}',
    '#pie .pie-in>div:not(.pie-marca) ul{gap:8px}','@media (max-width:340px){#pie .pie-in{grid-template-columns:1fr}}'
  ].join('');
  document.head.appendChild(css);
  var wa = WHATSAPP ? '<li><a href="https://wa.me/' + WHATSAPP + '">WhatsApp</a></li>' : '';
  var pie = document.getElementById('pie');
  if (!pie) return;
  pie.setAttribute('aria-label', 'Pie de página');
  pie.innerHTML =
    '<div class="pie-circ" aria-hidden="true"></div>' +
    '<div class="pie-in">' +
      '<div class="pie-marca"><a href="/conoce/" aria-label="Dropper"><img src="/marca/dropper-letras.svg?v=4" alt="Dropper"></a>' +
        '<p>Ofertas cortas de los locales de tu barrio. Pocos cupos, por poco tiempo. Santiago de Chile.</p>' +
        '<a class="pie-abrir" href="/">Abrir Dropper</a></div>' +
      '<div><h4>Dropper</h4><ul>' +
        '<li><a href="/conoce/">Cómo funciona</a></li>' +
        '<li><a href="/bases/">Bases de los drops</a></li>' +
        '<li><a href="/conoce/#descargar">Descargar</a></li>' +
      '</ul></div>' +
      '<div><h4>Locales</h4><ul>' +
        '<li><a href="/locales/">Suma tu local</a></li>' +
        '<li><a href="https://local.dropper.site">Panel de locales</a></li>' +
        '<li><a href="/locales/terminos/">Términos para locales</a></li>' +
      '</ul></div>' +
      '<div><h4>Ayuda y legal</h4><ul>' +
        '<li><a href="/contacto/">Contacto</a></li>' +
        '<li><a href="mailto:' + CORREO + '">' + CORREO + '</a></li>' + wa +
        '<li><a href="/terminos/">Términos y condiciones</a></li>' +
        '<li><a href="/privacidad/">Privacidad</a></li>' +
      '</ul></div>' +
    '</div>' +
    '<div class="pie-base"><span>© ' + anio + ' Dropper · Santiago de Chile</span>' +
      '<span><a href="/terminos/">Términos</a> · <a href="/privacidad/">Privacidad</a> · <a href="/privacidad/#cookies">Cookies</a> · <a href="/contacto/">Contacto</a></span></div>' +
    '<div class="pie-cuad" aria-hidden="true"></div>';
})();
