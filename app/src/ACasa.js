// Llévame a casa: a pie con voz (si es cerca) o abriendo tu app de taxi con tu casa como destino.
// La casa se guarda solo en el teléfono (AsyncStorage), nunca en Supabase.
import React, { useEffect, useRef, useState } from 'react';
import { Linking, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { C, F } from './tema';
import { useIdioma } from './idioma';
import { traerRuta, proximoPaso } from './MapaComun';

const CLAVE_CASA = 'dropper.casa';
const CLAVE_APP = 'dropper.appCasa';
const CERCA_A_PIE = 1500; // en línea recta; ~15 cuadras, unos 20 minutos caminando

export const APPS = [
  { id: 'uber', nombre: 'Uber', nota: 'con tu casa ya puesta' },
  { id: 'maps', nombre: 'Google Maps', nota: 'auto, micro o metro' },
  { id: 'otra', nombre: 'DiDi, Cabify u otra', nota: 'copiamos tu dirección' },
];

export function metrosA(a, b) {
  if (!a || !b) return Infinity;
  const r = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

// Casa y app guardadas (compartidas entre pantallas por un pequeño aviso)
const oyentes = new Set();
export function useCasa() {
  const [casa, setCasa] = useState(null);
  const [app, setApp] = useState(null);
  const leer = () => AsyncStorage.multiGet([CLAVE_CASA, CLAVE_APP]).then(([[, c], [, a]]) => {
    try { setCasa(c ? JSON.parse(c) : null); } catch (e) { setCasa(null); }
    setApp(a || null);
  }).catch(() => {});
  useEffect(() => { leer(); oyentes.add(leer); return () => oyentes.delete(leer); }, []);
  const avisar = () => oyentes.forEach((f) => f());
  return {
    casa, app,
    guardarCasa: async (c) => { if (c) await AsyncStorage.setItem(CLAVE_CASA, JSON.stringify(c)); else await AsyncStorage.removeItem(CLAVE_CASA); avisar(); },
    guardarApp: async (a) => { if (a) await AsyncStorage.setItem(CLAVE_APP, a); else await AsyncStorage.removeItem(CLAVE_APP); avisar(); },
  };
}

async function abrirApp(id, casa) {
  const { lat, lng } = casa;
  const nombre = encodeURIComponent(casa.direccion || 'Casa');
  if (id === 'uber') {
    return Linking.openURL(`https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[latitude]=${lat}&dropoff[longitude]=${lng}&dropoff[nickname]=${nombre}`);
  }
  if (id === 'maps') return Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`);
  // DiDi y Cabify no permiten abrir con el destino puesto: copiamos la dirección para pegarla
  const texto = casa.direccion || `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
  try { if (Platform.OS === 'web' && navigator.clipboard) await navigator.clipboard.writeText(texto); } catch (e) { /* sin permiso */ }
  return texto;
}

// ---------- Voz ----------
let vozElegida = null;
function elegirVoz() {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.speechSynthesis) return null;
  const voces = window.speechSynthesis.getVoices() || [];
  const orden = ['es-CL', 'es-419', 'es-US', 'es-MX', 'es-AR', 'es-ES'];
  for (const l of orden) { const v = voces.find((x) => x.lang && x.lang.replace('_', '-') === l); if (v) return v; }
  return voces.find((x) => x.lang && x.lang.startsWith('es')) || null;
}
export function hablar(texto) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.speechSynthesis || !texto) return;
  try {
    if (!vozElegida) vozElegida = elegirVoz();
    const u = new window.SpeechSynthesisUtterance(texto);
    u.lang = vozElegida ? vozElegida.lang : 'es-CL';
    if (vozElegida) u.voice = vozElegida;
    u.rate = 1.02;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch (e) { /* sin voz en este navegador */ }
}
const cuadrasDe = (m) => Math.max(1, Math.round(m / 100));

