import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, Image, PanResponder, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { supabase } from './supabase';
import { C, F, R, letrista, precio, textoCategoria } from './tema';
import { ArteLocal } from './arteLocal';
import { useIdioma } from './idioma';
import { PosterLugar } from './Poster';
import { useRumbo, pedirPermisoRumbo } from './rumbo';

// Locales ubicados en los pisos de un patio o mall
function useLocalesDelLugar(lugar) {
  const [locales, setLocales] = useState([]);
  const ids = (lugar && lugar.pisos || []).map((p) => p.id);
  useEffect(() => {
    if (!ids.length) { setLocales([]); return; }
    supabase.from('locales').select('id, nombre, categoria, producto_estrella, piso_id, plano_x, plano_y, logo_url')
      .in('piso_id', ids).eq('activo', true)
      .then(({ data }) => setLocales(data || []));
  }, [ids.join(',')]);
  return locales;
}
function useTiendasDelLugar(lugar) {
  const [tiendas, setTiendas] = useState([]);
  useEffect(() => {
    if (!lugar || !lugar.id) return;
    supabase.from('tiendas_osm').select('osm_id, nombre, piso_id, plano_x, plano_y').eq('lugar_id', lugar.id).is('local_id', null).eq('oculta', false)
      .then(({ data, error }) => { if (!error) setTiendas(data || []); });
  }, [lugar && lugar.id]);
  return tiendas;
}

const TIPO = { patio: 'PATIO', mall: 'MALL' };

