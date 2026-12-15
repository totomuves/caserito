// Llévame a casa: a pie con voz (si es cerca) o abriendo tu app de taxi con tu casa como destino.
// La casa se guarda solo en el teléfono (AsyncStorage), nunca en Supabase.
import React, { useEffect, useRef, useState } from 'react';
import { Image, Linking, Modal, Platform, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { C, F } from './tema';
import { useIdioma } from './idioma';
import { traerRuta, proximoPaso } from './MapaComun';

const CLAVE_CASA = 'dropper.casa';
const CLAVE_APP = 'dropper.appCasa';
const CLAVE_CONTACTO = 'dropper.contactoConfianza';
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
export function useVozACasa(destino, pos, alLlegar, alPreguntarApuro) {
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
      // detenido ~3 minutos: pregunta si estás en apuros (en voz y en pantalla)
      if (quieto.current >= 2) { hablar(`¿Todo bien? Si estás en apuros, toca la pantalla.`); quieto.current = 0; alPreguntarApuro && alPreguntarApuro(); }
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

// ---------- Contacto de emergencia ----------
export function useContacto() {
  const [contacto, setC] = useState(null);
  const leer = () => AsyncStorage.getItem(CLAVE_CONTACTO).then((c) => {
    if (!c) return setC(null);
    try { const x = JSON.parse(c); setC(x && x.tel ? x : null); } catch (e) { setC({ tel: c, nombre: '' }); } // formato antiguo: solo el número
  }).catch(() => {});
  useEffect(() => { leer(); oyentes.add(leer); return () => oyentes.delete(leer); }, []);
  return {
    contacto,
    guardarContacto: async (c) => { if (c && c.tel) await AsyncStorage.setItem(CLAVE_CONTACTO, JSON.stringify(c)); else await AsyncStorage.removeItem(CLAVE_CONTACTO); oyentes.forEach((f) => f()); },
  };
}
const limpiarTel = (t) => {
  let n = String(t || '').replace(/[^0-9+]/g, '');
  if (/^9\d{8}$/.test(n)) n = `+56${n}`; // celular chileno sin código
  if (/^569\d{8}$/.test(n)) n = `+${n}`;
  return n;
};
function esIOS() {
  if (Platform.OS === 'ios') return true;
  return Platform.OS === 'web' && typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
}
export function textoSOS(pos, extra = '') {
  const ubic = pos && !pos.aprox ? `https://maps.google.com/?q=${pos.lat.toFixed(6)},${pos.lng.toFixed(6)}` : '(sin ubicación)';
  return `🆘 ESTOY EN APUROS. Iba caminando a mi casa. Mi ubicación: ${ubic}${extra ? ` · Cómo me veo: ${extra}` : ''} (Dropper)`;
}
// SMS: no necesita internet. El teléfono lo deja listo, solo falta tocar Enviar.
export function enviarSMS(tel, texto) {
  const n = limpiarTel(tel);
  return Linking.openURL(`sms:${n}${esIOS() ? '&' : '?'}body=${encodeURIComponent(texto)}`);
}
export function enviarWhatsApp(tel, texto) {
  return Linking.openURL(`https://wa.me/${limpiarTel(tel).replace('+', '')}?text=${encodeURIComponent(texto)}`);
}

// ---------- ¿Estás en apuros? ----------
// Nada se sube a Dropper: la foto y la descripción salen directo de tu teléfono a tu contacto de confianza.
export function HojaApuro({ visible, alCerrar, pos }) {
  const { t } = useIdioma();
  const { contacto, guardarContacto } = useContacto();
  const [paso, setPaso] = useState('pregunta'); // pregunta | apuro
  const [foto, setFoto] = useState(null);
  const [desc, setDesc] = useState('');
  const [tel, setTel] = useState('');
  const [nombre, setNombre] = useState('');
  const [estado, setEstado] = useState('');
  useEffect(() => { if (visible) { setPaso('pregunta'); setFoto(null); setDesc(''); setEstado(''); } }, [visible]);

  // Un toque: "Estoy en apuros" abre altiro el SMS a tu contacto con tu ubicación
  function apuros() {
    setPaso('apuro');
    if (contacto) enviarSMS(contacto.tel, textoSOS(pos)).catch(() => {});
  }
  async function guardarYEnviar(via) {
    const n = limpiarTel(tel);
    if (n.replace('+', '').length < 8) { setEstado(t('Escribe un número válido.', 'Enter a valid number.')); return; }
    await guardarContacto({ tel: n, nombre: nombre.trim() });
    via === 'wa' ? enviarWhatsApp(n, textoSOS(pos, desc.trim())) : enviarSMS(n, textoSOS(pos, desc.trim()));
  }
  async function sacarFoto() {
    try {
      const permiso = await ImagePicker.requestCameraPermissionsAsync();
      const r = permiso.granted
        ? await ImagePicker.launchCameraAsync({ cameraType: ImagePicker.CameraType.front, quality: 0.6 })
        : await ImagePicker.launchImageLibraryAsync({ quality: 0.6 });
      if (!r.canceled && r.assets && r.assets[0]) setFoto(r.assets[0]);
    } catch (e) { setEstado(t('No se pudo abrir la cámara. Describe cómo te ves.', 'Camera unavailable.')); }
  }
  async function compartirFoto() {
    const texto = textoSOS(pos, desc.trim());
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.share) {
      try {
        let files;
        if (foto) {
          const blob = await (await fetch(foto.uri)).blob();
          const f = new File([blob], 'como-me-veo.jpg', { type: blob.type || 'image/jpeg' });
          if (navigator.canShare && navigator.canShare({ files: [f] })) files = [f];
        }
        await navigator.share(files ? { text: texto, files } : { text: texto });
        return;
      } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    if (contacto) { enviarWhatsApp(contacto.tel, texto); return; }
    try { await Share.share({ message: texto }); } catch (e) { setEstado(t('No se pudo compartir.', 'Could not share.')); }
  }

  const boton = (extra = {}) => ({ minHeight: 52, borderRadius: 16, borderWidth: 2, borderColor: C.negro, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: '#FFFFFF', ...extra });
  const quien = contacto ? (contacto.nombre || contacto.tel) : '';
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={alCerrar}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }}>
        <ScrollView style={{ maxHeight: '92%' }} contentContainerStyle={{ backgroundColor: paso === 'apuro' ? C.rojo : C.amarillo, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 2, borderColor: C.negro, padding: 18, paddingBottom: 34, gap: 10 }} keyboardShouldPersistTaps="handled">
          {paso === 'pregunta' ? (
            <>
              <Text style={{ fontFamily: F.negrita, fontSize: 26, letterSpacing: -0.6 }}>{t('¿Todo bien?', 'All good?')}</Text>
              <Text style={{ fontFamily: F.media, fontSize: 15 }}>{t('Llevas un rato detenido camino a casa.', "You've stopped for a while.")}</Text>
              <Pressable onPress={alCerrar} accessibilityRole="button" style={boton({ backgroundColor: C.negro })}>
                <Text style={{ fontFamily: F.negrita, fontSize: 17, color: '#FFFFFF', textAlign: 'center' }}>👍 {t('Todo bien', "I'm fine")}</Text>
              </Pressable>
              <Pressable onPress={apuros} accessibilityRole="button" style={boton({ backgroundColor: C.rojo, minHeight: 64 })}>
                <Text style={{ fontFamily: F.negrita, fontSize: 18, color: '#FFFFFF', textAlign: 'center' }}>🆘 {t('Estoy en apuros', 'I need help')}</Text>
                {quien ? <Text style={{ fontFamily: F.media, fontSize: 12, color: '#FFFFFF', textAlign: 'center' }}>{t(`Avisa a ${quien} con tu ubicación`, `Alerts ${quien}`)}</Text> : null}
              </Pressable>
            </>
          ) : (
            <>
              <Text style={{ fontFamily: F.negrita, fontSize: 26, letterSpacing: -0.6, color: '#FFFFFF' }}>🆘 {t('Pide ayuda', 'Get help')}</Text>
              {contacto ? (
                <>
                  <Pressable onPress={() => enviarSMS(contacto.tel, textoSOS(pos, desc.trim()))} accessibilityRole="button" style={boton({ backgroundColor: C.negro, minHeight: 60 })}>
                    <Text style={{ fontFamily: F.negrita, fontSize: 17, color: '#FFFFFF', textAlign: 'center' }}>💬 {t(`SMS "Estoy en apuros" a ${quien}`, `SMS to ${quien}`)}</Text>
                  </Pressable>
                  <Pressable onPress={() => enviarWhatsApp(contacto.tel, textoSOS(pos, desc.trim()))} accessibilityRole="button" style={boton()}>
                    <Text style={{ fontFamily: F.negrita, fontSize: 15, textAlign: 'center' }}>{t(`O por WhatsApp a ${quien}`, `Or WhatsApp ${quien}`)}</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Text style={{ fontFamily: F.negrita, fontSize: 14, color: '#FFFFFF' }}>{t('¿A quién avisamos? (queda guardado para la próxima)', 'Who should we alert?')}</Text>
                  <TextInput value={tel} onChangeText={(v) => { setTel(v); setEstado(''); }} keyboardType="phone-pad" placeholder="+56 9 1234 5678" placeholderTextColor="#8A8A8A" style={[boton(), { fontFamily: F.media, fontSize: 16 }]} />
                  <TextInput value={nombre} onChangeText={setNombre} placeholder={t('Nombre (ej. Mamá)', 'Name')} placeholderTextColor="#8A8A8A" style={[boton(), { fontFamily: F.media, fontSize: 15 }]} />
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Pressable onPress={() => guardarYEnviar('sms')} accessibilityRole="button" style={boton({ flex: 1, backgroundColor: C.negro })}>
                      <Text style={{ fontFamily: F.negrita, fontSize: 15, color: '#FFFFFF', textAlign: 'center' }}>💬 SMS</Text>
                    </Pressable>
                    <Pressable onPress={() => guardarYEnviar('wa')} accessibilityRole="button" style={boton({ flex: 1 })}>
                      <Text style={{ fontFamily: F.negrita, fontSize: 15, textAlign: 'center' }}>WhatsApp</Text>
                    </Pressable>
                  </View>
                </>
              )}
              <Pressable onPress={() => Linking.openURL('tel:133')} accessibilityRole="button" style={boton()}>
                <Text style={{ fontFamily: F.negrita, fontSize: 17, textAlign: 'center' }}>📞 {t('Llamar al 133 (Carabineros)', 'Call 133 (police)')}</Text>
              </Pressable>
              <Text style={{ fontFamily: F.negrita, fontSize: 13, color: '#FFFFFF', marginTop: 4 }}>{t('Si puedes, agrega cómo te ves:', 'If you can, add how you look:')}</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable onPress={sacarFoto} accessibilityRole="button" style={boton({ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 })}>
                  {foto ? <Image source={{ uri: foto.uri }} style={{ width: 36, height: 36, borderRadius: 8 }} /> : null}
                  <Text style={{ fontFamily: F.negrita, fontSize: 14 }}>📷 {foto ? t('Otra', 'Retake') : t('Selfie', 'Selfie')}</Text>
                </Pressable>
                {foto ? (
                  <Pressable onPress={compartirFoto} accessibilityRole="button" style={boton({ flex: 1, backgroundColor: C.negro })}>
                    <Text style={{ fontFamily: F.negrita, fontSize: 14, color: '#FFFFFF', textAlign: 'center' }}>{t('Enviar foto', 'Send photo')}</Text>
                  </Pressable>
                ) : null}
              </View>
              <TextInput value={desc} onChangeText={setDesc} multiline placeholder={t('Ropa, pelo, mochila… (se suma al mensaje)', 'Clothes, hair…')} placeholderTextColor="#8A8A8A"
                style={[boton({ minHeight: 64, paddingVertical: 10 }), { fontFamily: F.media, fontSize: 15, textAlignVertical: 'top' }]} />
              <Text style={{ fontFamily: F.media, fontSize: 12, color: '#FFFFFF' }}>{t('Nada se guarda en Dropper: sale directo desde tu teléfono.', 'Nothing is stored by Dropper.')}</Text>
              {estado ? <Text style={{ fontFamily: F.negrita, fontSize: 14, color: '#FFFFFF' }}>{estado}</Text> : null}
              <Pressable onPress={alCerrar} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'center', padding: 6 }}>
                <Text style={{ fontFamily: F.negrita, fontSize: 14, color: '#FFFFFF', textDecorationLine: 'underline' }}>{t('Cerrar', 'Close')}</Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

// Para la pestaña Tú: número de emergencia
export function AjustesContacto() {
  const { t } = useIdioma();
  const { contacto, guardarContacto } = useContacto();
  const [tel, setTel] = useState('');
  const [nombre, setNombre] = useState('');
  const [ok, setOk] = useState('');
  useEffect(() => { setTel(contacto ? contacto.tel : ''); setNombre(contacto ? contacto.nombre || '' : ''); }, [contacto && contacto.tel, contacto && contacto.nombre]);
  const campo = { minHeight: 44, borderRadius: 14, borderWidth: 2, borderColor: C.negro, paddingHorizontal: 12, fontFamily: F.media, fontSize: 15, backgroundColor: '#FFFFFF' };
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontFamily: F.normal, fontSize: 14 }}>{t('Si vas caminando a casa y estás en apuros, con un toque le llega un SMS "Estoy en apuros" con tu ubicación.', 'One tap sends an SOS SMS with your location.')}</Text>
      <TextInput value={tel} onChangeText={(v) => { setTel(v); setOk(''); }} keyboardType="phone-pad" placeholder="+56 9 1234 5678" placeholderTextColor="#8A8A8A" style={campo} />
      <TextInput value={nombre} onChangeText={(v) => { setNombre(v); setOk(''); }} placeholder={t('Nombre (ej. Mamá)', 'Name')} placeholderTextColor="#8A8A8A" style={campo} />
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <Pressable onPress={async () => {
          const n = limpiarTel(tel);
          if (n.replace('+', '').length < 8) { setOk(t('Número no válido', 'Invalid number')); return; }
          await guardarContacto({ tel: n, nombre: nombre.trim() }); setOk(t('Guardado ✓', 'Saved ✓'));
        }} accessibilityRole="button" style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 14, backgroundColor: C.negro, justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.negrita, fontSize: 14, color: '#FFFFFF' }}>{t('Guardar', 'Save')}</Text>
        </Pressable>
        {contacto ? (
          <Pressable onPress={() => { guardarContacto(null); setOk(''); }} accessibilityRole="button" hitSlop={8}>
            <Text style={{ fontFamily: F.negrita, fontSize: 13, textDecorationLine: 'underline' }}>{t('Borrar', 'Delete')}</Text>
          </Pressable>
        ) : null}
        {ok ? <Text style={{ fontFamily: F.negrita, fontSize: 13 }}>{ok}</Text> : null}
      </View>
    </View>
  );
}
