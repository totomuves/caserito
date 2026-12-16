import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { C, R, cuadras, textoCategoria, ESTILO } from './tema';
import { figuraDe } from './componentes';
import { arteHtml } from './arteLocal';
import { CSS_PINES, laminaPinHtml, tamLamina, posterPinHtml, tamPoster, separarPines } from './pinesWeb';
import { conectarCalles, CSS_CALLES, capasMapa, etiquetasDerechas } from './callesWeb';
import { paletaLocal, especialidad, COLOR_TIPO, urgente, etiquetaTag, centroPin, figuraPin, RUTA_PIN, filtrar, useCoordenadas, useLocalesMapa, useTiendasOsm, SelectorBarrios, FiltrosMapa, localPasa, HojaMapa, ALTO_HOJA, traerRuta, BarraRuta, separarPuntos } from './MapaComun';
import { caminar } from './Drop';
import { useRumbo, pedirPermisoRumbo, brujulaGuardada, guardarBrujula } from './rumbo';

const L = require('leaflet');

// Llave pública de mapas de CARTO (va en la app, como la publishable de Supabase)
const LLAVE_CARTO = process.env.EXPO_PUBLIC_CARTO_KEY || '';

// Estilo "mapa de barrio": base clara de CARTO con un tono cálido de papel
function prepararEstilos() {
  if (document.getElementById('caserito-leaflet')) return;
  const css = document.createElement('link');
  css.id = 'caserito-leaflet';
  css.rel = 'stylesheet';
  css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
  document.head.appendChild(css);
  const st = document.createElement('style');
  st.textContent = `
    .caserito-mapa { background:#FFF3B0; }
    .caserito-mapa .leaflet-tile-pane { filter: sepia(.5) saturate(1.5) hue-rotate(-8deg) brightness(1.02) contrast(1.3); }
    ${CSS_CALLES('.caserito-mapa.moderno')}
    ${CSS_PINES}
    .caserito-pin { background: none; border: none; }
    .lugar-pin { display:flex; flex-direction:column; align-items:center; cursor:pointer; }
    .lugar-carta { background:${C.negro}; color:#fff; border:2.5px solid ${C.negro}; border-radius:12px; padding:6px 10px; box-shadow:0 6px 14px rgba(17,17,17,.3); font-family:Archivo, sans-serif; min-width:110px; }
    .lugar-carta i { display:block; font-style:normal; font:800 9px Archivo, sans-serif; letter-spacing:1.5px; color:${C.amarillo}; }
    .lugar-carta b { display:block; font:800 14px Archivo, sans-serif; white-space:nowrap; }
    .lugar-carta span { display:block; font:600 10px Archivo, sans-serif; color:#ddd; white-space:nowrap; }
    .lugar-punta { width:0; height:0; border-left:8px solid transparent; border-right:8px solid transparent; border-top:10px solid ${C.negro}; }
    .lam-flota { position:relative; width:94px; height:150px; display:flex; flex-direction:column; align-items:center; perspective:320px; }
    .lam-flota .lam-mapa { transform:rotateX(16deg) rotateY(-14deg) rotateZ(var(--rot,-2deg)); box-shadow:4px 6px 0 ${C.negro}; transform-origin:50% 100%; }
    .lam-flota:hover .lam-mapa { transform:rotateX(0) rotateY(0) scale(1.08); }
    .lam-flota .sombra { position:absolute; bottom:6px; width:46px; height:12px; border-radius:50%; background:rgba(17,17,17,.28); filter:blur(2px); }
    .lam-flota .hilo { width:2px; flex:1; background:repeating-linear-gradient(${C.negro} 0 4px, transparent 4px 7px); margin-top:4px; }
    .lam-flota .ubic { position:relative; width:22px; height:22px; border-radius:11px 11px 11px 2px; transform:rotate(-45deg); background:${C.negro}; border:2px solid ${C.papel}; box-shadow:0 0 0 2px ${C.negro}; margin-bottom:10px; z-index:1; }
    .lam-flota .ubic::after { content:''; position:absolute; left:5px; top:5px; width:8px; height:8px; border-radius:50%; background:var(--color,${C.amarillo}); }
    @media (prefers-reduced-motion: no-preference) {
      .lam-flota .lam-mapa { animation: flotar 3.2s ease-in-out infinite; animation-delay:var(--delay,0s); }
      .lam-flota .sombra { animation: sombra 3.2s ease-in-out infinite; animation-delay:var(--delay,0s); }
    }
    @keyframes flotar { 0%,100% { translate:0 0 } 50% { translate:0 -7px } }
    @keyframes sombra { 0%,100% { transform:scale(1); opacity:1 } 50% { transform:scale(.8); opacity:.7 } }
    .lam-mapa { width:88px; background:${C.papel}; border:2.5px solid ${C.negro}; padding:3px; box-shadow:3px 3px 0 ${C.negro}; transform:rotate(var(--rot,-2deg)); font-family:Archivo, sans-serif; cursor:pointer; }
    .lam-mapa:hover { transform:rotate(0deg) scale(1.08); z-index:1000; }
    .lam-arte { position:relative; height:44px; border:2px solid ${C.negro}; overflow:hidden; display:flex; align-items:center; justify-content:center; }
    .lam-arte svg.f { position:absolute; width:46px; height:46px; left:-10px; top:-12px; }
    .lam-arte img { position:relative; width:30px; height:30px; border-radius:50%; border:2px solid ${C.negro}; object-fit:cover; background:#fff; }
    .ojos { position:relative; display:flex; gap:2px; }
    .ojos span { width:11px; height:11px; border-radius:50%; background:#fff; border:1.5px solid ${C.negro}; position:relative; }
    .ojos span::after { content:''; position:absolute; width:5px; height:5px; border-radius:50%; background:${C.negro}; left:1px; bottom:1px; }
    .ojos span + span::after { left:auto; right:1px; top:1px; bottom:auto; }
    .lam-mapa b { display:block; font-size:9.5px; line-height:1.1; margin-top:3px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .lam-mapa i { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; font-style:normal; font-size:8.5px; line-height:1.15; font-weight:800; color:${C.rojo}; overflow:hidden; }
    /* Pin del diseño "pantallas": etiqueta de precio girada sobre una gota del color del tipo */
    .pin-wrap { position:relative; width:110px; height:92px; display:flex; flex-direction:column; align-items:center; justify-content:flex-end; }
    .tag { position:relative; font-family:Jost_800ExtraBold, Jost, Archivo, sans-serif; font-size:16px; line-height:1; padding:5px 8px 3px; white-space:nowrap;
      background:${C.amarillo}; color:${C.negro}; border:3px solid ${C.negro}; border-radius:0; box-shadow:3px 3px 0 ${C.negro}; }
    .palito { width:3px; height:9px; background:${C.negro}; }
    .figura-pin { position:relative; width:36px; height:36px; }
    .figura-pin svg { position:absolute; inset:0; }
    .figura-pin b { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font:900 12px Archivo, sans-serif; padding-top:var(--bajar,0); }
    .tag::before { content:''; position:absolute; left:6px; top:50%; width:5px; height:5px; margin-top:-2.5px; border-radius:50%; background:${C.negro}; opacity:.0; }
    .tag.sorpresa { background:${C.negro}; color:${C.amarillo}; box-shadow:3px 3px 0 ${C.rojo}; }
    .tag.grupal { background:#FFF6E5; }
    .gota { width:34px; height:34px; border-radius:17px 17px 17px 2px; transform:rotate(-45deg); border:2.5px solid ${C.negro}; box-sizing:border-box;
      display:flex; align-items:center; justify-content:center; box-shadow:2px 2px 0 ${C.negro}; }
    .gota span { transform:rotate(45deg); font:800 14px Archivo, sans-serif; color:#FFF6E5; }
    .aqui-tag { position:absolute; top:-12px; right:-14px; font:800 9px Archivo, sans-serif; background:#1F9D55; color:#fff; border:2px solid ${C.negro}; border-radius:8px; padding:1px 5px; transform:rotate(8deg); }
    @media (prefers-reduced-motion: no-preference) {
      .pin-wrap { animation: caer .5s cubic-bezier(.2,1.6,.4,1) both; }
      .tag.urgente { animation: tiritar 1.6s ease-in-out infinite; }
      .pulso { position:absolute; bottom:-8px; left:50%; width:30px; height:30px; margin-left:-15px; border-radius:50%; border:3px solid var(--color); opacity:0; animation: pulso 2s ease-out infinite; }
    }
    @keyframes caer { from { transform: translateY(-14px); opacity:0 } to { transform:none; opacity:1 } }
    @keyframes tiritar { 0%,80%,100% { transform:rotate(var(--giro,0deg)) } 85% { transform:rotate(calc(var(--giro,0deg) + 6deg)) } 90% { transform:rotate(calc(var(--giro,0deg) - 6deg)) } 95% { transform:rotate(calc(var(--giro,0deg) + 3deg)) } }
    @keyframes pulso { 0% { transform:scale(.4); opacity:.8 } 100% { transform:scale(1.6); opacity:0 } }
    .caserito-barrio { font: 700 12px Archivo, sans-serif; color: #1E5AA8; text-align: center; text-shadow: 0 0 3px #FFF6E5, 0 0 3px #FFF6E5; opacity: .85; white-space: nowrap; }
    .local-sin-drop { width:18px; height:18px; border-radius:9px; background:#FFF6E5; border:3px solid #111; box-sizing:border-box; }
    .caserito-yo { width:20px; height:20px; border-radius:10px; background:#1D4ED8; border:3px solid #fff; box-shadow:0 0 0 2px #111, 0 0 0 10px rgba(29,78,216,.22); box-sizing:border-box; }
  `;
  document.head.appendChild(st);
}

