import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { C, F, R, precio, ESTILO } from './tema';
import { useCoordenadas, useLocalesMapa, useTiendasOsm, especialidad, traerRuta, BarraRuta, ALTO_BARRA, separarPuntos } from './MapaComun';
import { caminar } from './Drop';
import { arteHtml } from './arteLocal';
import { brujulaGuardada, guardarBrujula } from './rumbo';
import { conectarCalles, CSS_CALLES, capasMapa, etiquetasDerechas } from './callesWeb';
import { CSS_PINES, laminaPinHtml, tamLamina, posterPinHtml, tamPoster, separarPines } from './pinesWeb';

const L = require('leaflet');
const LLAVE_CARTO = process.env.EXPO_PUBLIC_CARTO_KEY || '';
const RADIO = 200; // 2 cuadras a la redonda

function estilos() {
  if (!document.getElementById('caserito-leaflet')) {
    const css = document.createElement('link');
    css.id = 'caserito-leaflet'; css.rel = 'stylesheet';
    css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(css);
  }
  if (document.getElementById('droper-mini')) return;
  const st = document.createElement('style');
  st.id = 'droper-mini';
  st.textContent = `
    .droper-mini { background:#FFF3B0; }
    .droper-mini .leaflet-tile-pane { filter: sepia(.5) saturate(1.5) hue-rotate(-8deg) brightness(1.02) contrast(1.3); }
    ${CSS_CALLES('.droper-mini.moderno')}
    .droper-mini .leaflet-control-attribution { font-size:8px; background:rgba(255,255,255,.7); }
    .mini-yo { width:18px; height:18px; border-radius:9px; background:#1D4ED8; border:3px solid #fff; box-shadow:0 0 0 8px rgba(29,78,216,.18), 0 1px 4px rgba(0,0,0,.35); box-sizing:border-box; }
  ${CSS_PINES}
  `;
  document.head.appendChild(st);
}

// Centra el mapa en ti: quedas a 3/4 hacia abajo de lo que se ve (con ruta, de lo que no tapa la barra de abajo)
const ABAJO = 0.25;
function centrarEn(m, punto, zoom, barra, rumbo, animar = false) {
  const z = zoom || m.getZoom() || 17;
  const tam = m.getSize(); // la caja del mapa mide 150% para poder girar
  const H = tam.y / 1.5;
  const dy = (H - (barra || 0)) * (0.5 + ABAJO) - H / 2;
  const r = (rumbo * Math.PI) / 180;
  const p = m.project(punto, z).subtract([-dy * Math.sin(r), dy * Math.cos(r)]);
  m.setView(m.unproject(p, z), z, { animate: animar });
}

