import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { supabase, leerPunto } from './supabase';
import { C, F, R, precio, textoCategoria, tieneCategoria } from './tema';
import { useIdioma } from './idioma';
import { ArteLocal } from './arteLocal';
import Svg, { Path } from 'react-native-svg';
import { estadoHorario, semana } from './horario';
import Pie from './Pie';
import { barrioDe, metros } from './barrios';

// Pestaña "Locales": los locales del barrio con sus reseñas verificadas (solo opina quien canjeó).
// El barrio se elige solo por tu ubicación, pero puedes cambiarlo para ver otro y llegar.

const aPie = (m) => Math.max(1, Math.round(m / 80)); // ~80 m por minuto caminando
const textoMetros = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);

function Estrellas({ valor, tam = 13 }) {
  const llenas = Math.round(valor || 0);
  return (
    <Text style={{ fontSize: tam, color: '#C99700' }} accessibilityLabel={`${valor || 0} de 5`}>
      {'★'.repeat(llenas)}<Text style={{ color: '#D6D6DC' }}>{'★'.repeat(5 - llenas)}</Text>
    </Text>
  );
}

function useLocalesConNotas() {
  const [locales, setLocales] = useState([]);
  const [notas, setNotas] = useState({});
  useEffect(() => {
    supabase.from('locales').select('id, nombre, categoria, categorias, ubicacion, logo_url, direccion, barrio_id, piso_id')
      .eq('activo', true).eq('aprobado', true)
      .then(({ data }) => setLocales((data || []).map((l) => ({ ...l, punto: leerPunto(l.ubicacion) })).filter((l) => l.punto)));
    supabase.from('calificaciones').select('local_id, promedio, cantidad')
      .then(({ data }) => { const n = {}; (data || []).forEach((r) => { n[r.local_id] = { promedio: Number(r.promedio), cantidad: Number(r.cantidad) }; }); setNotas(n); });
  }, []);
  return { locales, notas };
}