function escapar(t) {
  return String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Tu punto va a 3/4 hacia abajo de lo que se ve (sin contar la hoja de abajo), para ver bien lo que viene.
// La caja del mapa mide 150% para poder girar con la brújula.
function conYoAbajo(m, ll, z, rumbo, tapado) {
  const tam = m.getSize();
  const alto = tam.y / 1.5;
  // 3/4 hacia abajo, pero siempre un poco arriba de la hoja de abajo para que no la tape
  const objetivo = Math.max(alto / 2, Math.min(alto * 0.75, alto - tapado - 50));
  const dy = objetivo - alto / 2;
  const r = ((rumbo || 0) * Math.PI) / 180;
  const p = m.project(ll, z).subtract([-dy * Math.sin(r), dy * Math.cos(r)]);
  return m.unproject(p, z);
}

export default function Mapa({ alAbrirLocal = null, drops, pos, yo = null, alAbrir, barrios = [], visita = null, alVisitar = () => {}, lugares = [], alAbrirLugar = () => {}, destino = null, alCerrarRuta = () => {}, alComoLlegarMapa = null, escritorio = false }) {
  const capaRuta = useRef(null);
  // El mapa queda LIBRE: solo te sigue con la brújula prendida. "Ir a mi ubicación" centra una vez.
  const seguir = useRef(false);
  const centradoInicial = useRef(false);
  // Brújula: el mapa gira con el teléfono (modo caminar: te sigue y no se arrastra)
  const [brujula, setBrujula] = useState(() => brujulaGuardada());
  const [hojaAbierta, setHojaAbierta] = useState(true);
  const altoHoja = escritorio ? 0 : hojaAbierta ? ALTO_HOJA.abierta : ALTO_HOJA.bajada; // en escritorio los drops van en la columna izquierda
  const rumbo = useRumbo(brujula);
  const rumboRef = useRef(0);
  const capaNombres = useRef(null);
  const yoRef = useRef(null); yoRef.current = yo;
  const posRef = useRef(null); posRef.current = pos;
  const brujulaRef = useRef(brujula);
  brujulaRef.current = brujula;
  rumboRef.current = brujula ? rumbo : 0;
  const tapado = destino ? 90 : altoHoja; // la hoja de abajo (o la barra de pestañas con ruta)
  const tapadoRef = useRef(tapado);
  tapadoRef.current = tapado;
  const aMi = (m, ll, z) => conYoAbajo(m, ll, z, rumboRef.current, tapadoRef.current);
  // las láminas y pósters giran al revés para quedar derechos
  useEffect(() => { if (caja.current && caja.current.style) caja.current.style.setProperty('--contra', `${rumbo}deg`); }, [rumbo]);
  const [siguiendo, setSiguiendo] = useState(false);
  const rutaEncuadrada = useRef(null);
  const [ruta, setRuta] = useState(null);
  const capaLugares = useRef(null);
  const capaTiendas = useRef(null);
  const tiendas = useTiendasOsm();
  const marcaYo = useRef(null);
  const vista = visita;
  const setVista = alVisitar;
  const coords = useCoordenadas(drops);
  const locales = useLocalesMapa();
  const [sel, setSel] = useState(null);
  useEffect(() => { if (sel) setHojaAbierta(true); }, [sel]); // al tocar un drop en el mapa, la hoja sube
  const [filtro, setFiltro] = useState('todo');
  const [cerca, setCerca] = useState(true); // zoom 16+: los locales se ven como mini láminas
  const visibles = filtrar(drops, filtro);
  const caja = useRef(null);
  const mapa = useRef(null);
  const capa = useRef(null);
  const capaBarrios = useRef(null);

  // Crear el mapa una vez
  useEffect(() => {
    prepararEstilos();
    const nodo = caja.current;
    if (!nodo || mapa.current) return;
    nodo.classList.add('caserito-mapa');
    if (ESTILO === 'moderno') nodo.classList.add('moderno');
    const m = L.map(nodo, { zoomControl: false, attributionControl: true }).setView([pos.lat, pos.lng], 16);
    // Clase según el zoom: las láminas crecen cuando te acercas
    const marcarZoom = () => {
      const z = m.getZoom();
      const c = m.getContainer();
      c.classList.remove('zoom-l17', 'zoom-l18', 'zoom-l19');
      if (z >= 19) c.classList.add('zoom-l19'); else if (z >= 18) c.classList.add('zoom-l18'); else if (z >= 17) c.classList.add('zoom-l17');
    };
    marcarZoom();
    m.on('zoomend', () => { setCerca(m.getZoom() >= 16); marcarZoom(); });
    // CARTO ahora pide una llave gratis (carto.com/basemaps/apikey). Sin llave, usamos OpenStreetMap.
    capaNombres.current = capasMapa(L, m, LLAVE_CARTO);
    capaBarrios.current = L.layerGroup().addTo(m);
    capa.current = L.layerGroup().addTo(m);
    capaLugares.current = L.layerGroup().addTo(m);
    capaTiendas.current = L.layerGroup().addTo(m);
    capaRuta.current = L.layerGroup().addTo(m);
    const soltarCalles = ESTILO === 'moderno' ? conectarCalles(L, m) : null;
    // Como Maps: el mapa siempre se puede mover con el dedo. Al moverlo deja de seguirte, y si estaba girando con la brújula, vuelve al norte
    // Un toque o un roce no cuenta: solo si de verdad arrastras el mapa (más de 30 px) deja de seguirte y se apaga la brújula
    let inicio = null;
    m.on('dragstart', () => { inicio = m.latLngToContainerPoint(m.getCenter()); });
    m.on('drag', () => {
      if (!inicio) return;
      const p = m.latLngToContainerPoint(m.getCenter());
      if (Math.hypot(p.x - inicio.x, p.y - inicio.y) < 8) return;
      inicio = null;
      seguir.current = false; setSiguiendo(false);
      if (brujulaRef.current) setBrujula(false);
    });
    m.on('dragend', () => { inicio = null; });
    mapa.current = m;
    { const a = yo || pos; m.setView(aMi(m, [a.lat, a.lng], 16), 16, { animate: false }); }
    if (brujula && yo) { seguir.current = true; setSiguiendo(true); m.setView(aMi(m, [yo.lat, yo.lng], 17), 17, { animate: false }); } // brújula encendida desde el inicio: modo caminar
    if (yo) centradoInicial.current = true;
    setTimeout(() => { m.invalidateSize(); if (!vista) { const a = yo || pos; m.setView(aMi(m, [a.lat, a.lng], m.getZoom()), m.getZoom(), { animate: false }); } }, 60);
    // si cambia el tamaño (escritorio: la columna izquierda se abre o se cierra), Leaflet vuelve a medir
    let ro = null;
    if (typeof ResizeObserver !== 'undefined' && caja.current) {
      ro = new ResizeObserver(() => { try { m.invalidateSize(); } catch (e) { /* nada */ } });
      ro.observe(caja.current);
    }
    return () => { if (ro) ro.disconnect(); if (soltarCalles) soltarCalles(); m.remove(); mapa.current = null; marcaYo.current = null; };
  }, []);

  // Tu ubicación real (punto azul): se mueve contigo. Si no diste permiso, no se dibuja.
  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    if (!m.getPane('yo')) { const pane = m.createPane('yo'); pane.style.zIndex = 680; pane.style.pointerEvents = 'none'; }
    if (!yo) { if (marcaYo.current) { marcaYo.current.remove(); marcaYo.current = null; } return; }
    if (!marcaYo.current || marcaYo.current._map !== m) {
      if (marcaYo.current) marcaYo.current.remove();
      // Punto azul dibujado como figura del mapa (no depende de estilos): halo de precisión + punto
      marcaYo.current = L.featureGroup([
        L.circle([yo.lat, yo.lng], { pane: 'yo', radius: Math.max(yo.precision || 15, 8), color: '#1D4ED8', weight: 1, fillColor: '#1D4ED8', fillOpacity: 0.12, interactive: false }),
        L.circleMarker([yo.lat, yo.lng], { pane: 'yo', radius: 12, color: '#1D4ED8', weight: 0, fillColor: '#1D4ED8', fillOpacity: 0.25, interactive: false }),
        L.circleMarker([yo.lat, yo.lng], { pane: 'yo', radius: 8, color: '#FFFFFF', weight: 3, fillColor: '#1D4ED8', fillOpacity: 1, interactive: false }),
      ]).addTo(m);
    } else {
      marcaYo.current.eachLayer((c) => { c.setLatLng([yo.lat, yo.lng]); if (c.setRadius && c instanceof L.Circle && !(c instanceof L.CircleMarker && !(c instanceof L.Circle))) c.setRadius(Math.max(yo.precision || 15, 8)); });
    }
    // Primera ubicación real: se centra una sola vez. Después solo te acompaña con la brújula (se apaga si mueves el mapa)
    if (!centradoInicial.current && !vista) { centradoInicial.current = true; m.setView(aMi(m, [yo.lat, yo.lng], m.getZoom()), m.getZoom(), { animate: false }); }
    else if (seguir.current) m.panTo(aMi(m, [yo.lat, yo.lng], m.getZoom()), { animate: true, duration: 0.5 });
  }, [yo && yo.lat, yo && yo.lng, !!mapa.current]);

  // Nombres de calles: se esconden si el mapa queda dado vuelta
  useEffect(() => { etiquetasDerechas(mapa.current, capaNombres.current, brujula ? rumbo : 0); }, [brujula, Math.round(rumbo / 10)]);

  // Con la brújula, al girar tu punto se queda a 3/4 hacia abajo
  useEffect(() => {
    const m = mapa.current;
    if (!m || !brujula || !seguir.current) return;
    const a = yo || pos;
    m.setView(aMi(m, [a.lat, a.lng], m.getZoom()), m.getZoom(), { animate: false });
  }, [brujula, Math.round(rumbo / 5)]);

  // Si el centro cambia (llegó tu ubicación, elegiste barrio), el mapa se mueve
  useEffect(() => {
    if (mapa.current && !vista && !centradoInicial.current) mapa.current.setView(aMi(mapa.current, [pos.lat, pos.lng], mapa.current.getZoom()), mapa.current.getZoom());
  }, [pos.lat, pos.lng]);

  // Ir a un barrio (o volver a "Aquí", a tu ubicación real)
  function irA(b) {
    // "Ir a mi ubicación" centra una vez y deja el mapa libre (te sigue solo con la brújula)
    seguir.current = !b && brujulaRef.current; setSiguiendo(!b && brujulaRef.current);
    setVista(b);
    setSel(null);
    const aqui = yo || pos;
    if (mapa.current) mapa.current.flyTo(b ? [b.lat, b.lng] : aMi(mapa.current, [aqui.lat, aqui.lng], 16), b ? 15 : 16, { duration: 0.8 });
  }

  // Límites de los barrios (línea azul punteada y el nombre al medio)
  useEffect(() => {
    const g = capaBarrios.current;
    if (!g) return;
    g.clearLayers();
    barrios.forEach((b) => {
      if (!b.limite) return;
      L.geoJSON(b.limite, { interactive: false, style: { color: '#1E5AA8', weight: 2, dashArray: '8 6', fillColor: '#FFD100', fillOpacity: 0.08 } }).addTo(g);
      L.marker([b.lat, b.lng], { interactive: false, icon: L.divIcon({ className: '', html: `<div class="caserito-barrio">${String(b.nombre).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))}</div>`, iconSize: [140, 22], iconAnchor: [70, 11] }) }).addTo(g);
    });
  }, [barrios]);

  // Tiendas que aún no están en Dropper (de OpenStreetMap): puntos grises, solo de cerca
  useEffect(() => {
    const g = capaTiendas.current;
    if (!g) return;
    g.clearLayers();
    if (!cerca) return;
    tiendas.forEach((t) => {
      L.circleMarker([t.lat, t.lng], { radius: 4.5, color: '#FFFFFF', weight: 1.5, fillColor: '#8A8A8A', fillOpacity: 1 })
        .bindTooltip(`${escapar(t.nombre)}<br><span style="color:#777">Aún no está en Dropper</span>`, { direction: 'top', offset: [0, -4] })
        .addTo(g);
    });
  }, [tiendas, cerca, !!mapa.current]);

  // Cómo llegar: la ruta caminando dibujada en el mapa (se recalcula si avanzas ~30 m)
  const desde = yo || pos;
  useEffect(() => {
    const g = capaRuta.current, m = mapa.current;
    if (!g || !m) return;
    g.clearLayers();
    if (!destino || !desde) { setRuta(null); return; }
    let vivo = true;
    traerRuta(desde, destino).then((r) => {
      if (!vivo) return;
      setRuta(r);
      const puntos = r ? r.puntos.map((p) => [p.lat, p.lng]) : [[desde.lat, desde.lng], [destino.lat, destino.lng]];
      L.polyline(puntos, { color: '#111111', weight: 10, opacity: 0.9, lineCap: 'round', lineJoin: 'round' }).addTo(g);
      L.polyline(puntos, { color: '#E30A2F', weight: 6, opacity: 1, lineCap: 'round', lineJoin: 'round', dashArray: r ? null : '8 10' }).addTo(g);
      L.circleMarker([destino.lat, destino.lng], { radius: 9, color: '#111', weight: 3, fillColor: '#FFD100', fillOpacity: 1 }).addTo(g);
      const clave = `${destino.lat},${destino.lng}`;
      if (rutaEncuadrada.current !== clave) { rutaEncuadrada.current = clave; try { m.fitBounds(puntos, { padding: [70, 70], maxZoom: 18, animate: false }); } catch (e) { /* nada */ } }
    });
    return () => { vivo = false; };
  }, [destino && destino.lat, destino && destino.lng, desde && Math.round(desde.lat * 3700), desde && Math.round(desde.lng * 3100), !!mapa.current]);

  // Patios y malls: tarjeta negra; al tocarla se abre su plano
  useEffect(() => {
    const g = capaLugares.current;
    if (!g) return;
    g.clearLayers();
    lugares.forEach((lg) => {
      L.marker([lg.lat, lg.lng], { icon: L.divIcon({ className: '', html: posterPinHtml(lg), ...tamPoster }), title: lg.nombre, keyboard: true, zIndexOffset: 800 })
        .on('click', () => alAbrirLugar(lg)).addTo(g);
    });
  }, [lugares, !!mapa.current]);

  // Pines: locales sin drop ahora (chicos, color papel) y drops en vivo encima
  useEffect(() => {
    if (!capa.current) return;
    capa.current.clearLayers();
    // Igual que en el inicio: cada local es su lámina chica; los que tienen drop, con borde y precio
    const dropDe = {};
    visibles.forEach((d) => { if (!dropDe[d.local_id]) dropDe[d.local_id] = d; });
    const puntos = locales.filter((l) => filtro === 'todo' || dropDe[l.id] || localPasa(l, filtro)).map((l) => ({ l, p: l.punto }));
    visibles.forEach((d) => { if (!locales.some((l) => l.id === d.local_id) && coords[d.local_id]) puntos.push({ l: { id: d.local_id, nombre: d.local_nombre, categoria: d.categoria }, p: coords[d.local_id] }); });
    const items = [];
    puntos.forEach(({ l, p }) => {
      const d = dropDe[l.id];
      if (!cerca && !d) {
        L.circleMarker([p.lat, p.lng], { radius: 5, color: '#FFFFFF', weight: 2, fillColor: '#111111', fillOpacity: 1 }).bindTooltip(escapar(l.nombre)).addTo(capa.current);
        return;
      }
      const tintinea = !!(d && yo && Math.hypot((p.lat - yo.lat) * 111320, (p.lng - yo.lng) * 93000) <= 20);
      const mk = L.marker([p.lat, p.lng], { icon: L.divIcon({ className: '', html: laminaPinHtml(l, d, tintinea), ...tamLamina(d) }), title: l.nombre, keyboard: true, zIndexOffset: d ? (tintinea ? 900 : 500) : 0 });
      // Tocar la lámina abre la ficha del local (la flecha vuelve al mapa)
      if (alAbrirLocal) mk.on('click', () => alAbrirLocal(l.id));
      else if (d) mk.on('click', () => setSel(d));
      else mk.bindPopup(`<b>${escapar(l.nombre)}</b><br>${escapar(textoCategoria(l.categoria))}${l.producto_estrella ? ' · ★ ' + escapar(l.producto_estrella) : ''}<br><span style="color:#4A4A4A">Sin drop ahora</span>`);
      mk.addTo(capa.current);
      items.push({ marker: mk, latlng: L.latLng(p.lat, p.lng) });
    });
    return separarPines(mapa.current, items, separarPuntos);
  }, [drops, coords, locales, filtro, cerca, yo && Math.round(yo.lat * 11132), yo && Math.round(yo.lng * 9300)]);

  return (
    <View style={{ flex: 1, zIndex: 0, isolation: 'isolate' }}>
      <View style={{ flex: 1, overflow: 'hidden' }}>
        <View ref={caja} style={{ position: 'absolute', left: '-25%', top: '-25%', width: '150%', height: '150%', transform: [{ rotate: `${-rumbo}deg` }] }} accessibilityLabel="Mapa de drops del barrio" />
      </View>
      <Pressable onPress={async () => {
          const m = mapa.current;
          if (brujula) { setBrujula(false); guardarBrujula(false); seguir.current = false; setSiguiendo(false); return; }
          if (!(await pedirPermisoRumbo())) return;
          setBrujula(true); guardarBrujula(true); seguir.current = true; setSiguiendo(true);
          if (m) { const a = yo || pos; const z = Math.max(m.getZoom(), 17); m.setView(aMi(m, [a.lat, a.lng], z), z, { animate: false }); }
        }} accessibilityRole="switch" accessibilityState={{ checked: brujula }} accessibilityLabel="Brújula: girar el mapa con el teléfono"
        style={{ position: 'absolute', right: 12, bottom: altoHoja + 66, zIndex: 950, width: 46, height: 46, borderRadius: R(14), backgroundColor: brujula ? C.amarillo : C.papel, borderWidth: 3, borderColor: C.borde, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontSize: 20, transform: [{ rotate: `${-rumbo}deg` }] }}>🧭</Text>
      </Pressable>
      <SelectorBarrios barrios={barrios} vista={vista} alElegir={irA} />
      {yo ? (
        <Pressable onPress={() => irA(null)} accessibilityRole="button" accessibilityLabel="Ir a mi ubicación"
          style={{ position: 'absolute', right: 12, bottom: altoHoja + 10, zIndex: 950, width: 46, height: 46, borderRadius: R(14), backgroundColor: siguiendo ? '#1D4ED8' : C.negro, borderWidth: 3, borderColor: C.borde, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: '#1D4ED8', borderWidth: 3, borderColor: '#FFFFFF' }} />
        </Pressable>
      ) : null}
      <FiltrosMapa drops={drops} locales={locales} pos={pos} filtro={filtro} alElegir={(f) => { setFiltro(f); setSel(null); }} arriba={barrios.length > 1 ? 58 : 10} />
      {destino ? <BarraRuta destino={destino} ruta={ruta} yo={yo || pos} alCerrar={alCerrarRuta} alExterno={() => caminar(destino)} pie={escritorio ? 16 : 92} redondeo={escritorio ? 0 : 24} /> : null}
      {destino || escritorio ? null : <HojaMapa drops={visibles} pos={pos} sel={sel} alAbrir={alAbrir} coords={coords} alComoLlegar={alComoLlegarMapa} abierta={hojaAbierta} alAlternar={setHojaAbierta} />}
    </View>
  );
}