// El plano de un piso con las láminas encima. compacto = tarjeta del inicio.
export function PlanoLugar({ lugar, drops = [], alAbrir = () => {}, compacto = false, alVerTodo, reservado = 360 }) {
  const { t } = useIdioma();
  const pisos = lugar.pisos || [];
  const [pisoId, setPisoId] = useState(pisos[0] && pisos[0].id);
  const piso = pisos.find((p) => p.id === pisoId) || pisos[0];
  const locales = useLocalesDelLugar(lugar);
  const tiendas = useTiendasDelLugar(lugar);
  const grises = tiendas.filter((x) => piso && x.piso_id === piso.id && x.plano_x != null);
  const [tocada, setTocada] = useState(null);
  const conNombres = !compacto && grises.length <= 20;
  const [ancho, setAncho] = useState(0);
  const dropDe = useMemo(() => { const m = {}; drops.forEach((d) => { if (!m[d.local_id]) m[d.local_id] = d; }); return m; }, [drops]);
  const aca = locales.filter((l) => piso && l.piso_id === piso.id && l.plano_x != null);
  const conDrop = aca.filter((l) => dropDe[l.id]);
  const alto = ancho && piso ? ancho / (piso.proporcion || 1.4) : 0;
  const lam = compacto ? 30 : 44;
  // Vista libre: arrastrar, pellizcar (o rueda del mouse) y botones. Las láminas mantienen su tamaño.
  // el plano completo cabe en la ventana (si es vertical, se achica a lo ancho)
  // lo que queda libre entre el encabezado, el álbum chico y la barra de abajo
  const maxAlto = compacto ? 260 : Math.max(280, Math.round(Dimensions.get('window').height - reservado - (pisos.length > 1 ? 46 : 0)));
  const ch = alto ? Math.min(alto, maxAlto) : 0;
  const cw = alto ? (ch === alto ? ancho : ch * (piso.proporcion || 1.4)) : 0;
  const altoVista = compacto ? ch : Math.max(ch, Math.min(380, maxAlto));
  const [vista, setVista] = useState({ s: 1, x: 0, y: 0 });
  const v = useRef(vista); v.current = vista;
  const medidas = useRef({ ancho: 0, alto: 0, altoVista: 0, cw: 0 }); medidas.current = { ancho, alto: ch, altoVista, cw };
  const limitar = (s, x, y) => {
    const m = medidas.current;
    const s2 = Math.min(6, Math.max(1, s));
    const lx = Math.max(0, (m.cw * s2 - m.ancho) / 2) + 60, ly = Math.max(0, (m.alto * s2 - m.altoVista) / 2) + 60;
    return { s: s2, x: Math.min(lx, Math.max(-lx, x)), y: Math.min(ly, Math.max(-ly, y)) };
  };
  const mover = (s, x, y) => setVista(limitar(s, x, y));
  const dist = (e) => { const t = e.nativeEvent.touches || []; return t.length >= 2 ? Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY) : 0; };
  const inicio = useRef(null);
  const gesto = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponderCapture: (e) => (e.nativeEvent.touches || []).length >= 2,
    onMoveShouldSetPanResponderCapture: (e, g) => (e.nativeEvent.touches || []).length >= 2 || Math.abs(g.dx) + Math.abs(g.dy) > 6,
    onPanResponderGrant: (e) => { inicio.current = { ...v.current, d: dist(e) }; },
    onPanResponderMove: (e, g) => {
      const i = inicio.current; if (!i) return;
      const d = dist(e);
      if (d && !i.d) { inicio.current = { ...v.current, d, dx: g.dx, dy: g.dy }; return; }
      const s = d && i.d ? i.s * (d / i.d) : i.s;
      mover(s, i.x + g.dx - (i.dx || 0), i.y + g.dy - (i.dy || 0));
    },
    onPanResponderRelease: () => { inicio.current = null; },
    onPanResponderTerminationRequest: () => false,
  }), []);
  // rueda del mouse en el computador
  const caja = useRef(null);
  useEffect(() => {
    if (compacto || Platform.OS !== 'web' || !caja.current || !caja.current.addEventListener) return;
    const el = caja.current;
    const rueda = (ev) => { ev.preventDefault(); const c = v.current; mover(c.s * (ev.deltaY < 0 ? 1.15 : 1 / 1.15), c.x, c.y); };
    el.addEventListener('wheel', rueda, { passive: false });
    return () => el.removeEventListener('wheel', rueda);
  }, [compacto, ancho]);
  useEffect(() => { setVista({ s: 1, x: 0, y: 0 }); }, [pisoId]);
  const [brujula, setBrujula] = useState(false);
  const rumbo = useRumbo(brujula && !compacto);
  const k = 1 / vista.s;
  const derecho = { transform: [{ scale: k }, { rotate: `${rumbo}deg` }] }; // las láminas no crecen ni se dan vuelta
  const boton = { width: 40, height: 40, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: C.negro, alignItems: 'center', justifyContent: 'center' };

  return (
    <View style={{ gap: 10 }}>
      {pisos.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {pisos.map((p) => {
            const on = piso && p.id === piso.id;
            return (
              <Pressable key={p.id} onPress={() => setPisoId(p.id)} accessibilityRole="tab" accessibilityState={{ selected: on }}
                style={{ minHeight: 36, paddingHorizontal: 14, borderRadius: R(16), borderWidth: 1.5, borderColor: on ? C.negro : C.borde, backgroundColor: on ? C.negro : C.papel, justifyContent: 'center' }}>
                <Text style={{ fontFamily: F.negrita, fontSize: 13, color: on ? C.amarillo : C.negro }}>{p.nombre}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      <View ref={caja} onLayout={(e) => setAncho(e.nativeEvent.layout.width)} {...(compacto ? {} : gesto.panHandlers)}
        style={{ width: '100%', height: altoVista || 220, borderRadius: R(18), overflow: 'hidden', borderWidth: 1, borderColor: C.borde, backgroundColor: '#FFF3B0', ...(compacto ? {} : { touchAction: 'none', cursor: 'grab' }) }}>
        <View style={{ position: 'absolute', left: (ancho - (cw || ancho)) / 2, top: ((altoVista || 220) - (ch || 220)) / 2, width: cw || ancho, height: ch || 220,
          transform: [{ translateX: vista.x }, { translateY: vista.y }, { scale: vista.s }, { rotate: `${-rumbo}deg` }] }}>
        {piso && !piso.plano_url && grises.length ? (
          <View pointerEvents="none" style={{ position: 'absolute', left: 6, bottom: 4 }}>
            <Text style={{ fontFamily: F.media, fontSize: 9, color: '#777' }}>{t('Tiendas: © OpenStreetMap', 'Shops: © OpenStreetMap')}</Text>
          </View>
        ) : null}
        {piso && piso.plano_url ? (
          <Image source={{ uri: piso.plano_url }} resizeMode="stretch" style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' }} accessibilityLabel={t(`Plano de ${lugar.nombre}`, `Map of ${lugar.nombre}`)} />
        ) : (
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
            {grises.length ? null : <Text style={{ fontFamily: F.media, fontSize: 13, color: C.gris }}>{t('Plano en preparación', 'Map coming soon')}</Text>}
          </View>
        )}
        {alto ? grises.map((x) => (
          <Pressable key={x.osm_id} onPress={() => setTocada(tocada && tocada.osm_id === x.osm_id ? null : x)} hitSlop={8} accessibilityLabel={x.nombre}
            style={{ position: 'absolute', left: x.plano_x * cw - 4, top: x.plano_y * ch - 4, flexDirection: 'row', alignItems: 'center', gap: 3, ...derecho }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: tocada && tocada.osm_id === x.osm_id ? C.negro : '#9A9A9A', borderWidth: 1, borderColor: '#FFFFFF' }} />
            {conNombres || vista.s >= 2 ? <Text numberOfLines={1} style={{ fontFamily: F.media, fontSize: 8, color: '#666', maxWidth: 70 }}>{x.nombre}</Text> : null}
          </Pressable>
        )) : null}
        {tocada && alto ? (
          <View pointerEvents="none" style={{ position: 'absolute', left: tocada.plano_x * cw - 70, top: tocada.plano_y * ch - 44, width: 140, backgroundColor: C.negro, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 5, zIndex: 5, ...derecho }}>
            <Text numberOfLines={2} style={{ fontFamily: F.negrita, fontSize: 11, color: '#FFFFFF' }}>{tocada.nombre}</Text>
            <Text style={{ fontFamily: F.media, fontSize: 9, color: '#CCCCCC' }}>{t('Aún no está en Dropper', 'Not on Dropper yet')}</Text>
          </View>
        ) : null}
        {alto ? aca.map((l) => {
          const d = dropDe[l.id];
          const caja_ = lam + 12, altoCaja = lam + (d ? 46 : 30);
          return (
            <Pressable key={l.id} onPress={() => (d ? alAbrir(d) : null)} accessibilityLabel={`${l.nombre}${d ? ' · drop' : ''}`}
              style={{ position: 'absolute', left: l.plano_x * cw - caja_ / 2, top: l.plano_y * ch - altoCaja / 2, width: caja_, alignItems: 'center', zIndex: d ? 3 : 2, ...derecho }}>
              {d ? (
                <View style={{ backgroundColor: C.amarillo, borderWidth: 1.5, borderColor: C.negro, paddingHorizontal: 5, paddingVertical: 1, marginBottom: 2 }}>
                  <Text style={{ fontFamily: F.negrita, fontSize: 10 }}>{d.tipo === 'sorpresa' ? '¿?' : (precio(d.precio) || 'DROP')}</Text>
                </View>
              ) : null}
              <View style={{ backgroundColor: '#FFFFFF', padding: 2, borderWidth: 2, borderColor: C.negro, shadowColor: C.negro, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 3 }}>
                <ArteLocal id={l.id} categoria={l.categoria} pista={l.nombre} ancho={lam} alto={lam} borde={false} imagen={l.logo_url} />
              </View>
              <Text numberOfLines={1} style={{ fontFamily: F.negrita, fontSize: 9, maxWidth: lam + 30, marginTop: 2, backgroundColor: 'rgba(255,255,255,0.85)', paddingHorizontal: 3 }}>{l.nombre}</Text>
            </Pressable>
          );
        }) : null}
        </View>
        {!compacto && alto ? (
          <View style={{ position: 'absolute', right: 8, top: 8, gap: 6 }}>
            <Pressable onPress={() => mover(vista.s * 1.5, vista.x * 1.5, vista.y * 1.5)} accessibilityRole="button" accessibilityLabel={t('Acercar', 'Zoom in')} style={boton}>
              <Text style={{ fontFamily: F.negrita, fontSize: 20 }}>+</Text>
            </Pressable>
            <Pressable onPress={() => mover(vista.s / 1.5, vista.x / 1.5, vista.y / 1.5)} accessibilityRole="button" accessibilityLabel={t('Alejar', 'Zoom out')} style={{ ...boton, opacity: vista.s > 1 ? 1 : 0.4 }}>
              <Text style={{ fontFamily: F.negrita, fontSize: 20 }}>−</Text>
            </Pressable>
            <Pressable onPress={() => setVista({ s: 1, x: 0, y: 0 })} accessibilityRole="button" accessibilityLabel={t('Ver el plano completo', 'Show the whole map')} style={boton}>
              <Text style={{ fontFamily: F.negrita, fontSize: 16 }}>⤢</Text>
            </Pressable>
            <Pressable onPress={async () => { if (brujula) setBrujula(false); else if (await pedirPermisoRumbo()) setBrujula(true); }} accessibilityRole="switch" accessibilityState={{ checked: brujula }} accessibilityLabel={t('Brújula', 'Compass')}
              style={{ ...boton, backgroundColor: brujula ? C.amarillo : '#FFFFFF' }}>
              <Text style={{ fontSize: 17, transform: [{ rotate: `${-rumbo}deg` }] }}>🧭</Text>
            </Pressable>
          </View>
        ) : null}
        {!compacto && alto && vista.s === 1 && !vista.x && !vista.y ? (
          <View pointerEvents="none" style={{ position: 'absolute', left: 10, bottom: 10, backgroundColor: 'rgba(17,17,17,0.8)', paddingHorizontal: 10, paddingVertical: 5 }}>
            <Text style={{ fontFamily: F.negrita, fontSize: 11, color: '#FFFFFF' }}>{t('Arrastra y pellizca para moverte', 'Drag and pinch to explore')}</Text>
          </View>
        ) : null}
        {alVerTodo ? (
          <Pressable onPress={alVerTodo} accessibilityRole="button"
            style={{ position: 'absolute', right: 10, bottom: 10, backgroundColor: C.negro, borderRadius: 16, paddingHorizontal: 14, height: 34, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.negrita, fontSize: 12, color: '#FFFFFF' }}>{t('Ver plano →', 'Open map →')}</Text>
          </Pressable>
        ) : null}
      </View>

      {!compacto ? (
        <View style={{ gap: 8 }}>
          <Text style={{ ...letrista, fontSize: 18 }}>{conDrop.length ? t(`${conDrop.length} con drop en este piso`, `${conDrop.length} with a drop on this floor`) : t('Sin drops en este piso ahora', 'No drops on this floor right now')}</Text>
          {aca.map((l) => {
            const d = dropDe[l.id];
            return (
              <Pressable key={l.id} onPress={() => (d ? alAbrir(d) : null)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.papel, borderRadius: R(14), borderWidth: 1, borderColor: C.borde, padding: 10 }}>
                <ArteLocal id={l.id} categoria={l.categoria} pista={l.nombre} ancho={40} alto={40} borde={false} imagen={l.logo_url} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: F.negrita, fontSize: 15 }} numberOfLines={1}>{l.nombre}</Text>
                  <Text style={{ fontFamily: F.media, fontSize: 12, color: C.gris }} numberOfLines={1}>{l.producto_estrella ? `★ ${l.producto_estrella}` : textoCategoria(l.categoria)}</Text>
                </View>
                {d ? <Text style={{ fontFamily: F.negrita, fontSize: 14, backgroundColor: C.amarillo, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, overflow: 'hidden' }}>{d.tipo === 'sorpresa' ? '¿?' : (precio(d.precio) || 'DROP')}</Text> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

// Las láminas que ya tienes de los locales de este lugar
function useMisLaminas(ids) {
  const [mias, setMias] = useState({});
  useEffect(() => {
    if (!ids.length) { setMias({}); return; }
    let vivo = true;
    supabase.auth.getSession().then(({ data }) => {
      const uid = data && data.session && data.session.user && data.session.user.id;
      if (!uid) return;
      supabase.from('laminas').select('local_id').eq('usuario_id', uid).in('local_id', ids)
        .then(({ data: d }) => { if (vivo) { const m = {}; (d || []).forEach((x) => { m[x.local_id] = true; }); setMias(m); } });
    });
    return () => { vivo = false; };
  }, [ids.join(',')]);
  return mias;
}

// Álbum chico del lugar: un anexo del álbum del barrio
function AlbumLugar({ lugar }) {
  const { t } = useIdioma();
  const locales = useLocalesDelLugar(lugar);
  const mias = useMisLaminas(locales.map((l) => l.id));
  const tengo = locales.filter((l) => mias[l.id]).length;
  const total = locales.length;
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: C.papel, borderWidth: 2, borderColor: C.negro, padding: 10,
      shadowColor: C.negro, shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }}>
      <PosterLugar lugar={lugar} ancho={62} />
      <View style={{ flex: 1, gap: 5 }}>
        <Text style={{ fontFamily: F.negrita, fontSize: 10, letterSpacing: 1.5 }}>{t('ÁLBUM DEL', 'ÁLBUM DEL')} {TIPO[lugar.tipo] || 'PATIO'} · {t('ANEXO DEL BARRIO', 'NEIGHBORHOOD EXTRA')}</Text>
        {total ? (
          <>
            <Text style={{ fontFamily: F.negrita, fontSize: 15 }}>{tengo} {t('de', 'of')} {total} {t('láminas', 'láminas')}</Text>
            <View style={{ height: 8, backgroundColor: '#E4E4E9', borderWidth: 1.5, borderColor: C.negro }}>
              <View style={{ width: `${(tengo / total) * 100}%`, height: '100%', backgroundColor: C.amarillo }} />
            </View>
            <View style={{ flexDirection: 'row', gap: 4, flexWrap: 'wrap' }}>
              {locales.slice(0, 9).map((l) => (
                <View key={l.id} style={{ borderWidth: 1.5, borderColor: C.negro, opacity: mias[l.id] ? 1 : 0.35 }}>
                  <ArteLocal id={l.id} categoria={l.categoria} pista={l.nombre} ancho={22} alto={22} borde={false} imagen={mias[l.id] ? l.logo_url : null} />
                </View>
              ))}
              {total > 9 ? <Text style={{ fontFamily: F.negrita, fontSize: 11, alignSelf: 'center' }}>+{total - 9}</Text> : null}
            </View>
          </>
        ) : (
          <Text style={{ fontFamily: F.media, fontSize: 13, color: C.gris }}>{t('Pronto vas a poder juntar las láminas de los locales de aquí.', 'Soon you can collect the láminas of the shops here.')}</Text>
        )}
      </View>
    </View>
  );
}

// Pantalla completa del patio o mall
export default function Plano({ lugar, drops, alAbrir, alCerrar }) {
  const { t } = useIdioma();
  const n = Number(lugar.locales || 0);
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
      <View style={{ backgroundColor: C.amarillo, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable onPress={alCerrar} accessibilityRole="button" accessibilityLabel={t('Volver', 'Back')}
          style={{ width: 44, height: 44, borderRadius: R(16), backgroundColor: C.papel, borderWidth: 2, borderColor: C.borde, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.negrita, fontSize: 20 }}>←</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.negrita, fontSize: 11, letterSpacing: 1.5 }}>{TIPO[lugar.tipo] || 'PATIO'} · {n} {n === 1 ? 'local' : 'locales'}</Text>
          <Text style={{ ...letrista, fontSize: 24 }} numberOfLines={1}>{lugar.nombre}</Text>
        </View>
      </View>
      <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 12 }}>
        <PlanoLugar lugar={lugar} drops={drops} alAbrir={alAbrir} reservado={230} />
        <AlbumLugar lugar={lugar} />
      </View>
    </ScrollView>
  );
}

// Para el mapa: la tarjeta del lugar en HTML (web)
export function lugarHtml(g) {
  const esc = (x) => String(x || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const n = Number(g.locales || 0);
  return `<div class="lugar-pin"><div class="lugar-carta"><i>${TIPO[g.tipo] || 'PATIO'}</i><b>${esc(g.nombre)}</b><span>${n} ${n === 1 ? 'local' : 'locales'} · ver plano</span></div><div class="lugar-punta"></div></div>`;
}