export default function MiniMapa({ pos, yo, drops = [], alAbrir = () => {}, alVerMapa = () => {}, t = (a) => a, lugares = [], alAbrirLugar = () => {}, destino = null, alCerrarRuta = () => {}, radio = 200, textoRadio = '2 cuadras', visitando = null, alto = 300 }) {
  const [ruta, setRuta] = useState(null);
  const vibrados = useRef(new Set());
  const encuadre = useRef(null);
  const capaRadio = useRef(null);
  const ultimoCentro = useRef(null);
  const rumboRef = useRef(0);
  const capaNombres = useRef(null);
  const ultimaVista = useRef('');
  const capaRuta = useRef(null);
  const caja = useRef(null);
  const mapa = useRef(null);
  const capa = useRef(null);
  const coords = useCoordenadas(drops);
  const locales = useLocalesMapa();
  const tiendas = useTiendasOsm();
  const centro = yo || pos;
  const [barra, setBarra] = useState(ALTO_BARRA);
  const barraRef = useRef(ALTO_BARRA);
  barraRef.current = destino ? barra : 0;
  // Con ruta el plano se mueve libre con el dedo (como Maps); "Volver a mí" lo recentra
  const [libre, setLibre] = useState(false);
  const libreRef = useRef(false);
  libreRef.current = libre;
  const marcaYo = useRef(null);
  useEffect(() => { setLibre(false); }, [destino && destino.lat, destino && destino.lng]);

  // Brújula: el mapa gira según hacia dónde apunta el teléfono (lo de adelante queda arriba)
  const [brujula, setBrujula] = useState(() => brujulaGuardada());
  const [rumbo, setRumbo] = useState(0);
  const [avisoBrujula, setAvisoBrujula] = useState('');
  rumboRef.current = rumbo;
  useEffect(() => {
    if (!brujula) { setRumbo(0); return; }
    let ultimo = null, mostrado = null, cuadro = 0;
    const leer = (e) => {
      let h = null;
      if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading; // iPhone
      else if (e.absolute && typeof e.alpha === 'number') h = 360 - e.alpha; // Android
      if (h == null) return;
      // Suavizado fuerte (los sensores tiemblan) y sin saltos al cruzar el norte
      if (ultimo == null) ultimo = h;
      const d = ((h - ultimo + 540) % 360) - 180;
      ultimo = ultimo + d * 0.12;
      // Solo movemos el mapa si cambió más de 3°, y como máximo una vez por cuadro
      if (mostrado != null && Math.abs(((ultimo - mostrado + 540) % 360) - 180) < 3) return;
      if (cuadro) return;
      cuadro = requestAnimationFrame(() => { cuadro = 0; mostrado = ultimo; setRumbo(ultimo); });
    };
    window.addEventListener('deviceorientationabsolute', leer, true);
    window.addEventListener('deviceorientation', leer, true);
    return () => { if (cuadro) cancelAnimationFrame(cuadro); window.removeEventListener('deviceorientationabsolute', leer, true); window.removeEventListener('deviceorientation', leer, true); };
  }, [brujula]);
  async function alternarBrujula() {
    setAvisoBrujula('');
    if (brujula) { setBrujula(false); guardarBrujula(false); return; }
    try {
      const D = window.DeviceOrientationEvent;
      if (D && typeof D.requestPermission === 'function') {
        const r = await D.requestPermission(); // iPhone pide permiso
        if (r !== 'granted') { setAvisoBrujula(t('Sin permiso para la brújula', 'No compass permission')); return; }
      } else if (!D) { setAvisoBrujula(t('Este equipo no tiene brújula', 'No compass here')); return; }
      setBrujula(true); guardarBrujula(true);
    } catch (e) { setAvisoBrujula(t('No se pudo activar la brújula', 'Compass failed')); }
  }

  useEffect(() => {
    estilos();
    if (!caja.current || mapa.current || !centro) return;
    caja.current.classList.add('droper-mini');
    if (ESTILO === 'moderno') caja.current.classList.add('moderno');
    const m = L.map(caja.current, { zoomControl: false, attributionControl: true, dragging: false, scrollWheelZoom: false, doubleClickZoom: 'center', touchZoom: 'center', minZoom: 9, maxZoom: 19, zoomSnap: 0, zoomDelta: 0.5, boxZoom: false, keyboard: false, zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false });
    capaNombres.current = capasMapa(L, m, LLAVE_CARTO);
    m.setView([centro.lat, centro.lng], 17, { animate: false });
    capa.current = L.layerGroup().addTo(m);
    capaRuta.current = L.layerGroup().addTo(m);
    capaRadio.current = L.layerGroup().addTo(m);
    const soltarCalles = ESTILO === 'moderno' ? conectarCalles(L, m) : null;
    mapa.current = m;
    // arrastre real (> 30 px) = plano libre: deja de seguirte y se apaga la brújula
    let inicio = null;
    m.on('dragstart', () => { inicio = m.latLngToContainerPoint(m.getCenter()); });
    m.on('drag', () => {
      if (!inicio) return;
      const q = m.latLngToContainerPoint(m.getCenter());
      if (Math.hypot(q.x - inicio.x, q.y - inicio.y) < 30) return;
      inicio = null;
      if (!libreRef.current) { setLibre(true); setBrujula(false); }
    });
    m.on('dragend', () => { inicio = null; });
    setTimeout(() => m.invalidateSize(), 50);
    return () => { if (soltarCalles) soltarCalles(); m.remove(); mapa.current = null; capa.current = null; marcaYo.current = null; };
  }, [!!centro]);

  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    if (destino) { m.dragging.enable(); m.touchZoom.disable(); m.touchZoom.enable(); } else m.dragging.disable();
  }, [!!destino, !!mapa.current]);

  // Tu punto azul es parte del mapa: si mueves el plano, se queda donde estás de verdad
  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    if (!yo) { if (marcaYo.current) { marcaYo.current.remove(); marcaYo.current = null; } return; }
    if (!marcaYo.current) marcaYo.current = L.marker([yo.lat, yo.lng], { icon: L.divIcon({ className: '', html: '<div class="mini-yo"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }), interactive: false, keyboard: false, zIndexOffset: 3000 }).addTo(m);
    else marcaYo.current.setLatLng([yo.lat, yo.lng]);
  }, [!!mapa.current, yo && yo.lat, yo && yo.lng]);

  function volverAMi() {
    setLibre(false);
    const m = mapa.current;
    if (m && centro) { ultimoCentro.current = [centro.lat, centro.lng]; centrarEn(m, [centro.lat, centro.lng], null, barraRef.current, rumboRef.current, true); }
  }

  useEffect(() => { etiquetasDerechas(mapa.current, capaNombres.current, rumbo); }, [Math.round(rumbo / 10), !!mapa.current]);

  // La distancia elegida manda: 2 cuadras muestra 2 cuadras a la redonda, 1 km muestra 1 km, etc.
  useEffect(() => {
    const g = capaRadio.current;
    if (!g) return;
    g.clearLayers();
    if (destino || !centro) return;
    L.circle([centro.lat, centro.lng], { radius: radio, color: '#1D4ED8', weight: 1.5, opacity: 0.5, dashArray: '6 6', fill: true, fillOpacity: 0.04, interactive: false }).addTo(g);
  }, [radio, !!mapa.current, !!destino, centro && Math.round(centro.lat * 11132), centro && Math.round(centro.lng * 9300)]);
  useEffect(() => {
    const m = mapa.current;
    if (!m || !centro || destino) return; // con ruta, el zoom lo pone la ruta
    const tam = m.getSize();
    // lo que se ve de la caja (mide 150% para girar); tú vas a 3/4: el radio cabe a los lados y hacia adelante
    const px = Math.min(tam.x / 1.5 / 2, (tam.y / 1.5) * (1 - ABAJO)) - 12;
    const mPorPx = radio / Math.max(px, 30);
    const z = Math.log2((156543.03 * Math.cos((centro.lat * Math.PI) / 180)) / mPorPx);
    const zoom = Math.max(9, Math.min(18, z));
    ultimoCentro.current = [centro.lat, centro.lng];
    // zoom in / zoom out suave hasta que se vea justo la distancia elegida
    const desde = m.getZoom() || 17;
    if (Math.abs(desde - zoom) < 0.05) { centrarEn(m, [centro.lat, centro.lng], zoom, 0, rumboRef.current); return; }
    const inicio = Date.now();
    const dura = Math.min(900, 250 + Math.abs(desde - zoom) * 120);
    let cuadro = 0;
    const paso = () => {
      const k = Math.min(1, (Date.now() - inicio) / dura);
      const suave = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      try { centrarEn(m, [centro.lat, centro.lng], desde + (zoom - desde) * suave, 0, rumboRef.current); } catch (e) { return; }
      if (k < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [radio, !!mapa.current, !!destino, !!centro]);

  // Con ruta el mapa crece un poco: Leaflet tiene que volver a medir
  useEffect(() => { const id = setTimeout(() => { try { mapa.current && mapa.current.invalidateSize(); } catch (e) { /* nada */ } }, 30); return () => clearTimeout(id); }, [!!destino, alto, barra]);

  // Tú siempre al centro: el mapa se mueve contigo (2 cuadras a cada lado)
  // Ruta de "Cómo llegar" también en el mapa del inicio
  useEffect(() => {
    const g = capaRuta.current;
    if (!g) return;
    g.clearLayers();
    if (!destino || !centro) { setRuta(null); encuadre.current = null; return; }
    let vivo = true;
    traerRuta(centro, destino).then((r) => {
      if (!vivo) return;
      setRuta(r);
      const puntos = r ? r.puntos.map((p) => [p.lat, p.lng]) : [[centro.lat, centro.lng], [destino.lat, destino.lng]];
      L.polyline(puntos, { color: '#111111', weight: 9, opacity: 0.85, lineCap: 'round', lineJoin: 'round' }).addTo(g);
      L.polyline(puntos, { color: '#E30A2F', weight: 5, lineCap: 'round', lineJoin: 'round', dashArray: r ? null : '8 10' }).addTo(g);
      // la primera vez, se aleja para mostrar la ruta completa (después te sigue con ese zoom)
      const clave = `${destino.lat},${destino.lng}`;
      if (encuadre.current !== clave && mapa.current) {
        encuadre.current = clave;
        try {
          const m = mapa.current;
          const tam = m.getSize();
          const radio = Math.min(tam.x / 1.5 / 2, (tam.y / 1.5 - barraRef.current) / 2) - 18;
          let zoom = 13;
          for (let z = 18; z >= 13; z--) {
            const yoPx = m.project([centro.lat, centro.lng], z);
            if (puntos.every((pt) => m.project(pt, z).distanceTo(yoPx) <= radio)) { zoom = z; break; }
          }
          if (!libreRef.current) centrarEn(m, [centro.lat, centro.lng], zoom, barraRef.current, rumboRef.current);
          ultimoCentro.current = [centro.lat, centro.lng];
        } catch (e) { /* nada */ }
      }
    });
    return () => { vivo = false; };
  }, [destino && destino.lat, destino && destino.lng, centro && Math.round(centro.lat * 3700), centro && Math.round(centro.lng * 3100), !!mapa.current]);
  useEffect(() => {
    const m = mapa.current;
    if (!m || !centro || libre) return; // plano libre: no te persigue hasta que toques "Volver a mí"
    // El GPS tiembla unos metros aunque estés quieto: solo recentramos si te moviste de verdad (> 6 m)
    const vista = `${destino ? 'ruta' : 'libre'}:${Math.round(rumbo / 5)}`;
    const u = ultimoCentro.current;
    if (u && vista === ultimaVista.current && L.latLng(u).distanceTo([centro.lat, centro.lng]) < 6) return;
    ultimoCentro.current = [centro.lat, centro.lng];
    ultimaVista.current = vista;
    centrarEn(m, [centro.lat, centro.lng], null, barraRef.current, rumbo); // mantiene el zoom que elegiste con los dedos
  }, [centro && centro.lat, centro && centro.lng, !!mapa.current, !!destino, Math.round(rumbo / 5), libre, barra]);

  useEffect(() => {
    const m = mapa.current;
    const g = capa.current;
    if (!m || !g || !m.hasLayer(g)) return;
    g.clearLayers();
    tiendas.forEach((t) => L.circleMarker([t.lat, t.lng], { radius: 4, color: '#FFFFFF', weight: 1.5, fillColor: '#8A8A8A', fillOpacity: 1 }).bindTooltip(t.nombre, { direction: 'top' }).addTo(g));
    lugares.forEach((lg) => L.marker([lg.lat, lg.lng], { icon: L.divIcon({ className: '', html: posterPinHtml(lg), ...tamPoster }), zIndexOffset: 900, title: lg.nombre }).on('click', () => alAbrirLugar(lg)).addTo(g));
    const dropDe = {};
    drops.forEach((d) => { if (!dropDe[d.local_id]) dropDe[d.local_id] = d; });
    const puntos = locales.map((l) => ({ l, p: l.punto }));
    drops.forEach((d) => { if (!locales.some((l) => l.id === d.local_id) && coords[d.local_id]) puntos.push({ l: { id: d.local_id, nombre: d.local_nombre, categoria: d.categoria }, p: coords[d.local_id] }); });
    const items = [];
    puntos.forEach(({ l, p }) => {
      const d = dropDe[l.id];
      const tintinea = !!(d && yo && Math.hypot((p.lat - yo.lat) * 111320, (p.lng - yo.lng) * 93000) <= 20);
      const mk = L.marker([p.lat, p.lng], { icon: L.divIcon({ className: '', html: laminaPinHtml(l, d, tintinea), ...tamLamina(d) }), zIndexOffset: d ? (tintinea ? 900 : 500) : 0 })
        .on('click', () => (d ? alAbrir(d) : alVerMapa())).addTo(g);
      items.push({ marker: mk, latlng: L.latLng(p.lat, p.lng) });
    });
    return separarPines(mapa.current, items, separarPuntos);
  }, [drops, coords, locales, tiendas, lugares, !!mapa.current, yo && Math.round(yo.lat * 11132), yo && Math.round(yo.lng * 9300)]);

  return (
    <View style={{ marginHorizontal: 16, marginTop: 12, height: destino ? alto + barra : alto, borderRadius: R(20), overflow: 'hidden', borderWidth: 1, borderColor: C.borde, backgroundColor: ESTILO === 'moderno' ? '#FFFFFF' : '#FFF3B0' }}>
      <div ref={caja} style={{ position: 'absolute', left: '-25%', top: '-25%', width: '150%', height: '150%', transform: `rotate(${-rumbo}deg)`, transition: 'transform .3s ease-out', '--contra': `${rumbo}deg` }} />
      <Pressable onPress={alternarBrujula} accessibilityRole="switch" accessibilityState={{ checked: brujula }} accessibilityLabel={t('Brújula: girar el mapa con el teléfono', 'Compass: rotate the map')}
        style={{ position: 'absolute', left: 10, bottom: destino ? barra + 10 : 10, height: 34, paddingHorizontal: 12, borderRadius: 16, backgroundColor: brujula ? C.amarillo : C.papel, borderWidth: 1, borderColor: C.borde, flexDirection: 'row', alignItems: 'center', gap: 6, zIndex: 500 }}>
        <Text style={{ fontSize: 14, transform: [{ rotate: `${-rumbo}deg` }] }}>🧭</Text>
        {destino && !avisoBrujula ? null : <Text style={{ fontFamily: F.negrita, fontSize: 12 }}>{avisoBrujula || (brujula ? t('Brújula activa', 'Compass on') : t('Brújula', 'Compass'))}</Text>}
      </Pressable>
      {destino && libre ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: 10, alignItems: 'center', zIndex: 600 }}>
          <Pressable onPress={volverAMi} accessibilityRole="button" accessibilityLabel={t('Volver a mi ubicación', 'Back to me')}
            style={{ height: 36, paddingHorizontal: 14, borderRadius: 16, backgroundColor: C.negro, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.negrita, fontSize: 13, color: '#FFFFFF' }}>📍 {t('Volver a mí', 'Back to me')}</Text>
          </Pressable>
        </View>
      ) : null}
      {destino ? null : <View style={{ position: 'absolute', left: 10, top: 10, backgroundColor: C.papel, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: C.borde, zIndex: 500 }}>
        <Text style={{ fontFamily: F.negrita, fontSize: 12 }}>{yo ? (yo.precision > 80 ? t(`Ubicación aproximada (±${yo.precision} m)`, `Approx. location (±${yo.precision} m)`) : t(`Tú · ${textoRadio}${yo.precision ? ` · ±${yo.precision} m` : ''}`, `You · ${textoRadio}`)) : visitando ? t(`Mirando ${visitando}`, `Viewing ${visitando}`) : t('Activa tu ubicación', 'Turn on location')}</Text>
      </View>}
      {destino ? <BarraRuta destino={destino} ruta={ruta} yo={centro} alCerrar={alCerrarRuta} alExterno={() => caminar(destino)} pie={14} redondeo={0} alAltura={(h) => h > 40 && Math.abs(h - barra) > 2 && setBarra(h)} /> : null}
      <Pressable onPress={alVerMapa} accessibilityRole="button" accessibilityLabel={t('Abrir mapa', 'Open map')}
        style={{ position: 'absolute', right: 10, bottom: destino ? barra + 10 : 10, backgroundColor: C.negro, borderRadius: 16, paddingHorizontal: 14, height: 34, justifyContent: 'center', zIndex: 500 }}>
        <Text style={{ fontFamily: F.negrita, fontSize: 12, color: '#FFFFFF' }}>{t('Ver mapa →', 'Map →')}</Text>
      </Pressable>
    </View>
  );
}