// Guía por voz mientras caminas a casa: indicaciones y ánimo según tu ritmo
export function useVozACasa(destino, pos, alLlegar) {
  const ruta = useRef(null);
  const ultimoPaso = useRef('');
  const historial = useRef([]);
  const ultimoAnimo = useRef(0);
  const ultimaRuta = useRef(0);
  const quieto = useRef(0);
  const activo = !!(destino && destino.voz);

  // ruta al empezar
  useEffect(() => {
    ruta.current = null; ultimoPaso.current = ''; historial.current = []; quieto.current = 0;
    ultimoAnimo.current = Date.now();
    if (!activo || !pos) return;
    ultimaRuta.current = Date.now();
    traerRuta({ lat: pos.lat, lng: pos.lng }, { lat: destino.lat, lng: destino.lng }).then((r) => {
      if (!r) return;
      ruta.current = r;
      const p = r.pasos && r.pasos[0];
      hablar(`Vamos a casa. Son ${cuadrasDe(r.metros)} cuadras, unos ${r.minutos} minutos. ${p ? p.texto : ''}`);
      if (p) ultimoPaso.current = p.texto;
    });
    return () => { try { if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { /* nada */ } };
  }, [activo, destino && destino.lat, destino && destino.lng]);

  // en cada posición
  useEffect(() => {
    if (!activo || !pos || pos.aprox) return;
    const ahora = Date.now();
    const falta = metrosA(pos, destino);
    if (falta <= 30) { hablar('¡Llegaste a casa! Buen paseo.'); alLlegar && alLlegar(); return; }
    historial.current = [...historial.current.filter((h) => ahora - h.t < 120000), { t: ahora, lat: pos.lat, lng: pos.lng }];

    // indicación cuando te acercas a un giro
    const paso = ruta.current && proximoPaso(ruta.current, pos);
    if (paso && paso.a <= 35 && paso.texto !== ultimoPaso.current && !/^Llegaste/.test(paso.texto)) {
      ultimoPaso.current = paso.texto;
      hablar(paso.texto);
      return;
    }
    // si te saliste de la ruta, se recalcula (máximo cada 30 s)
    if (paso && paso.a > 150 && ahora - ultimaRuta.current > 30000) {
      ultimaRuta.current = ahora;
      traerRuta({ lat: pos.lat, lng: pos.lng }, { lat: destino.lat, lng: destino.lng }).then((r) => { if (r) { ruta.current = r; hablar(`Recalculando. ${r.pasos && r.pasos[0] ? r.pasos[0].texto : ''}`); } });
      return;
    }
    // ánimo según el ritmo, cada ~90 s
    if (ahora - ultimoAnimo.current < 90000) return;
    const viejo = historial.current.find((h) => ahora - h.t >= 50000) || historial.current[0];
    const seg = (ahora - viejo.t) / 1000;
    if (seg < 40) return;
    const velocidad = metrosA(viejo, pos) / (seg / 60); // metros por minuto
    const restante = falta * 1.25; // las calles no van en línea recta
    const cuadras = cuadrasDe(restante);
    ultimoAnimo.current = ahora;
    if (velocidad < 15) {
      quieto.current += 1;
      if (quieto.current >= 2) { hablar(`¿Todo bien? Te quedan ${cuadras} cuadras para llegar a casa.`); quieto.current = 0; }
      return;
    }
    quieto.current = 0;
    const min = Math.max(1, Math.round(restante / velocidad));
    if (velocidad >= 85) hablar(`¡Vas volando! Llegas en ${min} ${min === 1 ? 'minuto' : 'minutos'}.`);
    else if (velocidad >= 55) hablar(`Buen ritmo. Quedan ${cuadras} cuadras, unos ${min} minutos.`);
    else hablar(`Tranquilo, sin apuro. Quedan ${cuadras} cuadras.`);
  }, [activo, pos && pos.lat, pos && pos.lng]);
}

// ---------- Hoja "Llévame a casa" ----------
export function HojaACasa({ visible, alCerrar, pos, alAPie }) {
  const { t } = useIdioma();
  const { casa, app, guardarCasa, guardarApp } = useCasa();
  const [paso, setPaso] = useState('elegir'); // elegir | casa
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState([]);
  const [estado, setEstado] = useState('');
  const [recordar, setRecordar] = useState(true);

  useEffect(() => { if (visible) { setPaso(casa ? 'elegir' : 'casa'); setEstado(''); setResultados([]); } }, [visible, !!casa]);

  const dist = casa && pos && !pos.aprox ? metrosA(pos, casa) : null;
  const aPie = dist != null && dist <= CERCA_A_PIE && dist > 40;
  const minPie = dist != null ? Math.max(1, Math.round((dist * 1.25) / 75)) : null;

  async function buscar() {
    const q = texto.trim();
    if (q.length < 4) { setEstado(t('Escribe calle y número.', 'Type street and number.')); return; }
    setEstado(t('Buscando…', 'Searching…'));
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=cl&accept-language=es&q=${encodeURIComponent(q)}`);
      const d = await r.json();
      setResultados((d || []).map((x) => ({ lat: Number(x.lat), lng: Number(x.lon), direccion: x.display_name.split(',').slice(0, 3).join(',') })));
      setEstado(d && d.length ? '' : t('No la encontramos. Prueba con la comuna.', 'Not found. Add the comuna.'));
    } catch (e) { setEstado(t('Sin conexión.', 'No connection.')); }
  }
  async function usarAqui() {
    if (!pos || pos.aprox) { setEstado(t('Activa tu ubicación primero.', 'Turn on location first.')); return; }
    await guardarCasa({ lat: pos.lat, lng: pos.lng, direccion: '' });
    setPaso('elegir');
  }
  async function elegirApp(id) {
    if (recordar) await guardarApp(id);
    const r = await abrirApp(id, casa);
    if (id === 'otra') { setEstado(t(`Dirección copiada: ${r}. Pégala en tu app.`, `Address copied: ${r}`)); return; }
    alCerrar();
  }

  const boton = (extra = {}) => ({ minHeight: 48, borderRadius: 16, borderWidth: 2, borderColor: C.negro, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: '#FFFFFF', ...extra });
  const sombra = { shadowColor: C.negro, shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={alCerrar}>
      <Pressable onPress={alCerrar} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} accessibilityLabel={t('Cerrar', 'Close')} />
      <View style={{ backgroundColor: C.amarillo, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 2, borderColor: C.negro, padding: 18, paddingBottom: 34, gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontFamily: F.negrita, fontSize: 22, letterSpacing: -0.5 }}>🏠 {paso === 'casa' ? t('¿Dónde es tu casa?', 'Where is home?') : t('Llévame a casa', 'Take me home')}</Text>
          <Pressable onPress={alCerrar} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('Cerrar', 'Close')}
            style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.negrita, fontSize: 16 }}>✕</Text>
          </Pressable>
        </View>

        {paso === 'casa' ? (
          <>
            <Pressable onPress={usarAqui} accessibilityRole="button" style={[boton({ backgroundColor: C.negro }), sombra]}>
              <Text style={{ fontFamily: F.negrita, fontSize: 15, color: '#FFFFFF' }}>📍 {t('Estoy en mi casa ahora', "I'm home right now")}</Text>
            </Pressable>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput value={texto} onChangeText={(v) => { setTexto(v); setEstado(''); }} onSubmitEditing={buscar} returnKeyType="search"
                placeholder={t('Av. Italia 1234, Providencia', 'Av. Italia 1234, Providencia')} placeholderTextColor="#8A8A8A"
                style={[boton({ flex: 1 }), { fontFamily: F.media, fontSize: 15 }]} />
              <Pressable onPress={buscar} accessibilityRole="button" style={boton()}><Text style={{ fontFamily: F.negrita }}>{t('Buscar', 'Search')}</Text></Pressable>
            </View>
            {resultados.map((r, i) => (
              <Pressable key={i} onPress={async () => { await guardarCasa(r); setPaso('elegir'); }} accessibilityRole="button" style={boton()}>
                <Text style={{ fontFamily: F.media, fontSize: 14 }} numberOfLines={2}>{r.direccion}</Text>
              </Pressable>
            ))}
            <Text style={{ fontFamily: F.media, fontSize: 12, color: C.negro }}>{t('Se guarda solo en tu teléfono.', 'Saved only on your phone.')}</Text>
          </>
        ) : casa ? (
          <>
            <Text style={{ fontFamily: F.media, fontSize: 13 }}>
              {dist != null ? (dist <= 40 ? t('¡Ya estás en casa!', "You're home!") : t(`Tu casa está a ${cuadrasDe(dist * 1.25)} cuadras`, `Home is ${cuadrasDe(dist * 1.25)} blocks away`)) : t('Activa tu ubicación para ver la distancia', 'Turn on location')}
              {casa.direccion ? ` · ${casa.direccion}` : ''}
            </Text>
            {aPie ? (
              <Pressable onPress={() => { hablar('Vamos a casa.'); alAPie({ lat: casa.lat, lng: casa.lng, local_nombre: t('Tu casa', 'Home'), nombre: t('Tu casa', 'Home'), casa: true, voz: true }); alCerrar(); }}
                accessibilityRole="button" style={[boton({ backgroundColor: C.negro, minHeight: 58 }), sombra]}>
                <Text style={{ fontFamily: F.negrita, fontSize: 17, color: '#FFFFFF' }}>🚶 {t(`A pie · ${minPie} min`, `Walk · ${minPie} min`)}</Text>
                <Text style={{ fontFamily: F.media, fontSize: 12, color: C.amarillo }}>{t('Te guío con voz y te animo según tu ritmo', 'Voice guidance')}</Text>
              </Pressable>
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {APPS.map((a) => (
                <Pressable key={a.id} onPress={() => elegirApp(a.id)} accessibilityRole="button"
                  style={[boton({ flexBasis: '47%', flexGrow: 1, backgroundColor: app === a.id ? C.negro : '#FFFFFF' }), app === a.id ? sombra : null]}>
                  <Text style={{ fontFamily: F.negrita, fontSize: 15, color: app === a.id ? '#FFFFFF' : C.negro }}>{a.id === 'uber' || a.id === 'maps' ? '🚕' : '📋'} {a.nombre}</Text>
                  <Text style={{ fontFamily: F.media, fontSize: 11, color: app === a.id ? C.amarillo : '#555555' }}>{a.nota}</Text>
                </Pressable>
              ))}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Pressable onPress={() => setRecordar(!recordar)} accessibilityRole="checkbox" accessibilityState={{ checked: recordar }} hitSlop={8}>
                <Text style={{ fontFamily: F.media, fontSize: 13 }}>{recordar ? '☑' : '☐'} {t('Recordar mi app', 'Remember my app')}</Text>
              </Pressable>
              <Pressable onPress={() => setPaso('casa')} accessibilityRole="button" hitSlop={8}>
                <Text style={{ fontFamily: F.negrita, fontSize: 13, textDecorationLine: 'underline' }}>{t('Cambiar mi casa', 'Change home')}</Text>
              </Pressable>
            </View>
          </>
        ) : null}
        {estado ? <Text style={{ fontFamily: F.negrita, fontSize: 13 }}>{estado}</Text> : null}
      </View>
    </Modal>
  );
}

// Para la pestaña Tú: ver/borrar la casa y la app guardada
export function AjustesCasa() {
  const { t } = useIdioma();
  const { casa, app, guardarCasa, guardarApp } = useCasa();
  const nombreApp = (APPS.find((a) => a.id === app) || {}).nombre;
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: F.media, fontSize: 14 }}>
        🏠 {casa ? (casa.direccion || t('Casa guardada', 'Home saved')) : t('Aún no guardas tu casa (se guarda al usar "A casa" en Inicio).', 'No home saved yet.')}
      </Text>
      {nombreApp ? <Text style={{ fontFamily: F.media, fontSize: 14 }}>🚕 {t(`Vuelves con ${nombreApp}`, `You go back with ${nombreApp}`)}</Text> : null}
      {casa || app ? (
        <Pressable onPress={() => { guardarCasa(null); guardarApp(null); }} accessibilityRole="button" hitSlop={8}>
          <Text style={{ fontFamily: F.negrita, fontSize: 13, textDecorationLine: 'underline' }}>{t('Borrar casa y app', 'Clear home and app')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
