import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, RefreshControl, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import { C, F, letrista, CATEGORIAS, textoCategoria, tieneCategoria, precio, cuadras, R, ESTILO, sobrio, fondoBanner, tintaBanner, acentoBanner, bannerClaro } from './tema';
import { Ola, Brillo, Pildora, EtiquetaPrecio, Boton, FondoBauhaus, PuntosPop, GloboPop, Estallido, ONOMATOPEYAS, Seguro, Tintineo } from './componentes';
import { useIdioma, FraseGlosario, CATEGORIA_TUR, categoriaTur, SelectorIdioma } from './idioma';
import Logo from './Logo';
import { SelectorBarrios, useCoordenadas, lugarDe, traerRuta, proximoPaso } from './MapaComun';
import { barrioDe, metros } from './barrios';
import { useEstilo } from './estilo';
import Portada from './Portada';
import MiniMapa from './MiniMapa';
import { PlanoLugar } from './Plano';
import { marcarVisitado } from './Poster';
import { ArteLocal } from './arteLocal';
import { caminar } from './Drop';
import { registrar } from './seguir';
import { HojaACasa } from './ACasa';
import Pie from './Pie';
import { FranjaLanzamiento } from './Lanzamiento';
import Svg, { Path } from 'react-native-svg';

function etiquetaPara(d, hora, t, cuad) {
  if (d.tipo === 'grupal') return t('¡ENTRE TODOS!', "¡ENTRE TODOS! GROUP DROP");
  if (d.tipo === 'recien_llegado') return t('¡RECIÉN LLEGADO!', "¡RECIÉN LLEGADO! JUST IN");
  if (d.tipo === 'sorpresa') return t('¿UNA SORPRESA?', "¿SORPRESA? MYSTERY DROP");
  if (d.categoria === 'comer' && hora >= 12 && hora < 15) return t('HORA DE ALMUERZO', "HORA DE ALMUERZO · LUNCH");
  if (d.categoria === 'cafe' && hora >= 15 && hora < 19) return t('TU CAFÉ DE LA TARDE', "CAFECITO DE LA TARDE · COFFEE");
  return cuad(d.cuadras).toUpperCase();
}

// Tipos de comida que se reconocen en el texto del drop, para aprender gustos más finos que la categoría
const COCINAS_CLAVE = [
  ['sushi', ['sushi', 'roll', 'nikkei', 'gyoza']], ['pizza', ['pizza']], ['café', ['café', 'cafe', 'cortado', 'latte', 'capuccino', 'cappuccino']],
  ['hamburguesas', ['burger', 'hamburguesa']], ['helado', ['helado', 'gelato']], ['cerveza', ['schop', 'cerveza', 'chela', 'ipa ', 'lager']],
  ['vino', ['vino', 'copa de']], ['empanadas', ['empanada']], ['sándwiches', ['sándwich', 'sandwich', 'churrasco', 'chacarero', 'barros', 'lomito']],
  ['pastelería', ['kuchen', 'torta', 'queque', 'pastel', 'croissant', 'medialuna', 'brownie']], ['comida peruana', ['ceviche', 'saltado', 'peruan', 'anticucho']],
  ['comida mexicana', ['taco', 'burrito', 'quesadilla', 'mexic']], ['ramen', ['ramen']], ['vegano', ['vegan', 'vegetarian', 'veggie']],
  ['completos', ['completo', 'italiano', 'as ']], ['pan', ['marraqueta', 'pan amasado', 'hallulla', 'panadería']], ['menú del día', ['menú', 'menu del dia', 'colación']],
];
export function cocinasDe(d) {
  const txt = ` ${d.frase || ''} ${d.titulo || ''} ${d.local_nombre || ''} `.toLowerCase();
  return COCINAS_CLAVE.filter(([, ks]) => ks.some((k) => txt.includes(k))).map(([n]) => n);
}

// Categorías de cada momento del día (para el filtro del Inicio)
const CATS_MOMENTO = { desayuno: ['cafe', 'dulce', 'almacen'], almuerzo: ['comer', 'cafe', 'dulce'], once: ['cafe', 'dulce'], comida: ['comer', 'envivo', 'musica'], tomar: ['tomar'] };
const DE_COMIDA = ['comer', 'cafe', 'tomar', 'dulce', 'almacen'];
// Horario de cada momento (en horas, 24 = medianoche). El fin de semana se estiran y se topan (brunch, almuerzo largo)
const HORARIO_MOMENTO = {
  semana: { desayuno: [6, 11], almuerzo: [11.5, 16], once: [16, 20], comida: [19, 27], tomar: [12, 28] },
  finde: { desayuno: [8, 13], almuerzo: [12, 17.5], once: [16, 20.5], comida: [19, 27], tomar: [12, 28] },
};
function momentosActivos(fecha = new Date()) {
  let h = fecha.getHours() + fecha.getMinutes() / 60;
  const dia = fecha.getDay();
  // la madrugada cuenta como la noche anterior (viernes 1 AM sigue siendo "comida" del viernes)
  const madrugada = h < 5;
  if (madrugada) h += 24;
  const diaReal = madrugada ? (dia + 6) % 7 : dia;
  const finde = diaReal === 0 || diaReal === 6 || (diaReal === 5 && h >= 19); // viernes en la noche ya es finde
  const tabla = finde ? HORARIO_MOMENTO.finde : HORARIO_MOMENTO.semana;
  return Object.keys(tabla).filter((k) => h >= tabla[k][0] && h < tabla[k][1]);
}

