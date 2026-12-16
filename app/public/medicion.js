// Medición de Dropper: Google Analytics 4, Meta (Pixel) y Google Ads, en la app y en todas las páginas de dropper.site.
// Para activarla, pon los IDs aquí. Mientras estén vacíos no se carga nada ni se muestra el aviso.
// Nada se carga hasta que la persona acepta en el aviso (se guarda en el navegador: "dropper.medicion").
(function () {
  var GA = '';          // Google Analytics 4, ej. 'G-XXXXXXXXXX'
  var META = '';        // Meta Pixel, ej. '123456789012345'
  var ADS = '';         // Google Ads, ej. 'AW-123456789'
  var ADS_ETIQUETAS = { me_sumo: '', canje: '', local_interesado: '' }; // etiquetas de conversión de Google Ads

  var CLAVE = 'dropper.medicion';
  var ORIGEN = 'dropper.origen';
  var cola = [];
  var listo = false;
  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function guardar(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* nada */ } }

  // Primer origen de la visita (utm_* y ?ref=): sirve para saber qué local, QR o campaña trajo a cada persona
  try {
    var q = new URLSearchParams(location.search);
    var o = {};
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'ref'].forEach(function (k) { if (q.get(k)) o[k] = q.get(k).slice(0, 80); });
    if (Object.keys(o).length && !leer(ORIGEN)) guardar(ORIGEN, JSON.stringify(o));
  } catch (e) { /* nada */ }
  function origen() { try { return JSON.parse(leer(ORIGEN) || '{}'); } catch (e) { return {}; } }

  // Nombres de Dropper → eventos estándar de cada plataforma
  var GA_EV = { ver_drop: 'view_item', me_sumo: 'add_to_cart', canje: 'purchase', cuenta_guardada: 'sign_up', compartir: 'share', local_interesado: 'generate_lead', pantalla: 'page_view' };
  var META_EV = { ver_drop: 'ViewContent', me_sumo: 'Lead', canje: 'Purchase', cuenta_guardada: 'CompleteRegistration', local_interesado: 'Contact' };

  function enviar(nombre, p) {
    p = p || {};
    var datos = Object.assign({}, origen(), p);
    if (GA && window.gtag) {
      if (nombre === 'pantalla') window.gtag('event', 'page_view', { page_title: p.nombre, page_location: location.href });
      else window.gtag('event', GA_EV[nombre] || nombre, datos);
      if (ADS && ADS_ETIQUETAS[nombre]) window.gtag('event', 'conversion', { send_to: ADS + '/' + ADS_ETIQUETAS[nombre], value: p.value || 0, currency: 'CLP' });
    }
    if (META && window.fbq && nombre !== 'pantalla') {
      if (META_EV[nombre]) window.fbq('track', META_EV[nombre], { value: p.value || 0, currency: 'CLP', content_name: p.item_name || '' });
      else window.fbq('trackCustom', nombre, datos);
    }
  }
  window.dropperMedir = function (nombre, p) { if (listo) enviar(nombre, p); else cola.push([nombre, p]); };

  // En el dossier para locales: quien toca WhatsApp, correo o el panel es un local interesado
  if (/^\/locales\/?$/.test(location.pathname)) {
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest && e.target.closest('a');
      if (a && /wa\.me|mailto:|local\.dropper\.site/.test(a.href)) window.dropperMedir('local_interesado', { link: a.href.slice(0, 60) });
    });
  }

  if (!GA && !META && !ADS) return;

  function cargar() {
    if (GA || ADS) {
      var s = document.createElement('script');
      s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + (GA || ADS);
      document.head.appendChild(s);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      if (GA) window.gtag('config', GA, { anonymize_ip: true });
      if (ADS) window.gtag('config', ADS);
    }
    if (META) {
      /* eslint-disable */
      !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
      /* eslint-enable */
      window.fbq('init', META);
      window.fbq('track', 'PageView');
    }
    listo = true;
    cola.splice(0).forEach(function (x) { enviar(x[0], x[1]); });
  }

  var decision = leer(CLAVE);
  if (decision === 'si') { cargar(); return; }
  if (decision === 'no') return;

  // Aviso (una sola vez), con el estilo de Dropper
  function aviso() {
    var d = document.createElement('div');
    d.setAttribute('role', 'dialog');
    d.setAttribute('aria-label', 'Medición de visitas');
    d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:96px;z-index:99999;max-width:520px;margin:0 auto;background:#FFD100;color:#111;border:3px solid #111;border-radius:22px;box-shadow:6px 6px 0 #111;padding:16px 18px;font-family:Archivo,system-ui,sans-serif;font-size:15px;line-height:1.4';
    d.innerHTML = '<b style="font-size:16px">¿Nos ayudas a medir?</b><br>Usamos Google y Meta para saber qué funciona y mostrarle Dropper a más gente del barrio. <a href="/privacidad/#cookies" style="color:#111;font-weight:800">Privacidad</a>' +
      '<div style="display:flex;gap:10px;margin-top:12px"><button data-si style="flex:1;min-height:44px;border-radius:14px;border:2px solid #111;background:#111;color:#fff;font-weight:800;font-size:15px">Aceptar</button>' +
      '<button data-no style="flex:1;min-height:44px;border-radius:14px;border:2px solid #111;background:#fff;color:#111;font-weight:800;font-size:15px">No, gracias</button></div>';
    d.querySelector('[data-si]').onclick = function () { guardar(CLAVE, 'si'); d.remove(); cargar(); };
    d.querySelector('[data-no]').onclick = function () { guardar(CLAVE, 'no'); d.remove(); };
    document.body.appendChild(d);
  }
  // Aparece después de un rato, para no interrumpir lo primero que la persona ve:
  // a los 12 segundos, o 4 segundos después de que empiece a mirar (tocar o desplazarse), lo que pase primero
  var mostrado = false;
  function mostrar() { if (mostrado) return; mostrado = true; if (document.body) aviso(); else document.addEventListener('DOMContentLoaded', aviso); }
  setTimeout(mostrar, 12000);
  ['scroll', 'touchstart', 'click'].forEach(function (ev) {
    window.addEventListener(ev, function una() { window.removeEventListener(ev, una, true); setTimeout(mostrar, 4000); }, { capture: true, passive: true, once: true });
  });
})();