export default function Locales({ usuario, pos, drops = [], barrios = [], lugares = [], alAbrir, alComoLlegar, alAbrirLugar, seguidos = null, alSeguir = null }) {
  const { t, cuad } = useIdioma();
  const { locales, notas } = useLocalesConNotas();
  const auto = barrioDe(pos, barrios).barrio;
  const [barrioId, setBarrioId] = useState(null);
  const elegido = barrios.find((b) => b.id === (barrioId || (auto && auto.id))) || auto;
  const [buscar, setBuscar] = useState('');
  const [orden, setOrden] = useState('nota');
  const [abierto, setAbierto] = useState(null);
  const conPos = pos && !pos.aprox;

  const dropDe = useMemo(() => { const m = {}; drops.forEach((d) => { if (!m[d.local_id]) m[d.local_id] = d; }); return m; }, [drops]);
  // Nota "justa": con pocas reseñas no sube primero (se acerca al promedio general)
  const nota = (id) => { const n = notas[id]; return n ? (n.promedio * n.cantidad + 4 * 5) / (n.cantidad + 5) : 0; };
  const distancia = (l) => (conPos ? metros(pos, l.punto) : null);

  const lista = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    let ls = locales.filter((l) => (q ? l.nombre.toLowerCase().includes(q) : !elegido || l.barrio_id === elegido.id));
    if (orden === 'drop') ls = ls.filter((l) => dropDe[l.id]);
    return ls.slice().sort((a, b) => (orden === 'cerca' && conPos ? distancia(a) - distancia(b) : nota(b.id) - nota(a.id) || a.nombre.localeCompare(b.nombre)));
  }, [locales, notas, elegido && elegido.id, buscar, orden, dropDe, conPos && Math.round(pos.lat * 1000), conPos && Math.round(pos.lng * 1000)]);
  const lugaresBarrio = lugares.filter((g) => !buscar.trim() && elegido && g.barrio_id === elegido.id);
  const promos = drops.filter((d) => !d.lejos_marca).slice().sort((a, b) => (a.cuadras || 0) - (b.cuadras || 0)).slice(0, 3);

  if (abierto) {
    const l = locales.find((x) => x.id === abierto);
    if (l) return <Ficha local={l} usuario={usuario} nota={notas[l.id]} drop={dropDe[l.id]} metrosA={distancia(l)} lugares={lugares} t={t} alVolver={() => setAbierto(null)} alAbrir={alAbrir} alComoLlegar={alComoLlegar} alAbrirLugar={alAbrirLugar} seguidos={seguidos} alSeguir={alSeguir} />;
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 110 }} keyboardShouldPersistTaps="handled">
      <View style={{ backgroundColor: C.amarillo, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 16, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, gap: 10 }}>
        <Text style={{ fontFamily: F.negrita, fontSize: 26, letterSpacing: -0.8 }}>{t('Locales', 'Places')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {barrios.map((b) => {
            const activo = elegido && b.id === elegido.id;
            return (
              <Pressable key={b.id} onPress={() => { setBarrioId(b.id); setBuscar(''); }} accessibilityRole="button" accessibilityState={{ selected: !!activo }}
                style={{ height: 34, paddingHorizontal: 12, borderRadius: 14, backgroundColor: activo ? C.negro : '#FFFFFF', justifyContent: 'center' }}>
                <Text style={{ fontFamily: F.negrita, fontSize: 12, color: activo ? C.amarillo : C.negro }}>{auto && b.id === auto.id ? '📍 ' : ''}{b.nombre}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <TextInput value={buscar} onChangeText={setBuscar} placeholder={t('Busca un local', 'Search a place')} placeholderTextColor="#777777"
          style={{ height: 40, borderRadius: 14, backgroundColor: '#FFFFFF', paddingHorizontal: 14, fontFamily: F.media, fontSize: 14, color: C.negro }} />
      </View>

      {promos.length ? (
        <>
          <Text style={{ fontFamily: F.negrita, fontSize: 17, paddingHorizontal: 18, paddingTop: 16 }}>{t('Drops cerca de ti', 'Drops near you')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 16, paddingTop: 8 }}>
            {promos.map((d) => (
              <Pressable key={d.drop_id} onPress={() => alAbrir(d)} accessibilityRole="button"
                style={{ width: 150, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: C.borde, borderRadius: 16, padding: 10, gap: 3 }}>
                <Text style={{ fontFamily: F.negrita, fontSize: 10, letterSpacing: 0.6, color: C.rojoTexto }}>{cuad(d.cuadras).toUpperCase()}</Text>
                <Text style={{ fontFamily: F.negrita, fontSize: 14 }} numberOfLines={1}>{d.local_nombre}</Text>
                <View style={{ alignSelf: 'flex-start', backgroundColor: C.amarillo, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}>
                  <Text style={{ fontFamily: F.negrita, fontSize: 13 }}>{d.tipo === 'sorpresa' ? '¿?' : precio(d.precio) || 'DROP'}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 16, paddingTop: 18 }}>
        {[['nota', t('Mejor evaluados', 'Top rated')], ['drop', t('Con drop ahora', 'Live drop')], ...(conPos ? [['cerca', t('Cerca', 'Nearby')]] : [])].map(([id, texto]) => (
          <Pressable key={id} onPress={() => setOrden(id)} accessibilityRole="button" accessibilityState={{ selected: orden === id }}
            style={{ height: 34, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: C.negro, backgroundColor: orden === id ? C.negro : '#FFFFFF', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.negrita, fontSize: 12, color: orden === id ? '#FFFFFF' : C.negro }}>{texto}</Text>
          </Pressable>
        ))}
      </View>

      <View style={{ paddingHorizontal: 14, paddingTop: 12, gap: 8 }}>
        {lugaresBarrio.map((g) => (
          <Pressable key={g.id} onPress={() => alAbrirLugar(g)} accessibilityRole="button"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: C.borde, borderRadius: 18, padding: 10 }}>
            <View style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: C.negro, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.negrita, fontSize: 18, color: C.amarillo }}>▦</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.negrita, fontSize: 15 }}>{g.nombre}</Text>
              <Text style={{ fontFamily: F.media, fontSize: 12, color: C.gris }}>{g.tipo === 'mall' ? 'Mall' : 'Patio'} · {g.locales} {t('locales', 'places')}{conPos ? ` · ${textoMetros(metros(pos, g))}` : ''}</Text>
            </View>
            <View style={{ borderWidth: 1, borderColor: C.negro, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 }}>
              <Text style={{ fontFamily: F.negrita, fontSize: 11 }}>{t('Ver plano', 'Floor plan')}</Text>
            </View>
          </Pressable>
        ))}
        {lista.length === 0 ? (
          <Text style={{ fontFamily: F.media, fontSize: 14, color: C.gris, paddingHorizontal: 4, paddingTop: 8 }}>
            {orden === 'drop' ? t('Ningún local de aquí tiene un drop ahora.', 'No live drops here right now.') : t('Todavía no hay locales aquí.', 'No places here yet.')}
          </Text>
        ) : null}
        {lista.map((l) => {
          const n = notas[l.id];
          const d = dropDe[l.id];
          const m = distancia(l);
          return (
            <Pressable key={l.id} onPress={() => setAbierto(l.id)} accessibilityRole="button" accessibilityLabel={l.nombre}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: C.borde, borderRadius: 18, padding: 10 }}>
              <View style={{ width: 48, height: 48, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: C.crema }}>
                <ArteLocal id={l.id} categoria={l.categoria} pista={l.nombre} ancho={48} alto={48} borde={false} imagen={l.logo_url} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={{ fontFamily: F.negrita, fontSize: 15 }} numberOfLines={1}>{l.nombre}</Text>
                <Text style={{ fontFamily: F.media, fontSize: 12, color: C.gris }} numberOfLines={1}>
                  {n ? <><Estrellas valor={n.promedio} tam={12} /> {String(n.promedio).replace('.', ',')} ({n.cantidad}) · </> : `${t('Sin reseñas', 'No reviews')} · `}
                  {textoCategoria(l.categoria)}{m != null ? ` · ${textoMetros(m)}` : ''}
                </Text>
              </View>
              {d ? <View style={{ backgroundColor: C.rojo, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 }}><Text style={{ fontFamily: F.negrita, fontSize: 10, color: '#FFFFFF' }}>DROP</Text></View> : null}
            </Pressable>
          );
        })}
      </View>
      <Pie />
    </ScrollView>
  );
}