// Reloj que corre solo (no re-dibuja todo el Inicio cada segundo)
function Reloj({ hasta, style }) {
  const [, setTic] = useState(0);
  useEffect(() => { const id = setInterval(() => setTic((x) => x + 1), 1000); return () => clearInterval(id); }, []);
  const s = Math.max(0, Math.round((new Date(hasta).getTime() - Date.now()) / 1000));
  const txt = s >= 3600
    ? `hasta ${new Date(hasta).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}`
    : `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  return <Text style={style}>⏱ {txt}</Text>;
}

// El drop destacado: va pasando entre los mejores cada 4,5 segundos, con un cambio que se nota
// (el nuevo entra deslizándose y creciendo) y una barra que muestra cuándo viene el siguiente
const CADA = 4500;
function Destacado({ lista, render }) {
  const [k, setK] = useState(0);
  const [vuelta, setVuelta] = useState(0); // se reinicia el reloj al deslizar a mano
  const dir = React.useRef(1);
  const entrada = React.useRef(new Animated.Value(1)).current;
  const avance = React.useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (lista.length < 2) return undefined;
    const id = setInterval(() => { dir.current = 1; setK((x) => x + 1); }, CADA);
    return () => clearInterval(id);
  }, [lista.length, vuelta]);
  // Deslizar a la izquierda o derecha con el dedo
  const n = React.useRef(lista.length);
  n.current = lista.length;
  const gesto = React.useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => n.current > 1 && Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderTerminationRequest: () => false,
    onPanResponderRelease: (_, g) => {
      if (Math.abs(g.dx) < 40) return;
      dir.current = g.dx < 0 ? 1 : -1;
      setK((x) => x + (g.dx < 0 ? 1 : n.current - 1));
      setVuelta((v) => v + 1);
    },
  })).current;
  useEffect(() => {
    entrada.setValue(0);
    Animated.spring(entrada, { toValue: 1, friction: 7, tension: 60, useNativeDriver: true }).start();
    avance.setValue(0);
    if (lista.length > 1) Animated.timing(avance, { toValue: 1, duration: CADA, easing: Easing.linear, useNativeDriver: false }).start();
  }, [k, lista.length]);
  if (!lista.length) return null;
  const i = k % lista.length;
  const estilo = {
    opacity: entrada.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }),
    transform: [
      { translateX: entrada.interpolate({ inputRange: [0, 1], outputRange: [60 * dir.current, 0] }) },
      { scale: entrada.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
      { rotate: entrada.interpolate({ inputRange: [0, 1], outputRange: [`${2 * dir.current}deg`, '0deg'] }) },
    ],
  };
  return (
    <View>
      <Animated.View style={estilo} {...gesto.panHandlers}>{render(lista[i], i)}</Animated.View>
      {lista.length > 1 ? (
        <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center', paddingTop: 10 }}>
          {lista.map((x, j) => (
            <View key={x.drop_id} style={{ width: j === i ? 34 : 8, height: 6, borderRadius: 3, backgroundColor: '#D9D3C7', overflow: 'hidden' }}>
              {j === i ? <Animated.View style={{ height: 6, backgroundColor: C.negro, width: avance.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} /> : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export default function Inicio({ drops, usuario, lejos, alAbrir, alRefrescar, alAyuda, avisos, avisoMotivo, alPrenderAvisos, alCerrarAvisos, avisoQr, alCerrarAvisoQr, barrioActual, barrioLejos, barrios = [], visita = null, alVisitar = () => {}, pos = null, alVerMapa = () => {}, lugares = [], alAbrirLugar = () => {}, dropsMapa = null, diag = {}, alRecargar = () => {}, radio = 3000, alCambiarRadio = () => {}, alComoLlegar = null, destino = null, alCerrarRuta = () => {}, alVerAlbum = () => {}, seguidos = null, preguntaMayor = false, alResponderMayor = () => {} }) {
  const b = barrioActual && barrioActual.barrio;
  const nombreBarrio = (b && b.nombre) || 'Barrio Italia';
  const lugar = b ? (barrioActual.dentro ? `${b.nombre} · ${b.comuna}` : b.nombre) : 'Barrio Italia';
  const [filtro, setFiltro] = useState('todo');
  const [elegido, setElegido] = useState(null);
  const [normales, setNormales] = useState({});
  const [populares, setPopulares] = useState({});
  const todosDrops = dropsMapa && dropsMapa.length ? dropsMapa : drops; // los de toda la ciudad (incluye los cercanos)
  const idsDrops = todosDrops.map((d) => d.drop_id).join(',');
  useEffect(() => {
    if (!idsDrops) return;
    supabase.from('drops').select('id, precio_normal').in('id', idsDrops.split(','))
      .then(({ data }) => { const n = {}; (data || []).forEach((r) => { if (r.precio_normal) n[r.id] = r.precio_normal; }); setNormales(n); }, () => {});
  }, [idsDrops]);
  // Lo más canjeado hoy (si la función 038 todavía no está en la base, la fila simplemente no aparece)
  useEffect(() => {
    if (!idsDrops) return;
    supabase.rpc('lo_mas_canjeado').then(({ data, error }) => {
      if (error || !data) return;
      const m = {}; data.forEach((r) => { m[r.drop_id] = { pedidos: Number(r.pedidos), canjes: Number(r.canjes) }; }); setPopulares(m);
    }, () => {});
  }, [idsDrops]);
  const { height: altoPantalla } = useWindowDimensions();
  // Mis drops: a los que me sumé (para que la cabecera me guíe hasta la puerta)
  const [mios, setMios] = useState([]);
  const distanciaInicial = React.useRef({});
  useEffect(() => {
    if (!usuario || !usuario.id) return undefined;
    let vivo = true;
    const traer = () => supabase.from('participaciones').select('drop_id, anotado_at, canjeado_at')
      .eq('usuario_id', usuario.id).order('anotado_at', { ascending: false }).limit(15)
      .then(({ data }) => { if (vivo && data) setMios(data); }, () => {});
    traer();
    const id = setInterval(traer, 15000);
    return () => { vivo = false; clearInterval(id); };
  }, [usuario && usuario.id, idsDrops]);
  // Lo que la app aprende de ti: categorías que abres, a las que vas y donde canjeas (pesa más con el tiempo)
  const [momentoId, setMomentoId] = useState(null);
  // Si elegiste una categoría (ej. Diseño) y en esta zona ya no hay drops de ella, vuelve a "Todos" (si no, el Inicio queda vacío)
  useEffect(() => {
    if (filtro === 'todo' || filtro.startsWith('m:')) return;
    if (!drops.some((d) => d.categoria === filtro)) setFiltro('todo');
  }, [filtro, drops]);
  const [verBarrios, setVerBarrios] = useState(false);
  const [afin, setAfin] = useState({});
  useEffect(() => {
    let vivo = true;
    (async () => {
      let a = {};
      try { a = JSON.parse((await AsyncStorage.getItem('dropper.afinidad')) || '{}') || {}; } catch (e) { a = {}; }
      if (usuario && usuario.id) {
        const { data } = await supabase.from('participaciones').select('canjeado_at, drops(titulo, frase, locales(nombre, categoria, categorias))')
          .eq('usuario_id', usuario.id).not('canjeado_at', 'is', null).order('canjeado_at', { ascending: false }).limit(60);
        (data || []).forEach((r) => {
          const l = r.drops && r.drops.locales;
          if (!l) return;
          [...new Set([l.categoria, ...(l.categorias || [])].filter(Boolean))].forEach((c) => { a[c] = (a[c] || 0) + 3; });
          cocinasDe({ titulo: r.drops.titulo, frase: r.drops.frase, local_nombre: l.nombre }).forEach((c) => { a[`c:${c}`] = (a[`c:${c}`] || 0) + 3; });
        });
      }
      if (vivo) setAfin(a);
    })().catch(() => {});
    return () => { vivo = false; };
  }, [usuario && usuario.id]);
  const aprender = (d, peso) => {
    const cats = [...new Set([d.categoria, ...(d.categorias || [])].filter(Boolean)), ...cocinasDe(d).map((c) => `c:${c}`)];
    if (!cats.length) return;
    setAfin((a) => { const n = { ...a }; cats.forEach((c) => { n[c] = (n[c] || 0) + peso; }); return n; });
    AsyncStorage.getItem('dropper.afinidad').then((x) => {
      let g = {}; try { g = JSON.parse(x || '{}') || {}; } catch (e) { g = {}; }
      cats.forEach((c) => { g[c] = Math.min(40, (g[c] || 0) + peso); });
      return AsyncStorage.setItem('dropper.afinidad', JSON.stringify(g));
    }).catch(() => {});
  };
  const abrir = (d) => { aprender(d, 1); alAbrir(d); };
  // Patios y malls: solo los que tienen algún drop ahora
  const [pisosConDrop, setPisosConDrop] = useState({});
  const [verCasa, setVerCasa] = useState(false);
  const idsLocalesDrops = [...new Set(drops.map((d) => d.local_id))].sort().join(',');
  useEffect(() => {
    if (!idsLocalesDrops) { setPisosConDrop({}); return; }
    supabase.from('locales').select('id, piso_id').in('id', idsLocalesDrops.split(',')).not('piso_id', 'is', null)
      .then(({ data }) => { const m = {}; (data || []).forEach((r) => { m[r.piso_id] = (m[r.piso_id] || 0) + 1; }); setPisosConDrop(m); }, () => {});
  }, [idsLocalesDrops]);
  const [gustos, setGustos] = useState([]);
  const [i, setI] = useState(0);
  const [refrescando, setRefrescando] = useState(false);
  const { tur, lang, t, cuad, setTur } = useIdioma();
  const [verIdiomas, setVerIdiomas] = useState(false);
  const { estilo } = useEstilo();
  const coords = useCoordenadas(estilo === 'diario' ? drops : estilo === 'moderno' ? todosDrops : []);
  // Ruta a pie al drop al que te sumaste, para dar indicaciones como "en 40 m dobla a la izquierda"
  const [rutaGuia, setRutaGuia] = useState(null);
  const sumadoId = (mios.find((p) => !p.canjeado_at && todosDrops.some((x) => x.drop_id === p.drop_id && new Date(x.termina_at).getTime() > Date.now())) || {}).drop_id || null;
  const sumadoLocal = sumadoId ? (todosDrops.find((x) => x.drop_id === sumadoId) || {}).local_id : null;
  const destinoGuia = sumadoLocal ? coords[sumadoLocal] : null;
  useEffect(() => {
    if (!sumadoId || !destinoGuia || !pos || pos.aprox) { setRutaGuia(null); return undefined; }
    let vivo = true;
    const lejosDeLaRuta = rutaGuia && rutaGuia.id === sumadoId && rutaGuia.origen && Math.hypot((rutaGuia.origen.lat - pos.lat) * 111320, (rutaGuia.origen.lng - pos.lng) * 93000) > 150;
    if (rutaGuia && rutaGuia.id === sumadoId && !lejosDeLaRuta) return undefined;
    traerRuta({ lat: pos.lat, lng: pos.lng }, { lat: destinoGuia.lat, lng: destinoGuia.lng })
      .then((r) => { if (vivo) setRutaGuia(r ? { id: sumadoId, ruta: r, origen: { lat: pos.lat, lng: pos.lng } } : null); });
    return () => { vivo = false; };
  }, [sumadoId, destinoGuia && destinoGuia.lat, pos && Math.round(pos.lat * 2000), pos && Math.round(pos.lng * 2000)]);
  const [apodo, setApodo] = useState('');
  useEffect(() => {
    if (estilo !== 'moderno') return;
    supabase.rpc('mi_perfil').then(({ data }) => setApodo(((data && data.nombre) || '').trim().slice(0, 20)));
  }, [estilo, usuario.id]);

  useEffect(() => {
    supabase.from('gustos').select('*').eq('usuario_id', usuario.id).order('creado_at')
      .then(({ data }) => setGustos(data || []));
  }, [usuario.id, drops.length]);

  const activos = gustos.filter((g) => g.activo && g.categoria).map((g) => g.categoria);
  const hora = new Date().getHours();

  // La pizarra: primero lo que calza con tus gustos
  const frases = useMemo(() => {
    const calza = (d) => (activos.some((c) => tieneCategoria(d, c)) ? 1 : 0);
    const orden = [...drops].sort((a, b) => calza(b) - calza(a));
    const lista = orden.map((d) => ({
      tag: etiquetaPara(d, hora, t, cuad),
      texto: (d.frase || `${d.titulo} ${precio(d.precio)} en ${d.local_nombre}, ${cuad(d.cuadras)}.`).toUpperCase(),
      drop: d,
    }));
    return lista.length ? lista : [{ tag: nombreBarrio.toUpperCase(), texto: t('TODAVÍA NO HAY DROPS CERCA. DATE UNA VUELTA, QUE LOS LOCALES SUELTAN SORPRESAS DURANTE EL DÍA.', "NO DROPS CERCA YET. ¡DATE UNA VUELTA! LOS LOCALES SUELTAN SORPRESAS ALL DAY."), drop: null }];
  }, [drops, gustos, tur, nombreBarrio]);

  useEffect(() => {
    const t = setInterval(() => setI((x) => x + 1), 5000);
    return () => clearInterval(t);
  }, []);
  const f = frases[i % frases.length];

  // Distancia real a cada drop (si sabemos dónde está el local); si no, las cuadras que manda la base
  const metrosA = (d) => {
    const p = coords[d.local_id];
    if (p && pos && !pos.aprox) return Math.hypot((p.lat - pos.lat) * 111320, (p.lng - pos.lng) * 93000);
    return (d.cuadras || 0) * 100;
  };
  // Siempre el más cercano primero
  // Filtro: 'todo', un momento ('m:almuerzo') o la categoría principal de un local ('diseno', 'ropa'…)
  const pasaFiltro = (d) => (filtro === 'todo' ? true
    : filtro.startsWith('m:') ? (CATS_MOMENTO[filtro.slice(2)] || []).some((c) => tieneCategoria(d, c))
    : d.categoria === filtro);
  const visibles = drops.filter(pasaFiltro).slice().sort((a, b) => metrosA(a) - metrosA(b));
  // Con muchos drops: una fila con lo más cerca y después una fila por categoría (la que tiene el drop más cercano, arriba)
  const filasPorCategoria = (() => {
    if (filtro !== 'todo' || visibles.length <= 4) return null;
    const grupos = {};
    visibles.forEach((d) => { const c = d.categoria || 'otros'; (grupos[c] = grupos[c] || []).push(d); });
    const cats = Object.keys(grupos);
    if (cats.length < 2) return null;
    return cats.map((c) => ({ id: c, drops: grupos[c] })); // ya vienen ordenadas: la categoría del drop más cercano primero
  })();
  // Los drops que aparecen en tu lista cuentan como "vistos" para las estadísticas del local
  const idsVistos = visibles.slice(0, 12).map((d) => d.drop_id).join(',');
  useEffect(() => { visibles.slice(0, 12).forEach((d) => registrar(d.drop_id, 'vista')); }, [idsVistos]);
  // Premio del barrio (el arte que se gana juntando láminas)
  const [premio, setPremio] = useState(null);
  const idBarrio = b && barrioActual.dentro ? b.id : null;
  useEffect(() => {
    if (!idBarrio) { setPremio(null); return; }
    supabase.rpc('mi_arte', { p_barrio: idBarrio }).then((r) => setPremio(!r.error && r.data && r.data[0] && !r.data[0].canjeado_at ? r.data[0] : null), () => {});
  }, [idBarrio, usuario && usuario.id]);
  // Paseo de drops según la hora: desayuno, almuerzo, once o comida. Una sola parada "de comer" (nadie almuerza dos veces),
  // después el postre o el café, y el resto tiendas; siempre al más cerca del anterior
  const MOMENTOS = {
    desayuno: { id: 'desayuno', boton: t('Desayuno', 'Breakfast'), saludo: t('Buenos días', 'Good morning'), nombre: t('desayuno', 'breakfast'), ancla: ['cafe', 'dulce', 'almacen'], despues: [] },
    almuerzo: { id: 'almuerzo', boton: t('Almuerzo', 'Lunch'), saludo: t('Hora de almorzar', 'Lunch time'), nombre: t('almuerzo', 'lunch'), ancla: ['comer'], despues: ['cafe', 'dulce'] },
    once: { id: 'once', boton: t('Once', 'Tea time'), saludo: t('Hora de once', 'Tea time'), nombre: t('once', 'tea time'), ancla: ['cafe', 'dulce'], despues: [] },
    comida: { id: 'comida', boton: t('Comida', 'Dinner'), saludo: t('Buenas noches', 'Good evening'), nombre: t('comida', 'dinner'), ancla: ['comer', 'tomar'], despues: ['tomar', 'envivo', 'musica'] },
    tomar: { id: 'tomar', boton: t('Tomar', 'Drinks'), saludo: t('Hora de un trago', 'Drinks time'), nombre: t('trago', 'drinks'), ancla: ['tomar'], despues: ['envivo', 'musica'] },
  };
  const momentoAuto = hora >= 6 && hora < 11 ? 'desayuno' : hora >= 11 && hora < 16 ? 'almuerzo' : hora >= 16 && hora < 19 ? 'once' : 'comida';
  const momento = MOMENTOS[momentoId || momentoAuto];
  const DE_COMER = ['comer', 'cafe', 'dulce', 'tomar', 'almacen'];
  const paseo = (() => {
    if (!pos || pos.aprox) return null;
    const libres = visibles.filter((d) => coords[d.local_id]).map((d) => ({ d, p: coords[d.local_id] }));
    const usados = new Set();
    const paradas = [];
    let aqui = pos;
    const masCerca = (ok) => {
      let mejor = null, dm = Infinity;
      libres.forEach((x) => {
        if (usados.has(x.d.local_id) || !ok(x.d)) return;
        const m = Math.hypot((x.p.lat - aqui.lat) * 111320, (x.p.lng - aqui.lng) * 93000);
        if (m < dm) { dm = m; mejor = x; }
      });
      return mejor && dm <= 1500 ? mejor : null;
    };
    const sumar = (x) => { usados.add(x.d.local_id); paradas.push({ lat: x.p.lat, lng: x.p.lng, nombre: x.d.local_nombre }); aqui = x.p; };
    const es = (d, cats) => cats.some((c) => tieneCategoria(d, c));
    const ancla = masCerca((d) => es(d, momento.ancla));
    if (ancla) sumar(ancla);
    if (ancla && momento.despues.length) { const x = masCerca((d) => es(d, momento.despues) && !es(d, momento.ancla.filter((c) => !momento.despues.includes(c)))); if (x) sumar(x); }
    while (paradas.length < 4) {
      const x = masCerca((d) => !es(d, DE_COMER)) || (!ancla ? masCerca(() => true) : null);
      if (!x) break;
      sumar(x);
    }
    return paradas.length >= 2 ? paradas : null;
  })();
  const minutosQuedan = (d) => Math.round((new Date(d.termina_at).getTime() - Date.now()) / 60000);

  const ahorro = (d) => { const n = normales[d.drop_id]; return n && d.precio != null && n > d.precio ? Math.round(((n - d.precio) / n) * 100) : 0; };
  // La carta: manda el drop (qué tan bueno es, si te gusta, si lo sigues, si se acaba); la distancia pesa poco
  // (caminar 400 m más vale lo mismo que 10% de descuento)
  // Si no hay nada cerca, igual se muestran los del barrio más cercano con drops (vienen marcados 'lejos')
  const paraTi = visibles.map((d) => {
    const min = minutosQuedan(d);
    const sigo = !!(seguidos && seguidos.has(d.local_id));
    const gusta = activos.some((c) => tieneCategoria(d, c));
    const a = ahorro(d);
    let puntos = a / 10 - metrosA(d) / 400;
    if (sigo) puntos += 3;
    if (gusta) puntos += 3;
    if (min <= 60) puntos += 2;
    if (d.quedan > 0 && d.quedan <= 3) puntos += 1.5;
    if (d.tipo === 'sorpresa' || d.tipo === 'grupal') puntos += 1;
    const cocinas = cocinasDe(d);
    const af = [...new Set([d.categoria, ...(d.categorias || [])].filter(Boolean))].reduce((t2, c) => t2 + (afin[c] || 0), 0)
      + cocinas.reduce((t2, c) => t2 + 1.5 * (afin[`c:${c}`] || 0), 0);
    const cocinaFav = cocinas.find((c) => (afin[`c:${c}`] || 0) >= 3);
    puntos += Math.min(3, Math.log2(1 + af)); // lo que vas aprendiendo de la persona
    if ([...momento.ancla, ...momento.despues].some((c) => tieneCategoria(d, c))) puntos += 2; // calza con el momento
    const cat = (tur ? categoriaTur(d.categoria, lang) || textoCategoria(d.categoria) : textoCategoria(d.categoria)).toLowerCase();
    const porque = a >= 25 ? t(`${a}% más barato`, `${a}% off`)
      : sigo ? t('♥ Sigues este local', '♥ You follow it')
      : gusta ? t(`Te tinca: ${cat}`, `You like ${cat}`)
      : cocinaFav ? t(`Te gusta: ${cocinaFav}`, `You like ${cocinaFav}`)
      : af >= 6 ? t(`Vuelves seguido: ${cat}`, `You often go: ${cat}`)
      : min <= 60 ? t(`⚡ Se acaba en ${Math.max(1, min)} min`, `⚡ Ends in ${Math.max(1, min)} min`)
      : d.quedan > 0 && d.quedan <= 3 ? t(`Quedan solo ${d.quedan}`, `Only ${d.quedan} left`)
      : cuad(d.cuadras);
    return { d, puntos, porque };
  }).sort((a, b) => b.puntos - a.puntos);

  async function alternar(g) {
    setGustos(gustos.map((x) => (x.id === g.id ? { ...x, activo: !x.activo } : x)));
    await supabase.from('gustos').update({ activo: !g.activo }).eq('id', g.id);
  }

  if (estilo === 'diario') {
    return <Portada drops={drops} nombreBarrio={nombreBarrio} barrios={barrios} visita={visita} alVisitar={alVisitar} alAbrir={alAbrir} alRefrescar={alRefrescar} coords={coords} t={t} cuad={cuad} alComoLlegar={alComoLlegar} />;
  }

  const moderno = estilo === 'moderno';
  const scroll = React.useRef(null);
  const comoLlegar = alComoLlegar ? (x) => { alComoLlegar(x); try { scroll.current && scroll.current.scrollTo({ y: 0, animated: true }); } catch (e) { /* nada */ } } : null;
  // Desde qué distancia aparecen los drops (y siempre del más cercano al más lejano)
  const DISTANCIAS = [{ m: 200, es: '2 cuadras', en: '2 blocks' }, { m: 500, es: '5 cuadras', en: '5 blocks' }, { m: 1000, es: '10 cuadras', en: '10 blocks' }, { m: 3000, es: '30 cuadras', en: '30 blocks' }];
  const textoRadio = (DISTANCIAS.find((x) => x.m === radio) || { es: `${radio} m` }).es;
  const selectorDistancia = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 16, paddingTop: 8, alignItems: 'center' }}>
      <Text style={{ fontFamily: F.negrita, fontSize: 12, color: C.gris, marginRight: 2 }}>{t('Hasta', 'Up to')}</Text>
      {DISTANCIAS.map((x) => {
        const on = x.m === radio;
        return (
          <Pressable key={x.m} onPress={() => alCambiarRadio(x.m)} accessibilityRole="radio" accessibilityState={{ checked: on }}
            style={{ minHeight: 34, paddingHorizontal: 12, borderRadius: R(14), borderWidth: 1, borderColor: on ? C.negro : C.borde, backgroundColor: on ? C.negro : C.papel, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.negrita, fontSize: 12, color: on ? C.amarillo : C.negro }}>{t(x.es, x.en)}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
  // Patios y malls: acceso directo a su plano (los más cercanos primero)
  const distancia = (g) => (pos ? Math.hypot((g.lat - pos.lat) * 111320, (g.lng - pos.lng) * 93000) : 0);
  const dropsEnLugar = (g) => (g.pisos || []).reduce((n, p) => n + (pisosConDrop[p.id] || 0), 0);
  const lugaresConDrop = lugares.filter((g) => dropsEnLugar(g) > 0 && (!pos || pos.aprox || distancia(g) <= 2000));
  const filaLugares = lugaresConDrop.length ? (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingTop: 12 }}>
      {[...lugaresConDrop].sort((a, b) => distancia(a) - distancia(b)).map((g) => (
        <Pressable key={g.id} onPress={() => alAbrirLugar(g)} accessibilityRole="button" accessibilityLabel={`${g.tipo === 'mall' ? 'Mall' : 'Patio'} ${g.nombre}: ver plano`}
          style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: R(16), backgroundColor: C.negro, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ fontFamily: F.negrita, fontSize: 10, letterSpacing: 1.2, color: C.amarillo }}>{g.tipo === 'mall' ? 'MALL' : 'PATIO'}</Text>
          <Text style={{ fontFamily: F.negrita, fontSize: 13, color: '#FFFFFF' }}>{g.nombre} · {dropsEnLugar(g)} {dropsEnLugar(g) === 1 ? 'drop' : 'drops'} →</Text>
        </Pressable>
      ))}
    </ScrollView>
  ) : null;
  const hora12 = (d) => new Date(d.termina_at).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
  const cercanos = drops.filter((d) => d.dentro_del_radio || d.cuadras <= 2).length;
  // La cabecera amarilla es donde Dropper te habla: si te sumaste a un drop, te guía hasta la puerta
  const ahoraMs = Date.now();
  const soltarDrop = async (d) => {
    const { error } = await supabase.rpc('soltar_drop', { p_drop: d.drop_id });
    if (!error) setMios((xs) => xs.filter((p) => p.drop_id !== d.drop_id));
  };
  const guia = (() => {
    const canje = mios.find((p) => p.canjeado_at && ahoraMs - new Date(p.canjeado_at).getTime() < 90000);
    if (canje) {
      const d = todosDrops.find((x) => x.drop_id === canje.drop_id);
      return { estado: 'canjeado', bg: C.azul, tinta: '#FFFFFF', claro: true, etiqueta: t('¡CANJEADO!', 'REDEEMED!'),
        texto: t(`Ganaste la lámina de ${d ? d.local_nombre : 'este local'}. ¡Que lo disfrutes!`, `You got the ${d ? d.local_nombre : ''} card. Enjoy!`),
        botones: [{ texto: t('Ver mi álbum', 'My album'), fondo: '#FFFFFF', color: C.negro, onPress: alVerAlbum }] };
    }
    const sumado = mios.map((p) => ({ p, d: todosDrops.find((x) => x.drop_id === p.drop_id) }))
      .find((x) => x.d && !x.p.canjeado_at && new Date(x.d.termina_at).getTime() > ahoraMs);
    if (!sumado) return null;
    const d = sumado.d;
    const pt = coords[d.local_id];
    const m = pt && pos && !pos.aprox ? Math.hypot((pt.lat - pos.lat) * 111320, (pt.lng - pos.lng) * 93000) : (d.cuadras || 1) * 100;
    if (!distanciaInicial.current[d.drop_id]) distanciaInicial.current[d.drop_id] = Math.max(m, 60);
    const avance = m <= 30 ? 1 : Math.max(0.06, Math.min(0.95, 1 - m / distanciaInicial.current[d.drop_id]));
    const min = Math.max(1, Math.round(m / 80));
    const cuadrasTxt = m < 150 ? t('a 1 cuadra', '1 block away') : t(`a ${Math.round(m / 100)} cuadras`, `${Math.round(m / 100)} blocks away`);
    const ruta = pt && comoLlegar ? () => comoLlegar({ ...pt, nombre: d.local_nombre }) : null;
    const mq = minutosQuedan(d);
    const fin = new Date(d.termina_at);
    const queda = mq <= 90 ? t(`queda ${Math.max(1, mq)} min`, `${Math.max(1, mq)} min left`)
      : mq <= 60 * 20 ? t(`hasta las ${fin.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}`, `until ${fin.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`)
      : t(`hasta el ${fin.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })}`, `until ${fin.toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}`);
    const meta = `⏱ ${queda} · ${d.quedan} ${t('cupos', 'left')}`;
    const paso = rutaGuia && rutaGuia.id === d.drop_id && pos ? proximoPaso(rutaGuia.ruta, pos) : null;
    const indicacion = paso && paso.texto ? (paso.a > 15 ? t(`En ${Math.round(paso.a / 10) * 10} m: ${paso.texto.charAt(0).toLowerCase()}${paso.texto.slice(1)}`, `In ${Math.round(paso.a / 10) * 10} m: ${paso.texto}`) : paso.texto) : null;
    if (m <= 30 || d.dentro_del_radio) {
      return { estado: 'puerta', d, bg: C.negro, tinta: C.amarillo, claro: true, etiqueta: t('📳 ESTÁS EN LA PUERTA', '📳 YOU’RE AT THE DOOR'),
        texto: t(`Entra a ${d.local_nombre} y muestra tu código en caja.`, `Go into ${d.local_nombre} and show your code.`), avance: 1, meta,
        botones: [{ texto: t('Mostrar mi QR', 'Show my QR'), fondo: C.amarillo, color: C.negro, onPress: () => alAbrir(d) }], soltar: d };
    }
    const botones = [
      ...(ruta ? [{ texto: t('🚶 Cómo llegar', '🚶 Directions'), fondo: C.negro, color: '#FFFFFF', onPress: ruta, ancho: true }] : []),
      { texto: t('Ver drop', 'See drop'), fondo: '#FFFFFF', color: C.negro, onPress: () => alAbrir(d) },
    ];
    if (m <= 100) {
      return { estado: 'llegando', d, bg: C.rojo, tinta: '#FFFFFF', claro: true, etiqueta: t('¡YA CASI!', 'ALMOST THERE!'),
        texto: t(`${d.local_nombre} está ${cuadrasTxt}. Llegas en ${min} min.`, `${d.local_nombre} is ${cuadrasTxt}.`), indicacion, avance, meta, botones, soltar: d };
    }
    return { estado: 'camino', d, bg: fondoBanner('cabecera'), tinta: tintaBanner('cabecera'), claro: !bannerClaro('cabecera'), etiqueta: t(`TE SUMASTE A ${d.local_nombre.toUpperCase()}`, `YOU JOINED ${d.local_nombre.toUpperCase()}`),
      texto: t(`Vas en camino: ${cuadrasTxt} · ${min} min.`, `On your way: ${cuadrasTxt} · ${min} min.`), indicacion, avance, meta, botones, soltar: d };
  })();
  const estadoGuia = guia ? guia.estado : null;
  const bloqueGuia = guia ? (
    <View style={{ marginTop: 10, gap: 10 }}>
      <Text style={{ fontFamily: F.negrita, fontSize: 12, letterSpacing: 0.8, color: guia.tinta }}>{guia.etiqueta}</Text>
      <Text style={{ fontFamily: F.negrita, fontSize: 26, lineHeight: 28, letterSpacing: -0.8, color: guia.tinta }}>{guia.texto}</Text>
      {guia.indicacion ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 }}>
          <Text style={{ fontSize: 22 }}>{/izquierda/i.test(guia.indicacion) ? '⬅️' : /derecha/i.test(guia.indicacion) ? '➡️' : /lleg/i.test(guia.indicacion) ? '📍' : '⬆️'}</Text>
          <Text style={{ flex: 1, fontFamily: F.negrita, fontSize: 15, color: C.negro }}>{guia.indicacion}</Text>
        </View>
      ) : null}
      {guia.avance ? (
        <View style={{ gap: 4 }}>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.45)', overflow: 'hidden' }}>
            <View style={{ height: 8, width: `${Math.round(guia.avance * 100)}%`, backgroundColor: guia.estado === 'puerta' ? C.amarillo : C.negro }} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontFamily: F.negrita, fontSize: 11, color: guia.tinta }}>{t('Tú', 'You')}</Text>
            <Text style={{ fontFamily: F.negrita, fontSize: 11, color: guia.tinta }}>{guia.meta}</Text>
            <Text style={{ fontFamily: F.negrita, fontSize: 11, color: guia.tinta }} numberOfLines={1}>{guia.d.local_nombre}</Text>
          </View>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {guia.botones.map((b) => (
          <Pressable key={b.texto} onPress={b.onPress} accessibilityRole="button"
            style={{ flexGrow: b.ancho || guia.botones.length === 1 ? 1 : 0, flexShrink: 0, minHeight: 44, paddingHorizontal: 16, borderRadius: 14, backgroundColor: b.fondo, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.negrita, fontSize: 14, color: b.color }} numberOfLines={1}>{b.texto}</Text>
          </Pressable>
        ))}
      </View>
      {guia.soltar ? (
        <Pressable onPress={() => soltarDrop(guia.soltar)} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'center', paddingVertical: 4 }}>
          <Text style={{ fontFamily: F.negrita, fontSize: 13, color: guia.tinta, textDecorationLine: 'underline' }}>{t('Ya no voy · soltar mi cupo', 'I’m not going')}</Text>
        </Pressable>
      ) : null}
    </View>
  ) : null;
  const cabeceraModerna = (
    <Tintineo activo={estadoGuia === 'puerta'} style={{ backgroundColor: guia ? guia.bg : fondoBanner('cabecera'), paddingHorizontal: 18, paddingTop: 12, paddingBottom: 18, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Logo ancho={132} claro={guia ? guia.claro : !bannerClaro('cabecera')} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable onPress={() => setVerIdiomas(!verIdiomas)} accessibilityRole="button" accessibilityLabel="Idioma · Language"
            style={{ height: 36, paddingHorizontal: 12, borderRadius: 14, backgroundColor: tur ? C.negro : '#FFFFFF', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.negrita, fontSize: 12, color: tur ? C.amarillo : C.negro }}>{tur ? `🌍 ${lang.toUpperCase()}` : 'Tourist?'}</Text>
          </Pressable>
          <Pressable onPress={alAyuda} accessibilityRole="button" accessibilityLabel={t('¿Cómo funciona Dropper?', '¿Cómo funciona Dropper?')}
            style={{ width: 36, height: 36, borderRadius: 14, backgroundColor: C.negro, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.negrita, fontSize: 16, color: C.amarillo }}>?</Text>
          </Pressable>
        </View>
      </View>
      {verIdiomas ? <SelectorIdioma alElegir={() => setVerIdiomas(false)} style={{ paddingTop: 10 }} /> : null}
      {guia ? bloqueGuia : (<>
      <Text style={{ fontFamily: F.negrita, fontSize: 26, lineHeight: 28, letterSpacing: -0.8, marginTop: 12, color: tintaBanner('cabecera') }}>
        {`${momento.saludo}${apodo ? `, ${apodo}` : ''}.`}{'\n'}
        {pos && pos.aprox ? t('Activa tu ubicación para ver lo que tienes cerca.', 'Turn on location to see what’s near.') : lejos ? t(barrioLejos ? `Nada a ${textoRadio}: mira lo de ${barrioLejos}.` : `Nada a ${textoRadio}: mira lo más cercano.`, `Nothing within ${textoRadio}: mira lo más cercano.`) : drops.length ? t(`${drops.length} ${drops.length === 1 ? 'drop' : 'drops'} a menos de ${textoRadio}.`, `${drops.length} drops within ${textoRadio}.`) : t('Hoy el barrio está tranquilo.', 'El barrio está tranqui today.')}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, alignItems: 'center' }}>
        <Pressable onPress={() => setVerBarrios(!verBarrios)} accessibilityRole="button" accessibilityState={{ expanded: verBarrios }} accessibilityLabel={t('Elegir barrio', 'Pick an area')}
          style={{ flexShrink: 1, minHeight: 34, paddingHorizontal: 12, borderRadius: 14, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ fontFamily: F.negrita, fontSize: 13, color: C.negro }} numberOfLines={1}>
            📍 {visita ? t(`Viendo ${visita.nombre}`, `Viewing ${visita.nombre}`) : lugar}  {verBarrios ? '▲' : '▼'}
          </Text>
        </Pressable>
        <Pressable onPress={() => setVerCasa(true)} accessibilityRole="button" accessibilityLabel={t('Llévame a casa', 'Take me home')}
          style={{ minHeight: 34, paddingHorizontal: 12, borderRadius: 14, backgroundColor: C.negro, justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.negrita, fontSize: 13, color: '#FFFFFF' }}>🏠 {t('A casa', 'Home')}</Text>
        </Pressable>
      </View>
      <HojaACasa visible={verCasa} alCerrar={() => setVerCasa(false)} pos={pos} alAPie={(d) => alComoLlegar && alComoLlegar(d)} />
      {verBarrios ? (
        <View style={{ marginHorizontal: -18 }}>
          <SelectorBarrios barrios={barrios} vista={visita} alElegir={(x) => { alVisitar(x); setVerBarrios(false); }} flotante={false} />
        </View>
      ) : null}
      </>)}
    </Tintineo>
  );
  const tarjetaDrop = (d) => {
            const p = coords[d.local_id];
            return (
              <Tintineo key={d.drop_id} activo={!!(p && pos && !pos.aprox && Math.hypot((p.lat - pos.lat) * 111320, (p.lng - pos.lng) * 93000) <= 20)}
                style={{ width: 240, backgroundColor: '#FFFFFF', borderRadius: 22, borderWidth: 1, borderColor: C.borde, shadowColor: '#111111', shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3 }}>
                <Pressable onPress={() => alAbrir(d)} accessibilityRole="button" accessibilityLabel={`${d.local_nombre}, ${d.frase || d.titulo}`}>
                  <View style={{ height: 120, borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: C.crema }}>
                    <ArteLocal id={d.local_id} categoria={d.categoria} pista={d.local_nombre} ancho={240} alto={(d.tipo !== 'sorpresa' && d.foto_url) || d.lamina_url ? 120 : 240} borde={false} imagen={(d.tipo !== 'sorpresa' && d.foto_url) || d.lamina_url} />
                    <View style={{ position: 'absolute', left: 12, top: 12, backgroundColor: C.negro, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4 }}>
                      <Text style={{ fontFamily: F.negrita, fontSize: 11, color: C.amarillo }}>{t('QUEDAN', 'QUEDAN')} {d.quedan}</Text>
                    </View>
                  </View>
                  <View style={{ position: 'absolute', right: 12, top: 102, backgroundColor: C.amarillo, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 4, shadowColor: '#111111', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 }}>
                    <Text style={{ fontFamily: F.negrita, fontSize: 20, color: C.negro }}>{d.tipo === 'sorpresa' ? '¿?' : precio(d.precio) || 'DROP'}</Text>
                  </View>
                  <View style={{ paddingHorizontal: 14, paddingTop: 14, gap: 2 }}>
                    <Text style={{ fontFamily: F.negrita, fontSize: 11, letterSpacing: 1, color: C.rojoTexto, textTransform: 'uppercase' }}>
                      {tur ? categoriaTur(d.categoria, lang) || textoCategoria(d.categoria) : textoCategoria(d.categoria)} · {cuad(d.cuadras)}
                    </Text>
                    <Text style={{ fontFamily: F.negrita, fontSize: 18, letterSpacing: -0.4 }} numberOfLines={1}>{seguidos && seguidos.has(d.local_id) ? <Text style={{ color: C.rojo }}>♥ </Text> : null}{d.local_nombre}</Text>
                    <FraseGlosario texto={d.frase || d.titulo} colorAyuda={C.rojoTexto} numberOfLines={2} style={{ fontFamily: F.media, fontSize: 14, lineHeight: 18, color: '#444444' }} />
                    {minutosQuedan(d) <= 60
                      ? <Text style={{ fontFamily: F.negrita, fontSize: 12, color: C.rojoTexto }}>⚡ {t(`Se acaba en ${Math.max(1, minutosQuedan(d))} min`, `Ends in ${Math.max(1, minutosQuedan(d))} min`)}</Text>
                      : <Text style={{ fontFamily: F.media, fontSize: 12, color: C.gris }}>{t('Hasta las', 'Hasta')} {hora12(d)}</Text>}
                  </View>
                </Pressable>
                <View style={{ flexDirection: 'row', gap: 8, padding: 14, paddingTop: 10 }}>
                  <Pressable onPress={() => alAbrir(d)} accessibilityRole="button" style={{ flex: 1, height: 42, borderRadius: 14, backgroundColor: C.negro, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontFamily: F.negrita, fontSize: 13, color: '#FFFFFF' }}>{t('Lo quiero', 'Lo quiero · I want it')}</Text>
                  </Pressable>
                  {p ? (
                    <Pressable onPress={() => { registrar(d.drop_id, 'como_llegar'); comoLlegar ? comoLlegar({ ...p, nombre: d.local_nombre }) : caminar(p); }} accessibilityRole="button" style={{ height: 42, paddingHorizontal: 12, borderRadius: 14, backgroundColor: C.crema, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontFamily: F.negrita, fontSize: 13 }}>{t('Cómo llegar', 'Directions')}</Text>
                    </Pressable>
                  ) : null}
                </View>
              </Tintineo>
            );
  };
  const filaDrops = (lista) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 20 }}>
      {lista.map(tarjetaDrop)}
    </ScrollView>
  );
  // La carta: sugerencias por afinidad y distancia. Tocar una abre el mapa con la ruta a ese local
  const listaCarta = paraTi.length ? paraTi : visibles.map((d) => ({ d, porque: cuad(d.cuadras) }));
  const elegirDrop = (d) => {
    const p = coords[d.local_id];
    aprender(d, 2);
    if (p && comoLlegar) { registrar(d.drop_id, 'como_llegar'); setElegido(d); comoLlegar({ ...p, nombre: d.local_nombre }); } else alAbrir(d);
  };
  const carta = (
    <View style={{ paddingHorizontal: 14, paddingTop: 10, gap: 10 }}>
      {listaCarta.map(({ d, porque }) => {
        const dist = cuad(d.cuadras);
        return (
          <Pressable key={d.drop_id} onPress={() => elegirDrop(d)} accessibilityRole="button" accessibilityLabel={`${d.local_nombre}, ${d.frase || d.titulo}, ${dist}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: C.borde, shadowColor: '#111111', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 }}>
            <View style={{ width: 64, height: 64, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: C.crema }}>
              <ArteLocal id={d.local_id} categoria={d.categoria} pista={d.local_nombre} ancho={64} alto={64} borde={false} imagen={(d.tipo !== 'sorpresa' && d.foto_url) || d.lamina_url} />
            </View>
            <View style={{ flex: 1, gap: 1 }}>
              <Text style={{ fontFamily: F.negrita, fontSize: 11, letterSpacing: 0.6, color: C.rojoTexto, textTransform: 'uppercase' }} numberOfLines={1}>{porque === dist ? dist : `${porque} · ${dist}`}</Text>
              <Text style={{ fontFamily: F.negrita, fontSize: 17, letterSpacing: -0.3 }} numberOfLines={1}>{d.local_nombre}</Text>
              <FraseGlosario texto={d.frase || d.titulo} colorAyuda={C.rojoTexto} numberOfLines={2} style={{ fontFamily: F.media, fontSize: 13, lineHeight: 17, color: '#444444' }} />
            </View>
            <View style={{ alignItems: 'center', gap: 4 }}>
              <View style={{ backgroundColor: C.amarillo, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 }}>
                <Text style={{ fontFamily: F.negrita, fontSize: 16 }}>{d.tipo === 'sorpresa' ? '¿?' : precio(d.precio) || 'DROP'}</Text>
              </View>
              <Text style={{ fontFamily: F.negrita, fontSize: 10, color: C.gris }}>{t('quedan', 'left')} {d.quedan}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
  // Las 5 mejores: el descuento más grande (precio drop vs precio normal); sin precio normal, el más barato
  const mejores = visibles.filter((d) => ahorro(d) > 0 || d.precio != null)
    .slice().sort((a, b) => ahorro(b) - ahorro(a) || (a.precio ?? 1e9) - (b.precio ?? 1e9)).slice(0, 5);
  const bloqueMejores = mejores.length >= 2 ? (
    <View style={{ paddingTop: 14 }}>
      <Text style={{ fontFamily: F.negrita, fontSize: 17, letterSpacing: -0.3, paddingHorizontal: 18 }}>{t('Las 5 mejores ahora', 'Top 5 deals now')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4 }}>
        {mejores.map((d, k) => {
          const a = ahorro(d);
          return (
            <Pressable key={d.drop_id} onPress={() => elegirDrop(d)} accessibilityRole="button" accessibilityLabel={`${k + 1}. ${d.local_nombre}`}
              style={{ width: 138, backgroundColor: k === 0 ? C.amarillo : '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: k === 0 ? C.negro : C.borde, padding: 10, gap: 2 }}>
              <Text style={{ fontFamily: F.negrita, fontSize: 11, color: k === 0 ? C.negro : C.rojoTexto }}>#{k + 1} · {(tur ? categoriaTur(d.categoria, lang) || textoCategoria(d.categoria) : textoCategoria(d.categoria)).toUpperCase()}</Text>
              <Text style={{ fontFamily: F.negrita, fontSize: 24, letterSpacing: -0.8 }}>{a ? `-${a}%` : d.tipo === 'sorpresa' ? '¿?' : precio(d.precio)}</Text>
              <Text style={{ fontFamily: F.negrita, fontSize: 13 }} numberOfLines={1}>{d.local_nombre}</Text>
              <Text style={{ fontFamily: F.media, fontSize: 11, color: k === 0 ? C.negro : C.gris }} numberOfLines={1}>{a ? `${precio(d.precio)} · ` : ''}{cuad(d.cuadras)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  ) : null;
  // Varias filas que se deslizan: la mejor de la ciudad (aunque quede en otro barrio), las más cerca, para ti y las que se acaban
  const enLaPuerta = (d) => { const p = coords[d.local_id]; return !!(p && pos && !pos.aprox && Math.hypot((p.lat - pos.lat) * 111320, (p.lng - pos.lng) * 93000) <= 30); };
  const tarjetaFila = (d, k, etiqueta, destacada) => (
    <Tintineo key={d.drop_id} activo={enLaPuerta(d)}>
    <Pressable onPress={() => elegirDrop(d)} accessibilityRole="button" accessibilityLabel={`${d.local_nombre}, ${d.frase || d.titulo}`}
      style={{ width: 168, backgroundColor: destacada && k === 0 ? C.amarillo : '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: destacada && k === 0 ? C.negro : C.borde, overflow: 'hidden' }}>
      <View style={{ height: 92, alignItems: 'center', justifyContent: 'center', backgroundColor: C.crema, overflow: 'hidden' }}>
        <ArteLocal id={d.local_id} categoria={d.categoria} pista={d.local_nombre} ancho={168} alto={(d.tipo !== 'sorpresa' && d.foto_url) || d.lamina_url ? 92 : 168} borde={false} imagen={(d.tipo !== 'sorpresa' && d.foto_url) || d.lamina_url} />
        <View style={{ position: 'absolute', right: 8, bottom: 8, backgroundColor: C.amarillo, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, borderWidth: 1, borderColor: C.negro }}>
          <Text style={{ fontFamily: F.negrita, fontSize: 15 }}>{ahorro(d) ? `-${ahorro(d)}%` : d.tipo === 'sorpresa' ? '¿?' : precio(d.precio) || 'DROP'}</Text>
        </View>
      </View>
      <View style={{ padding: 10, gap: 1 }}>
        <Text style={{ fontFamily: F.negrita, fontSize: 10, letterSpacing: 0.5, color: destacada && k === 0 ? C.negro : C.rojoTexto, textTransform: 'uppercase' }} numberOfLines={1}>{etiqueta(d)}</Text>
        <Text style={{ fontFamily: F.negrita, fontSize: 15, letterSpacing: -0.2 }} numberOfLines={1}>{d.local_nombre}</Text>
        <Text style={{ fontFamily: F.media, fontSize: 12, color: '#444444' }} numberOfLines={2}>{d.frase || d.titulo}</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
          <Reloj hasta={d.termina_at} style={{ fontFamily: F.negrita, fontSize: 11 }} />
          {populares[d.drop_id] && populares[d.drop_id].canjes ? <Text style={{ fontFamily: F.negrita, fontSize: 11, color: C.rojoTexto }}>🔥 {populares[d.drop_id].canjes}</Text> : null}
        </View>
      </View>
    </Pressable>
    </Tintineo>
  );
  const fila = (id, titulo, lista, etiqueta, destacada = false, accion = null) => (lista.length ? (
    <View key={id} style={{ paddingTop: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 }}>
        <Text style={{ fontFamily: F.negrita, fontSize: 18, letterSpacing: -0.4, flexShrink: 1 }}>{titulo}</Text>
        {accion ? (
          <Pressable onPress={accion.onPress} accessibilityRole="button" hitSlop={8}>
            <Text style={{ fontFamily: F.negrita, fontSize: 13, color: C.azul }}>{accion.texto}</Text>
          </Pressable>
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4 }}>
        {lista.map((d, k) => tarjetaFila(d, k, etiqueta, destacada))}
      </ScrollView>
    </View>
  ) : null);
  const barrioDeDrop = (d) => d.barrio_nombre || d.barrio || '';
  const enFiltro = pasaFiltro;
  const ciudad = todosDrops.filter(enFiltro);
  const filaMejores = ciudad.filter((d) => ahorro(d) > 0 || d.precio != null).slice().sort((a, b) => ahorro(b) - ahorro(a) || (a.precio ?? 1e9) - (b.precio ?? 1e9)).slice(0, 8);
  const filaCerca = visibles.slice(0, 10);
  const filaParaTi = paraTi.filter((x) => x.porque !== cuad(x.d.cuadras)).map((x) => x.d).slice(0, 10);
  const filaSeAcaban = visibles.filter((d) => minutosQuedan(d) <= 90).slice().sort((a, b) => minutosQuedan(a) - minutosQuedan(b)).slice(0, 10);
  const fuego = (d) => { const x = populares[d.drop_id]; return x ? x.canjes * 2 + x.pedidos : 0; };
  const filaPopulares = ciudad.filter((d) => fuego(d) > 0).slice().sort((a, b) => fuego(b) - fuego(a)).slice(0, 10);
  const porqueDe = {}; paraTi.forEach((x) => { porqueDe[x.d.drop_id] = x.porque; });
  const filas = (
    <>
      {fila('mejores', t('Las mejores de la ciudad', 'Best in the city'), filaMejores, (d) => `${ahorro(d) ? `${ahorro(d)}% menos · ` : ''}${barrioDeDrop(d) || cuad(d.cuadras)}`, true)}
      {fila('populares', t('Lo más canjeado hoy', 'Most redeemed today'), filaPopulares, (d) => { const x = populares[d.drop_id]; return x.canjes ? t(`🔥 ${x.canjes} ${x.canjes === 1 ? 'canje' : 'canjes'} hoy`, `🔥 ${x.canjes} today`) : t(`${x.pedidos} lo ${x.pedidos === 1 ? 'pidió' : 'pidieron'}`, `${x.pedidos} want it`); })}
      {fila('cerca', t('Más cerca de ti', 'Closest to you'), filaCerca, (d) => cuad(d.cuadras))}
      {fila('parati', t('Para ti', 'For you'), filaParaTi, (d) => porqueDe[d.drop_id] || cuad(d.cuadras))}
      {fila('seacaban', t('Se acaban pronto', 'Ending soon'), filaSeAcaban, (d) => t(`⚡ ${Math.max(1, minutosQuedan(d))} min · ${cuad(d.cuadras)}`, `⚡ ${Math.max(1, minutosQuedan(d))} min`))}
    </>
  );
  // Inicio simple: momento del día → un drop destacado que rota → para ti → a pasos de ti
  const COLORES_HERO = [C.rojo, C.azul, C.negro];
  const heroLista = paraTi.slice(0, 3).map((x) => x.d);
  const bloqueHero = (
    <Destacado lista={heroLista} render={(d, k) => {
      const a = ahorro(d);
      return (
        <Tintineo activo={enLaPuerta(d)} style={{ marginHorizontal: 14, marginTop: 6 }}>
        <View style={{ borderRadius: R(24), overflow: 'hidden', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: C.negro }}>
          <Pressable onPress={() => elegirDrop(d)} accessibilityRole="button" accessibilityLabel={`${d.local_nombre}, ${d.frase || d.titulo}`}>
            <View style={{ height: 168, backgroundColor: COLORES_HERO[k % 3], overflow: 'hidden' }}>
              {d.tipo !== 'sorpresa' && d.foto_url ? (
                // Foto del drop a todo el ancho
                <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
                  <ArteLocal id={d.local_id} categoria={d.categoria} pista={d.local_nombre} ancho={420} alto={168} borde={false} imagen={d.foto_url} />
                </View>
              ) : (
                // La lámina del local, como carta, y el precio al lado
                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 16 }}>
                  <View style={{ width: 104, height: 136, borderRadius: 10, overflow: 'hidden', backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: C.negro, transform: [{ rotate: '-4deg' }], alignItems: 'center', justifyContent: 'center' }}>
                    <ArteLocal id={d.local_id} categoria={d.categoria} pista={d.local_nombre} ancho={104} alto={136} borde={false} imagen={d.tipo === 'sorpresa' ? null : d.lamina_url} />
                  </View>
                  <Text style={{ flex: 1, textAlign: 'center', fontFamily: F.negrita, fontSize: 46, letterSpacing: -2, color: '#FFFFFF' }} numberOfLines={1} adjustsFontSizeToFit>{a ? `-${a}%` : d.tipo === 'sorpresa' ? '¿?' : precio(d.precio) || 'DROP'}</Text>
                </View>
              )}
              <View style={{ position: 'absolute', left: 12, top: 12, backgroundColor: C.negro, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4 }}>
                <Text style={{ fontFamily: F.negrita, fontSize: 11, color: C.amarillo }}>{k === 0 ? t('LO MEJOR AHORA', 'BEST RIGHT NOW') : t('PARA TI', 'FOR YOU')}</Text>
              </View>
              <View style={{ position: 'absolute', right: 12, top: 12, backgroundColor: '#FFFFFF', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4 }}>
                <Text style={{ fontFamily: F.negrita, fontSize: 11 }}>{t('quedan', 'left')} {d.quedan}</Text>
              </View>
              {d.tipo !== 'sorpresa' && d.foto_url ? (
                <View style={{ position: 'absolute', right: 12, bottom: 12, backgroundColor: C.amarillo, borderRadius: 14, borderWidth: 1, borderColor: C.negro, paddingHorizontal: 12, paddingVertical: 4 }}>
                  <Text style={{ fontFamily: F.negrita, fontSize: 24, letterSpacing: -0.8 }}>{a ? `-${a}%` : precio(d.precio) || 'DROP'}</Text>
                </View>
              ) : null}
            </View>
            <View style={{ padding: 14, gap: 2 }}>
              <Text style={{ fontFamily: F.negrita, fontSize: 11, letterSpacing: 0.6, color: C.rojoTexto, textTransform: 'uppercase' }} numberOfLines={1}>{(paraTi[k] && paraTi[k].porque) || cuad(d.cuadras)}</Text>
              <Text style={{ fontFamily: F.negrita, fontSize: 22, letterSpacing: -0.5 }} numberOfLines={1}>{d.local_nombre}</Text>
              <Text style={{ fontFamily: F.media, fontSize: 14, color: '#444444' }} numberOfLines={2}>{d.frase || d.titulo} · {cuad(d.cuadras)}</Text>
            </View>
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingBottom: 12 }}>
            <Pressable onPress={() => abrir(d)} accessibilityRole="button" style={{ flex: 1, height: 46, borderRadius: 14, backgroundColor: C.negro, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.negrita, fontSize: 15, color: '#FFFFFF' }}>{t('Lo quiero', 'Get it')}</Text>
            </Pressable>
            <Reloj hasta={d.termina_at} style={{ fontFamily: F.negrita, fontSize: 15 }} />
          </View>
        </View>
        </Tintineo>
      );
    }} />
  );
  // Solo los momentos que están en su horario ahora y que tienen drops en la zona
  const activosAhora = momentosActivos();
  // Botonera: Todos · momentos del día · categorías de los locales con drops en la zona (Diseño, Ropa…)
  const catsZona = [...new Set([...drops.map((d) => d.categoria).filter((c) => c && !DE_COMIDA.includes(c)), ...(filtro !== 'todo' && !filtro.startsWith('m:') ? [filtro] : [])])];
  const chip = (key, texto, activo, onPress) => (
    <Pressable key={key} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: activo }}
      style={{ height: 38, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: C.negro, backgroundColor: activo ? C.negro : '#FFFFFF', justifyContent: 'center' }}>
      <Text style={{ fontFamily: F.negrita, fontSize: 13, color: activo ? C.amarillo : C.negro }}>{texto}</Text>
    </Pressable>
  );
  const botonesMomento = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 }}>
      {chip('todo', t('Todos', 'All'), filtro === 'todo', () => { setFiltro('todo'); setMomentoId(null); })}
      {Object.values(MOMENTOS).filter((m) => filtro === `m:${m.id}` || (activosAhora.includes(m.id) && drops.some((d) => (CATS_MOMENTO[m.id] || []).some((c) => tieneCategoria(d, c))))).map((m) => chip(m.id, m.boton, filtro === `m:${m.id}`, () => {
        if (filtro === `m:${m.id}`) { setFiltro('todo'); setMomentoId(null); } else { setFiltro(`m:${m.id}`); setMomentoId(m.id); }
      }))}
      {catsZona.map((c) => chip(c, tur ? categoriaTur(c, lang) || textoCategoria(c) : textoCategoria(c), filtro === c, () => setFiltro(filtro === c ? 'todo' : c)))}
    </ScrollView>
  );
  const enHero = new Set(heroLista.map((d) => d.drop_id));
  const filaParaTiSimple = paraTi.filter((x) => !enHero.has(x.d.drop_id)).map((x) => x.d).slice(0, 10);
  // A pasos de ti: solo lo que está a 4 cuadras o menos (si no hay nada cerca, lo más cercano que haya)
  const filaCercaSimple = (lejos ? visibles : visibles.filter((d) => metrosA(d) <= 400)).slice(0, 10);
  // Más sugerencias: para el momento, de los locales que sigues, por tipo de comida que te gusta y por categoría
  const usados = new Set([...enHero]);
  const sinRepetir = (lista, max = 10) => { const l = lista.filter((d) => !usados.has(d.drop_id)).slice(0, max); l.forEach((d) => usados.add(d.drop_id)); return l; };
  const ordenPorPuntos = {}; paraTi.forEach((x, k) => { ordenPorPuntos[x.d.drop_id] = k; });
  const ordenar = (lista) => lista.slice().sort((a, b) => (ordenPorPuntos[a.drop_id] ?? 999) - (ordenPorPuntos[b.drop_id] ?? 999));
  const cerca2 = visibles; // solo lo de tu zona; lo de otros barrios va en sus propias filas (En Barrio Italia…)
  const filasExtra = [];
  const delMomento = ordenar(cerca2.filter((d) => momento.ancla.some((c) => tieneCategoria(d, c))));
  if (delMomento.length >= 2) filasExtra.push({ id: 'momento', titulo: t(`Para tu ${momento.nombre}`, `For your ${momento.nombre}`), lista: sinRepetir(delMomento), etiqueta: (d) => porqueDe[d.drop_id] || cuad(d.cuadras) });
  const deSeguidos = ordenar(cerca2.filter((d) => seguidos && seguidos.has(d.local_id)));
  if (deSeguidos.length) filasExtra.push({ id: 'seguidos', titulo: t('De locales que sigues', 'From places you follow'), lista: sinRepetir(deSeguidos), etiqueta: (d) => `♥ ${cuad(d.cuadras)}` });
  const cocinasFav = Object.keys(afin).filter((k) => k.startsWith('c:') && afin[k] >= 3).sort((a, b) => afin[b] - afin[a]).map((k) => k.slice(2));
  cocinasFav.slice(0, 2).forEach((c) => {
    const l = ordenar(cerca2.filter((d) => cocinasDe(d).includes(c)));
    if (l.length) filasExtra.push({ id: `c-${c}`, titulo: t(`Porque te gusta: ${c}`, `Because you like ${c}`), lista: sinRepetir(l), etiqueta: (d) => cuad(d.cuadras) });
  });
  const catsFav = [...new Set([...activos, ...Object.keys(afin).filter((k) => !k.startsWith('c:') && afin[k] >= 4).sort((a, b) => afin[b] - afin[a])])]
    .filter((c) => !momento.ancla.includes(c));
  catsFav.slice(0, 2).forEach((c) => {
    const l = ordenar(cerca2.filter((d) => tieneCategoria(d, c)));
    const nombre = tur ? categoriaTur(c, lang) || textoCategoria(c) : textoCategoria(c);
    if (l.length) filasExtra.push({ id: `cat-${c}`, titulo: t(`Te gusta: ${nombre}`, `You like: ${nombre}`), lista: sinRepetir(l), etiqueta: (d) => porqueDe[d.drop_id] || cuad(d.cuadras) });
  });
  const bloqueExtras = filasExtra.slice(0, 4).filter((f) => f.lista.length).map((f) => fila(f.id, f.titulo, f.lista, f.etiqueta));
  // Drops de otros barrios: una fila por barrio (los que tienen más drops primero), con atajo para ir a verlo
  const actualId = (visita && visita.id) || (b && b.id);
  const gruposBarrio = {};
  const yaEnInicio = new Set(drops.map((d) => d.drop_id));
  todosDrops.forEach((d) => {
    if (yaEnInicio.has(d.drop_id)) return;
    const p = coords[d.local_id];
    if (!p) return;
    const bb = barrioDe(p, barrios);
    // Dentro del límite del barrio o, si el límite no calza, a menos de 1,5 km de su centro
    if (!bb.barrio || bb.barrio.id === actualId || (!bb.dentro && metros(p, bb.barrio) > 1500)) return;
    (gruposBarrio[bb.barrio.id] = gruposBarrio[bb.barrio.id] || { barrio: bb.barrio, lista: [] }).lista.push(d);
  });
  const bloqueOtrosBarrios = Object.values(gruposBarrio).sort((x, y) => y.lista.length - x.lista.length).slice(0, 3).map((g) =>
    fila(`b-${g.barrio.id}`, t(`En ${g.barrio.nombre}`, `In ${g.barrio.nombre}`), ordenar(g.lista).slice(0, 10), (d) => porqueDe[d.drop_id] || cuad(d.cuadras), false,
      { texto: t('Ver barrio →', 'See area →'), onPress: () => { alVisitar(g.barrio); scroll.current && scroll.current.scrollTo({ y: 0, animated: true }); } }));
  const vacioSimple = !paraTi.length ? (
    <View style={{ marginHorizontal: 16, marginTop: 10, padding: 16, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: C.borde, gap: 6 }}>
      <Text style={{ fontFamily: F.negrita, fontSize: 17 }}>{filtro !== 'todo' && drops.length ? t('Nada con este filtro ahora', 'Nothing with this filter') : t('Por ahora no hay drops cerca', 'No drops nearby right now')}</Text>
      {filtro !== 'todo' && drops.length ? (
        <Pressable onPress={() => { setFiltro('todo'); setMomentoId(null); }} accessibilityRole="button" style={{ alignSelf: 'flex-start' }}>
          <Text style={{ fontFamily: F.negrita, fontSize: 14, color: C.azul, textDecorationLine: 'underline' }}>{t(`Ver todos (${drops.length})`, `See all (${drops.length})`)}</Text>
        </Pressable>
      ) : null}
      <Text style={{ fontFamily: F.media, fontSize: 14, color: C.gris }}>{t('Mira el mapa o elige otro barrio en Locales. Te avisamos cuando suelten uno.', 'Check the map or another area in Places.')}</Text>
    </View>
  ) : null;
  const dropsModernos = (
    <>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 18, paddingTop: 20 }}>
        <Text style={{ fontFamily: F.negrita, fontSize: 22, letterSpacing: -0.6 }}>{t('Drops de hoy', 'Today’s drops')}</Text>
        <Pressable onPress={alVerMapa} accessibilityRole="button"><Text style={{ fontFamily: F.negrita, fontSize: 13, color: C.gris }}>{t('Ver en el mapa', 'Ver mapa')}</Text></Pressable>
      </View>
      {selectorDistancia}
      {preguntaMayor ? (
        <View style={{ marginHorizontal: 16, marginTop: 10, borderRadius: R(14), borderWidth: 2.5, borderColor: C.negro, backgroundColor: '#FFFFFF', padding: 14, gap: 10 }}>
          <Text style={{ fontFamily: F.negrita, fontSize: 15 }}>{t('Hay drops de bares cerca. ¿Eres mayor de 18?', 'There are bar drops nearby. Are you 18 or older?')}</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable onPress={() => alResponderMayor('si')} accessibilityRole="button" style={{ flex: 1, minHeight: 44, borderRadius: R(12), backgroundColor: C.negro, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.negrita, fontSize: 14, color: '#FFFFFF' }}>{t('Sí, soy mayor', 'Yes, I am')}</Text>
            </Pressable>
            <Pressable onPress={() => alResponderMayor('no')} accessibilityRole="button" style={{ flex: 1, minHeight: 44, borderRadius: R(12), borderWidth: 1.5, borderColor: C.borde, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.negrita, fontSize: 14 }}>{t('No', 'No')}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
      <FranjaLanzamiento t={t} />
      {paseo && comoLlegar ? (
        <Pressable onPress={() => comoLlegar({ ...paseo[paseo.length - 1], nombre: t(`Paseo de ${momento.nombre}: ${paseo.length} drops`, `${momento.nombre} walk: ${paseo.length} drops`), paradas: paseo })} accessibilityRole="button"
          style={{ marginHorizontal: 16, marginTop: 10, minHeight: 44, borderRadius: R(14), backgroundColor: C.negro, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 14 }}>
          <Text style={{ fontSize: 16 }}>🚶</Text>
          <Text style={{ fontFamily: F.negrita, fontSize: 14, color: '#FFFFFF' }}>{t(`Arma mi paseo de ${momento.nombre} · ${paseo.length} drops`, `Plan my ${momento.nombre} walk · ${paseo.length} drops`)}</Text>
        </Pressable>
      ) : null}
      {premio ? (
        <Pressable onPress={alVerAlbum} accessibilityRole="button"
          style={{ marginHorizontal: 16, marginTop: 10, borderRadius: R(14), borderWidth: 1.5, borderColor: C.azul, backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingVertical: 10, gap: 6 }}>
          <Text style={{ fontFamily: F.negrita, fontSize: 13 }}>🎁 {t(`Premio del barrio: ${premio.nombre}`, `Neighborhood prize: ${premio.nombre}`)}</Text>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: '#E8EEF8', overflow: 'hidden' }}>
            <View style={{ width: `${Math.min(100, (premio.tengo / premio.necesarias) * 100)}%`, height: '100%', backgroundColor: C.azul }} />
          </View>
          <Text style={{ fontFamily: F.media, fontSize: 12, color: C.gris }}>
            {premio.codigo ? t('¡Lo ganaste! Toca para ver tu QR.', 'You won! Tap for your QR.') : premio.tengo >= premio.necesarias ? t('¡Ya puedes cambiarlo! Toca aquí.', 'Ready to claim! Tap here.') : t(`${premio.tengo} de ${premio.necesarias} láminas · el primero que las junte se lo lleva`, `${premio.tengo} of ${premio.necesarias} stickers`)}
          </Text>
        </Pressable>
      ) : null}
      {lejos && visibles.length ? <Text style={{ fontFamily: F.media, fontSize: 13, color: C.gris, paddingHorizontal: 18, paddingTop: 6 }}>{t(`Nada a menos de ${textoRadio}: estos son los más cercanos.`, `Nothing within ${textoRadio}: these are the closest.`)}</Text> : null}
      {visibles.length === 0 && !filaMejores.length ? (
        <View style={{ paddingHorizontal: 18, paddingTop: 8, gap: 6 }}>
          <Text style={{ fontFamily: F.media, fontSize: 14, color: C.gris }}>{t('No hay drops por aquí ahora. Vuelve más rato: los locales sueltan sorpresas durante el día.', 'No drops right now. Vuelve más rato.')}</Text>
          {/* Diagnóstico corto (para saber qué pasa si debería haber drops) */}
          <Pressable onPress={alRecargar} accessibilityRole="button">
            <Text style={{ fontFamily: F.media, fontSize: 11, color: '#8A8A8A' }}>
              {diag.aprox ? 'Sin ubicación exacta' : diag.lat ? `Buscando en ${diag.lat.toFixed(4)}, ${diag.lng.toFixed(4)}${diag.precision ? ` (±${diag.precision} m)` : ''}` : 'Esperando ubicación'}
              {` · ${diag.cerca ?? '–'} a 3 km · ${diag.ciudad ?? '–'} en la ciudad`}
              {diag.errorCerca || diag.errorCiudad ? ` · error: ${diag.errorCerca || diag.errorCiudad}` : ''}
              {diag.hora ? ` · ${diag.hora}` : ''} · tocar para recargar
            </Text>
          </Pressable>
        </View>
      ) : filas}
    </>
  );
  // ¿Estás dentro de un patio o mall? Se muestra su plano en vez del mapa de calles
  const enLugar = visita ? null : lugarDe(pos, lugares);
  if (enLugar) marcarVisitado(enLugar.id);
  // Si estás en un patio o mall CON drops, solo aparece un botón chico; el plano se abre al tocarlo (nunca solo)
  const bloqueLugar = enLugar && dropsEnLugar(enLugar) > 0 ? (
    <Pressable onPress={() => alAbrirLugar(enLugar)} accessibilityRole="button"
      style={{ alignSelf: 'flex-start', marginHorizontal: 16, marginTop: 10, minHeight: 36, paddingHorizontal: 14, borderRadius: 16, backgroundColor: C.negro, justifyContent: 'center' }}>
      <Text style={{ fontFamily: F.negrita, fontSize: 13, color: '#FFFFFF' }}>🏬 {t(`Estás en ${enLugar.nombre}`, `At ${enLugar.nombre}`)} · {t('Ver plano', 'Floor plan')} →</Text>
    </Pressable>
  ) : null;
  const bloqueBarrios = (
    <>
      <SelectorBarrios barrios={barrios} vista={visita} alElegir={alVisitar} flotante={false} titulo={t('¿A qué barrio vas?', '¿A qué barrio vas? Pick a barrio')} />
      {visita ? (
        <View style={{ marginHorizontal: 16, marginTop: 8, backgroundColor: C.papel, borderWidth: 2, borderColor: C.azul, borderRadius: R(16), padding: 10 }}>
          <Text style={{ fontFamily: F.media, fontSize: 13 }}>
            {t(`Estás viendo los drops de ${visita.nombre}. Cuando llegues, la app vuelve sola a "Aquí" y se activa tu QR en cada local.`,
               `Estás viendo los drops de ${visita.nombre}. When you get there, la app vuelve a "Aquí" y tu QR se activa.`)}
          </Text>
        </View>
      ) : null}

    </>
  );
  const bloqueFrase = (
    <>
      <View style={{ marginHorizontal: 16, marginTop: 14, backgroundColor: fondoBanner('frase'), borderRadius: R(16), padding: 16, gap: 10, borderWidth: bannerClaro('frase') ? 1 : 0, borderColor: C.borde }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <FraseGlosario texto={f.tag} style={{ ...letrista, fontSize: 16, color: acentoBanner('frase') }} />
          <Pressable onPress={() => setI(i + 1)} accessibilityRole="button" accessibilityLabel="Otra sugerencia"
            style={{ height: 32, paddingHorizontal: 12, borderRadius: R(16), borderWidth: 1.5, borderColor: bannerClaro('frase') ? '#11111166' : '#FFFFFF66', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.negrita, fontSize: 12, color: tintaBanner('frase') }}>{t('Otra', "Siguiente")}</Text>
          </Pressable>
        </View>
        <FraseGlosario texto={f.texto} style={{ ...letrista, fontSize: 20, lineHeight: 26, color: tintaBanner('frase'), minHeight: 78 }} />
        {f.drop && (
          <Pressable onPress={() => alAbrir(f.drop)} style={{ alignSelf: 'flex-start', height: 40, paddingHorizontal: 16, borderRadius: R(16), backgroundColor: bannerClaro('frase') ? C.negro : C.amarillo, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.negrita, fontSize: 14, color: bannerClaro('frase') ? C.amarillo : C.negro }}>{t('Ir al drop →', "Ver drop →")}</Text>
          </Pressable>
        )}
      </View>

    </>
  );
  const bloqueDrops = (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingTop: 18 }}>
        {CATEGORIAS.map((c) => <Pildora key={c.id} texto={tur ? categoriaTur(c.id, lang) || c.texto : c.texto} categoria={c.id} activa={filtro === c.id} onPress={() => setFiltro(c.id)} />)}
      </ScrollView>
      {selectorDistancia}

      <View style={{ marginTop: 14 }}>
        <Ola color={fondoBanner('cerca')} abajo={false} />
        <View style={{ backgroundColor: fondoBanner('cerca'), paddingTop: 4, paddingBottom: 18, gap: 12 }}>
          <Text style={{ ...letrista, fontSize: 24, color: acentoBanner('cerca'), paddingHorizontal: 20 }}>{t('CERCA DE TI', "CERCA · NEAR YOU")}</Text>
          {visibles.length === 0 && (
            <Text style={{ fontFamily: F.media, color: tintaBanner('cerca'), paddingHorizontal: 20 }}>{t(`No hay drops de ${textoCategoria(filtro).toLowerCase()} ahora. Vuelve más rato.`, "No drops acá right now. Vuelve más rato.")}</Text>
          )}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 16, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 6 }}>
            {visibles.map((d, k) => (
              sobrio() ? (
              <Pressable key={d.drop_id} onPress={() => alAbrir(d)} style={{ width: 216, backgroundColor: C.papel, borderWidth: 2.5, borderColor: C.borde, borderRadius: R(16), padding: 14, gap: 6 }}>
                <EtiquetaPrecio valor={d.tipo === 'sorpresa' ? '¿?' : precio(d.precio)} giro={k % 2 ? '-4deg' : '5deg'} />
                <Text style={{ fontFamily: F.negrita, fontSize: 12, color: C.rojoTexto, textTransform: 'uppercase' }}>{tur ? categoriaTur(d.categoria, lang) || textoCategoria(d.categoria) : textoCategoria(d.categoria)} · {t('quedan', "quedan:")} {d.quedan}</Text>
                <Text style={{ fontFamily: F.negrita, fontSize: 17 }} numberOfLines={1}>{d.local_nombre}</Text>
                <FraseGlosario texto={(d.frase || d.titulo).toUpperCase()} colorAyuda={C.rojoTexto} numberOfLines={3} style={{ ...letrista, fontSize: 14, lineHeight: 18 }} />
                <Text style={{ fontFamily: F.media, fontSize: 13, color: C.gris }}>
                  {cuad(d.cuadras)} · {t('hasta las', "hasta")} {new Date(d.termina_at).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}
                </Text>
                {d.tipo === 'grupal' && d.nivel_actual ? <Text style={{ fontFamily: F.negrita, fontSize: 13, color: C.azul }}>{t('Nivel actual', "Ahora")}: {d.nivel_actual}</Text> : null}
              </Pressable>
              ) : (
              <Pressable key={d.drop_id} onPress={() => alAbrir(d)} style={{ width: 236, borderWidth: 3, borderColor: C.borde, backgroundColor: C.papel, shadowColor: C.sombra, shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0 }}>
                <View style={{ height: 118, borderBottomWidth: 3, borderColor: C.borde, overflow: 'hidden', padding: 10, justifyContent: 'flex-start' }}>
                  <PuntosPop color={k % 2 ? C.azul : C.rojo} fondo={k % 2 ? '#DDE8F6' : '#FFE3E3'} />
                  <GloboPop>
                    <FraseGlosario texto={d.frase || d.titulo} colorAyuda={C.rojoTexto} numberOfLines={3} style={{ fontFamily: F.negrita, fontSize: 13, lineHeight: 16, textTransform: 'uppercase' }} />
                  </GloboPop>
                  <Estallido texto={d.tipo === 'sorpresa' ? '¿?' : precio(d.precio) || ONOMATOPEYAS[k % ONOMATOPEYAS.length]} tam={66} style={{ position: 'absolute', right: 4, bottom: 2 }} />
                </View>
                <View style={{ padding: 10, gap: 3 }}>
                  <Text style={{ fontFamily: F.negrita, fontSize: 11, color: C.rojoTexto, textTransform: 'uppercase' }}>{tur ? categoriaTur(d.categoria, lang) || textoCategoria(d.categoria) : textoCategoria(d.categoria)} · {t('quedan', "quedan:")} {d.quedan}</Text>
                  <Text style={{ ...letrista, fontSize: 18 }} numberOfLines={1}>{d.local_nombre}</Text>
                  <Text style={{ fontFamily: F.media, fontSize: 12, color: C.gris }}>
                    {cuad(d.cuadras)} · {t('hasta las', "hasta")} {new Date(d.termina_at).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                  {d.tipo === 'grupal' && d.nivel_actual ? <Text style={{ fontFamily: F.negrita, fontSize: 12, color: C.azul }}>{t('Nivel actual', "Ahora")}: {d.nivel_actual}</Text> : null}
                </View>
              </Pressable>
              )
            ))}
          </ScrollView>
        </View>
        <Ola color={fondoBanner('cerca')} />
      </View>

    </>
  );

  return (
    <View style={{ flex: 1 }}>
    <ScrollView showsVerticalScrollIndicator={false} ref={scroll} contentContainerStyle={{ paddingBottom: moderno && !destino && paseo ? 170 : 110 }}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={async () => { setRefrescando(true); await alRefrescar(); setRefrescando(false); }} />}>
      {moderno ? cabeceraModerna : (
        <>
      <View style={{ backgroundColor: fondoBanner('cabecera'), paddingHorizontal: 18, paddingTop: 10, paddingBottom: 4 }}>
        <FondoBauhaus variante="inicio" />
        <Logo ancho={190} claro={!bannerClaro('cabecera')} style={{ marginLeft: 22, marginTop: 4, marginBottom: 2 }} />
        <Text style={{ fontFamily: F.negrita, fontSize: 13, lineHeight: 17, marginLeft: 22, width: 190, color: tintaBanner('cabecera') }}>{visita ? t(`Vas a ${visita.nombre} · ${visita.comuna}`, `Going to ${visita.nombre} · ${visita.comuna}`) : t(`${lugar} · tu barrio te tiene ofertas`, `${lugar} · ofertas like a local`)}</Text>
        <Pressable onPress={() => setVerIdiomas(!verIdiomas)} accessibilityRole="button" accessibilityLabel="Idioma · Language"
          style={{ position: 'absolute', right: 68, top: 14, height: 44, paddingHorizontal: 12, borderRadius: R(16), borderWidth: 2.5, borderColor: C.borde, backgroundColor: tur ? C.negro : C.papel, justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.negrita, fontSize: 12, color: tur ? C.amarillo : C.negro }}>{tur ? `🌍 ${lang.toUpperCase()}` : 'Tourist?'}</Text>
        </Pressable>
        {verIdiomas ? <SelectorIdioma alElegir={() => setVerIdiomas(false)} style={{ paddingLeft: 26, paddingTop: 8, paddingBottom: 6 }} /> : null}
        <Pressable onPress={alAyuda} accessibilityRole="button" accessibilityLabel={t('¿Cómo funciona Dropper?', "¿Cómo funciona Dropper?")}
          style={{ position: 'absolute', right: 16, top: 14, minWidth: 44, height: 44, paddingHorizontal: 14, borderRadius: R(16), borderWidth: 2.5, borderColor: C.borde, backgroundColor: C.papel, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ ...letrista, fontSize: 20 }}>?</Text>
        </Pressable>
      </View>
      <Ola color={fondoBanner('cabecera')} />
        </>
      )}

      {lejos ? (
        <View style={{ marginHorizontal: 16, marginBottom: 6, backgroundColor: C.papel, borderWidth: 2, borderColor: C.borde, borderRadius: R(16), padding: 10 }}>
          <Text style={{ fontFamily: F.media, fontSize: 13 }}>
            {b && barrioActual.dentro && (!barrioLejos || barrioLejos === b.nombre)
              // Estás en el barrio, pero no hay drops dentro de la distancia que elegiste
              ? t(`No hay drops a menos de ${textoRadio} de ti. Te mostramos los más cercanos de ${b.nombre}.`, `No drops within ${textoRadio}. Showing the closest in ${b.nombre}.`)
              : t(`No hay drops cerca de ti: te mostramos los de ${barrioLejos || nombreBarrio}. Para canjear, tienes que llegar al local.`,
                  `No drops cerca de ti: these are the ones de ${barrioLejos || nombreBarrio}. Para canjear, tienes que estar en el local.`)}
          </Text>
          {radio < 3000 ? (
            <Pressable onPress={() => alCambiarRadio(radio < 1000 ? 1000 : 3000)} accessibilityRole="button" style={{ alignSelf: 'flex-start', marginTop: 6 }}>
              <Text style={{ fontFamily: F.negrita, fontSize: 13, color: C.azul, textDecorationLine: 'underline' }}>{t(`Buscar hasta ${radio < 1000 ? '10' : '30'} cuadras`, 'Search farther')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {avisoQr === 'sin_drops' && (
        <View style={{ marginHorizontal: 16, marginTop: 12, backgroundColor: C.papel, borderWidth: 2.5, borderColor: C.azul, borderRadius: R(16), padding: 14, gap: 8 }}>
          <Text style={{ ...letrista, fontSize: 17 }}>{t('¡BIENVENIDO A DROPPER!', '¡BIENVENIDO! WELCOME TO DROPPER')}</Text>
          <Text style={{ fontFamily: F.normal, fontSize: 14 }}>
            {t('Este local no tiene un drop en vivo justo ahora. Mira abajo lo que hay en el barrio, y vuelve más rato: los locales sueltan ofertas durante el día.',
               'Este local no tiene drop right now. Mira lo que hay en el barrio abajo y vuelve más rato: los locales sueltan ofertas all day.')}
          </Text>
          <Boton texto={t('Entendido', 'Ok, ¡bacán!')} fondo={C.papel} color={C.negro} onPress={alCerrarAvisoQr} />
        </View>
      )}

      {(avisos === 'pendiente' || avisos === 'bloqueado') && (
        <View style={{ marginHorizontal: 16, marginTop: 12, backgroundColor: C.papel, borderWidth: 2.5, borderColor: C.borde, borderRadius: R(16), padding: 14, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke={C.rojo} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no">
              <Path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />
            </Svg>
            <Text style={{ ...letrista, fontSize: 17, flex: 1 }}>{t('¿TE AVISAMOS CUANDO SUELTEN UN DROP CERCA?', "¿TE AVISAMOS WHEN UN DROP SALE CERCA?")}</Text>
          </View>
          <Text style={{ fontFamily: F.normal, fontSize: 14 }}>
            {avisos === 'bloqueado'
              ? t('Tienes las notificaciones apagadas para Dropper. Actívalas en Ajustes del teléfono → Dropper → Notificaciones.', "Las notifications están off para Dropper. Actívalas en Settings → Dropper → Notifications.")
              : t('Cuando un local a pocas cuadras suelta un drop y cuando llegas a su puerta con tu QR listo. Máximo 3 al día y nunca de noche.', "Cuando un local a pocas cuadras suelta un drop, y cuando llegas a su puerta con tu QR listo. Max 3 al día, nunca de noche.")}
          </Text>
          {avisoMotivo === 'no_soportado' ? (
            <Text style={{ fontFamily: F.negrita, fontSize: 13, color: C.rojoTexto }}>{t('Este teléfono no puede recibir avisos en la versión de prueba. Funcionarán en la app de la tienda.', "Este phone no recibe avisos en la versión de prueba. Van a funcionar en la app de la tienda.")}</Text>
          ) : avisoMotivo === 'error' ? (
            <Text style={{ fontFamily: F.negrita, fontSize: 13, color: C.rojoTexto }}>{t('No pudimos activarlos. Prueba de nuevo en un rato.', "No se pudieron activar. Try again en un rato.")}</Text>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {avisos === 'pendiente' && <Boton texto={t('Avísame', "Avísame · Ping me")} fondo={C.rojo} onPress={alPrenderAvisos} />}
            <Boton texto={t('Ahora no', "Ahora no")} fondo={C.papel} color={C.negro} onPress={alCerrarAvisos} />
          </View>
        </View>
      )}

      {moderno ? (
        <>
          {destino ? (
            <View style={{ paddingTop: 10 }}>
              <Pressable onPress={() => { setElegido(null); alCerrarRuta(); }} accessibilityRole="button"
                style={{ alignSelf: 'flex-start', marginLeft: 16, height: 38, paddingHorizontal: 14, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: C.borde, justifyContent: 'center' }}>
                <Text style={{ fontFamily: F.negrita, fontSize: 13 }}>← {t('La carta', 'Back')}</Text>
              </Pressable>
              <Seguro><MiniMapa alto={Math.max(300, Math.round(altoPantalla * 0.5))} pos={pos} yo={pos && !pos.aprox ? pos : null} drops={drops.filter((d) => !d.lejos_marca)} alAbrir={alAbrir} alVerMapa={alVerMapa} t={t} lugares={lugares} alAbrirLugar={alAbrirLugar} destino={destino} alCerrarRuta={() => { setElegido(null); alCerrarRuta(); }} radio={radio} textoRadio={textoRadio} /></Seguro>
              {elegido && destino.nombre === elegido.local_nombre ? (
                <View style={{ marginHorizontal: 16, marginTop: 12, backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: C.borde, padding: 14, gap: 8 }}>
                  <Text style={{ fontFamily: F.negrita, fontSize: 11, letterSpacing: 0.6, color: C.rojoTexto, textTransform: 'uppercase' }}>{cuad(elegido.cuadras)} · {t('quedan', 'left')} {elegido.quedan}</Text>
                  <Text style={{ fontFamily: F.negrita, fontSize: 20, letterSpacing: -0.4 }}>{elegido.local_nombre}</Text>
                  <FraseGlosario texto={elegido.frase || elegido.titulo} colorAyuda={C.rojoTexto} numberOfLines={3} style={{ fontFamily: F.media, fontSize: 14, lineHeight: 18, color: '#444444' }} />
                  <Pressable onPress={() => alAbrir(elegido)} accessibilityRole="button" style={{ height: 46, borderRadius: 14, backgroundColor: C.negro, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontFamily: F.negrita, fontSize: 15, color: '#FFFFFF' }}>{t('Lo quiero', 'Get it')} · {elegido.tipo === 'sorpresa' ? '¿?' : precio(elegido.precio) || 'DROP'}</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          ) : (
            <>
          {botonesMomento}
          {enLugar ? bloqueLugar : null}
          {bloqueHero}
          {vacioSimple}
          {fila('parati', t('Para ti', 'For you'), filaParaTiSimple, (d) => porqueDe[d.drop_id] || cuad(d.cuadras))}
          {bloqueExtras}
          {fila('cerca', lejos ? t('Lo más cercano', 'Closest') : t('A pasos de ti', 'Steps away'), filaCercaSimple, (d) => cuad(d.cuadras))}
          {filaLugares}
          {bloqueOtrosBarrios}
            </>
          )}
        </>
      ) : (
        <>
          {bloqueLugar}
          {filaLugares}
          {bloqueBarrios}
          {bloqueFrase}
          {bloqueDrops}
        </>
      )}

      <View style={{ marginTop: 18 }}>
        <Ola color={fondoBanner('aprendio')} abajo={false} />
        <View style={{ backgroundColor: fondoBanner('aprendio'), paddingHorizontal: 16, paddingBottom: 20, gap: 10 }}>
          <Text style={{ ...letrista, fontSize: 21, color: acentoBanner('aprendio') }}>{t('DROPPER APRENDIÓ QUE…', "DROPPER APRENDIÓ QUE…")}</Text>
          {gustos.length === 0 ? (
            <Text style={{ fontFamily: F.normal, fontSize: 14, color: tintaBanner('aprendio') }}>{t('Todavía te estamos conociendo. Súmate a un drop y aquí aparece lo que te tinca.', "Todavía te estamos conociendo. Súmate a un drop y tus gustos show up here.")}</Text>
          ) : (
            <>
              <Text style={{ fontFamily: F.normal, fontSize: 13, color: tintaBanner('aprendio') }}>{t('Con esto elegimos qué mostrarte primero. Toca uno para apagarlo.', "Con esto te mostramos lo bueno first. Toca uno para apagarlo.")}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {gustos.map((g) => (
                  <Pressable key={g.id} onPress={() => alternar(g)} accessibilityRole="switch" accessibilityState={{ checked: g.activo }}
                    style={{ minHeight: 38, paddingHorizontal: 14, borderRadius: 19, borderWidth: 2.5, borderColor: C.borde, backgroundColor: g.activo ? C.papel : 'transparent', justifyContent: 'center' }}>
                    <Text style={{ fontFamily: F.negrita, fontSize: 13, textDecorationLine: g.activo ? 'none' : 'line-through' }}>{g.etiqueta}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}
        </View>
      </View>
      <Pie style={{ marginBottom: 20 }} />
    </ScrollView>
    {moderno && !destino && paseo && comoLlegar ? (
      <Pressable onPress={() => { registrar(null, 'paseo'); comoLlegar({ ...paseo[paseo.length - 1], nombre: t(`Paseo de ${momento.nombre}: ${paseo.length} drops`, `${momento.nombre} walk: ${paseo.length} drops`), paradas: paseo }); }}
        accessibilityRole="button" style={{ position: 'absolute', left: 14, right: 14, bottom: 86, minHeight: 50, borderRadius: 18, backgroundColor: C.negro, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, shadowColor: '#111111', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 8 }}>
        <Text style={{ fontSize: 18 }}>🚶</Text>
        <Text style={{ fontFamily: F.negrita, fontSize: 14, color: '#FFFFFF', flex: 1 }}>{t(`Arma mi ${momento.nombre} · ${paseo.length} paradas`, `Plan my ${momento.nombre} · ${paseo.length} stops`)}</Text>
        <Text style={{ fontFamily: F.negrita, fontSize: 18, color: C.amarillo }}>→</Text>
      </Pressable>
    ) : null}
    </View>
  );
}