// Ficha de un local abierta desde otra pantalla (ej. tocando su lámina en el Mapa)
export function FichaLocal({ localId, usuario, pos, drops = [], lugares = [], alVolver, alAbrir, alComoLlegar, alAbrirLugar, seguidos = null, alSeguir = null }) {
  const { t } = useIdioma();
  const [l, setL] = useState(null);
  const [nota, setNota] = useState(null);
  useEffect(() => {
    supabase.from('locales').select('id, nombre, categoria, categorias, ubicacion, logo_url, direccion, barrio_id, piso_id').eq('id', localId).maybeSingle()
      .then(({ data }) => { if (data) setL({ ...data, punto: leerPunto(data.ubicacion) }); });
    supabase.from('calificaciones').select('promedio, cantidad').eq('local_id', localId).maybeSingle()
      .then(({ data }) => setNota(data ? { promedio: Number(data.promedio), cantidad: Number(data.cantidad) } : null));
  }, [localId]);
  if (!l) return <View style={{ flex: 1 }} />;
  const drop = drops.find((d) => d.local_id === localId);
  const m = pos && !pos.aprox && l.punto ? metros(pos, l.punto) : null;
  return <Ficha local={l} usuario={usuario} nota={nota} drop={drop} metrosA={m} lugares={lugares} t={t} alVolver={alVolver} alAbrir={alAbrir} alComoLlegar={alComoLlegar} alAbrirLugar={alAbrirLugar} seguidos={seguidos} alSeguir={alSeguir} />;
}

function Ficha({ local: l, usuario, nota, drop, metrosA, lugares, t, alVolver, alAbrir, alComoLlegar, alAbrirLugar, seguidos = null, alSeguir = null }) {
  const sigo = !!(seguidos && seguidos.has(l.id));
  // Horario (opcional, SQL 041): se pide aparte para que nada falle si la columna aún no existe
  const [horario, setHorario] = useState(null);
  const [verSemana, setVerSemana] = useState(false);
  useEffect(() => {
    setHorario(null); setVerSemana(false);
    supabase.from('locales').select('horario').eq('id', l.id).maybeSingle().then(({ data, error }) => { if (!error && data) setHorario(data.horario || null); });
  }, [l.id]);
  const estadoH = estadoHorario(horario);
  const [resenas, setResenas] = useState(null);
  const [puedo, setPuedo] = useState(false);
  const [mias, setMias] = useState(0);
  const [texto, setTexto] = useState('');
  const [estado, setEstado] = useState('');
  const cargar = () => supabase.from('resenas').select('id, usuario_id, estrellas, texto, respuesta, creado_at').eq('local_id', l.id).eq('oculta', false).order('creado_at', { ascending: false }).limit(20)
    .then(({ data }) => {
      setResenas(data || []);
      const mia = (data || []).find((r) => r.usuario_id === usuario.id);
      if (mia) { setMias(mia.estrellas); setTexto(mia.texto || ''); }
    });
  useEffect(() => {
    cargar();
    supabase.from('laminas').select('local_id').eq('usuario_id', usuario.id).eq('local_id', l.id).limit(1).then(({ data }) => setPuedo(!!(data && data.length)));
  }, [l.id]);
  const lugar = l.piso_id ? lugares.find((g) => (g.pisos || []).some((p) => p.id === l.piso_id)) : null;

  async function guardar() {
    if (!mias) { setEstado(t('Elige las estrellas primero.', 'Pick the stars first.')); return; }
    setEstado(t('Guardando…', 'Saving…'));
    const { error } = await supabase.rpc('resenar', { p_local: l.id, p_estrellas: mias, p_texto: texto.trim() || null });
    if (error) { setEstado(error.message); return; }
    setEstado(t('¡Gracias! Le llega al local.', 'Thanks! The place will see it.'));
    cargar();
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 110 }} keyboardShouldPersistTaps="handled">
      {/* Parte amarilla: nombre, nota y dirección */}
      <View style={{ backgroundColor: C.amarillo, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 20, gap: 4 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <Pressable onPress={alVolver} accessibilityRole="button" accessibilityLabel={t('Volver', 'Back')}
            style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.negrita, fontSize: 18 }}>←</Text>
          </Pressable>
          {/* Corazón: seguir el local (te avisamos de sus drops y aparece en "De locales que sigues") */}
          {alSeguir ? (
            <Pressable onPress={() => alSeguir(l.id)} accessibilityRole="switch" accessibilityState={{ checked: sigo }} hitSlop={6}
              accessibilityLabel={sigo ? t(`Dejar de seguir a ${l.nombre}`, `Unfollow ${l.nombre}`) : t(`Seguir a ${l.nombre}`, `Follow ${l.nombre}`)}
              style={{ height: 40, paddingHorizontal: 14, borderRadius: 14, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Svg width={20} height={20} viewBox="0 0 24 24"><Path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.5c2.1 0 3.6 1.2 5.4 3.2 1.8-2 3.3-3.2 5.4-3.2 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21z" fill={sigo ? C.rojo : 'none'} stroke={C.negro} strokeWidth={2} strokeLinejoin="round" /></Svg>
              <Text style={{ fontFamily: F.negrita, fontSize: 13 }}>{sigo ? t('Lo sigo', 'Following') : t('Seguir', 'Follow')}</Text>
            </Pressable>
          ) : null}
        </View>
        <Text style={{ fontFamily: F.negrita, fontSize: 30, lineHeight: 32, letterSpacing: -1 }}>{l.nombre}</Text>
        <Text style={{ fontFamily: F.media, fontSize: 14, color: C.negro }}>
          {nota ? <><Estrellas valor={nota.promedio} tam={14} /> {String(nota.promedio).replace('.', ',')} · {nota.cantidad} {t('reseñas', 'reviews')} · </> : ''}{textoCategoria(l.categoria)}
        </Text>
        {l.direccion ? <Text style={{ fontFamily: F.negrita, fontSize: 14, color: C.negro }}>📍 {l.direccion}</Text> : null}
        {estadoH ? (
          <Pressable onPress={() => setVerSemana(!verSemana)} accessibilityRole="button" accessibilityState={{ expanded: verSemana }} hitSlop={6}
            style={{ alignSelf: 'flex-start', marginTop: 6, minHeight: 32, paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: estadoH.abierto ? (estadoH.pronto ? '#E8A400' : '#1A9E4B') : C.rojo }} />
            <Text style={{ fontFamily: F.negrita, fontSize: 13 }}>{estadoH.texto}  {verSemana ? '▲' : '▼'}</Text>
          </Pressable>
        ) : null}
        {estadoH && verSemana ? (
          <View style={{ marginTop: 6, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 12, gap: 4 }}>
            {semana(horario).map((x) => (
              <View key={x.d} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: x.d === new Date().getDay() ? F.negrita : F.media, fontSize: 13 }}>{x.dia}</Text>
                <Text style={{ fontFamily: x.d === new Date().getDay() ? F.negrita : F.media, fontSize: 13, color: x.texto === 'Cerrado' ? C.gris : C.negro }}>{x.texto}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      <View style={{ paddingHorizontal: 18, paddingTop: 14, gap: 10 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: C.borde, borderRadius: 16, padding: 10 }}>
            <Text style={{ fontFamily: F.media, fontSize: 11, color: C.gris }}>{t('Estás a', 'You are')}</Text>
            <Text style={{ fontFamily: F.negrita, fontSize: 17 }}>{metrosA != null ? `${textoMetros(metrosA)} · ${aPie(metrosA)} min` : t('Activa tu ubicación', 'Turn on location')}</Text>
          </View>
          <Pressable onPress={() => alComoLlegar({ lat: l.punto.lat, lng: l.punto.lng, nombre: l.nombre })} accessibilityRole="button"
            style={{ flex: 1, backgroundColor: C.negro, borderRadius: 16, alignItems: 'center', justifyContent: 'center', minHeight: 56 }}>
            <Text style={{ fontFamily: F.negrita, fontSize: 15, color: '#FFFFFF' }}>🚶 {t('Cómo llegar', 'Directions')}</Text>
          </Pressable>
        </View>
        {drop ? (
          <Pressable onPress={() => alAbrir(drop)} accessibilityRole="button"
            style={{ backgroundColor: C.rojo, borderRadius: 16, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.negrita, fontSize: 10, letterSpacing: 0.6, color: '#FFFFFF' }}>{t('DROP AHORA', 'LIVE DROP')}{drop.quedan != null ? ` · ${t('QUEDAN', 'LEFT')} ${drop.quedan}` : ''}</Text>
              <Text style={{ fontFamily: F.negrita, fontSize: 15, color: '#FFFFFF' }} numberOfLines={2}>{drop.frase || drop.titulo}</Text>
            </View>
            <View style={{ backgroundColor: C.amarillo, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Text style={{ fontFamily: F.negrita, fontSize: 15 }}>{drop.tipo === 'sorpresa' ? '¿?' : precio(drop.precio) || 'DROP'}</Text>
            </View>
          </Pressable>
        ) : null}
        {lugar ? (
          <Pressable onPress={() => alAbrirLugar(lugar)} accessibilityRole="button"
            style={{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: C.negro, borderRadius: 16, padding: 12, flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ fontFamily: F.negrita, fontSize: 14, flex: 1 }}>{t(`Está en ${lugar.nombre}`, `Inside ${lugar.nombre}`)}</Text>
            <Text style={{ fontFamily: F.negrita, fontSize: 13 }}>{t('Ver plano →', 'Floor plan →')}</Text>
          </Pressable>
        ) : null}

        {puedo ? (
          <View style={{ backgroundColor: C.negro, borderRadius: 18, padding: 14, gap: 8 }}>
            <Text style={{ fontFamily: F.negrita, fontSize: 15, color: '#FFFFFF' }}>{mias && resenas && resenas.some((r) => r.usuario_id === usuario.id) ? t('Tu reseña', 'Your review') : t('Canjeaste aquí · ¿cómo te fue?', 'You redeemed here · how was it?')}</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable key={n} onPress={() => setMias(n)} accessibilityRole="button" accessibilityLabel={`${n} ${t('estrellas', 'stars')}`} hitSlop={6}>
                  <Text style={{ fontSize: 28, color: n <= mias ? C.amarillo : '#555555' }}>★</Text>
                </Pressable>
              ))}
            </View>
            <TextInput value={texto} onChangeText={(x) => setTexto(x.slice(0, 280))} placeholder={t('Algo corto (opcional)', 'Something short (optional)')} placeholderTextColor="#999999" multiline
              style={{ minHeight: 44, borderRadius: 12, backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 8, fontFamily: F.media, fontSize: 14, color: C.negro }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Pressable onPress={guardar} accessibilityRole="button" style={{ height: 40, paddingHorizontal: 16, borderRadius: 12, backgroundColor: C.amarillo, justifyContent: 'center' }}>
                <Text style={{ fontFamily: F.negrita, fontSize: 14 }}>{t('Publicar', 'Post')}</Text>
              </Pressable>
              {estado ? <Text style={{ fontFamily: F.media, fontSize: 12, color: '#E6E6E6', flex: 1 }}>{estado}</Text> : null}
            </View>
          </View>
        ) : null}

        <Text style={{ fontFamily: F.negrita, fontSize: 18, paddingTop: 6 }}>{t('Lo que dicen', 'What people say')}</Text>
        {resenas && resenas.length === 0 ? (
          <Text style={{ fontFamily: F.media, fontSize: 13, color: C.gris }}>{t('Todavía no hay reseñas. Las dejan solo quienes canjearon un drop aquí.', 'No reviews yet. Only people who redeemed here can review.')}</Text>
        ) : null}
        {(resenas || []).map((r) => (
          <View key={r.id} style={{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: C.borde, borderRadius: 16, padding: 12, gap: 4 }}>
            <Text style={{ fontFamily: F.media, fontSize: 12, color: C.gris }}><Estrellas valor={r.estrellas} tam={12} />  <Text style={{ color: C.azul }}>✓ {t('Canjeó', 'Redeemed')}</Text> · {new Date(r.creado_at).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })}</Text>
            {r.texto ? <Text style={{ fontFamily: F.media, fontSize: 14, lineHeight: 19 }}>{r.texto}</Text> : null}
            {r.respuesta ? (
              <View style={{ backgroundColor: C.crema, borderRadius: 10, padding: 8 }}>
                <Text style={{ fontFamily: F.media, fontSize: 12 }}><Text style={{ fontFamily: F.negrita }}>{t('El local', 'The place')}: </Text>{r.respuesta}</Text>
              </View>
            ) : null}
          </View>
        ))}
      </View>
      {/* La lámina del local, grande, después de lo que dicen */}
      <View style={{ alignItems: 'center', paddingTop: 26, paddingBottom: 10, gap: 10 }}>
        <Text style={{ fontFamily: F.negrita, fontSize: 18, alignSelf: 'flex-start', paddingHorizontal: 18 }}>{t('Su lámina', 'Its card')}</Text>
        <View style={{ width: 230, height: 300, borderRadius: 16, overflow: 'hidden', backgroundColor: '#FFFFFF', borderWidth: 3, borderColor: C.negro, alignItems: 'center', justifyContent: 'center',
          shadowColor: '#111111', shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 8, height: 8 }, elevation: 6, transform: [{ rotate: '-2deg' }] }}>
          <ArteLocal id={l.id} categoria={l.categoria} pista={l.nombre} ancho={230} alto={300} borde={false} imagen={l.logo_url} />
        </View>
      </View>
    </ScrollView>
  );
}
