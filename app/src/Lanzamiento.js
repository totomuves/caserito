import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { C, F } from './tema';

// Lanzamiento de Dropper. Pasado este día, el aviso y la franja desaparecen solos.
export const LANZAMIENTO = { anio: 2027, mes: 1, dia: 2, lugar: 'Barrio Italia' };
export const CLAVE_LANZAMIENTO = 'dropper_lanzamiento_2027_01_02';

// Días que faltan (0 = hoy es el lanzamiento, negativo = ya pasó)
export function diasLanzamiento(ahora = new Date()) {
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const dia = new Date(LANZAMIENTO.anio, LANZAMIENTO.mes - 1, LANZAMIENTO.dia);
  return Math.round((dia - hoy) / 86400000);
}
export const lanzamientoActivo = () => diasLanzamiento() >= 0;

const sombra = (n) => ({ shadowColor: C.negro, shadowOffset: { width: n, height: n }, shadowOpacity: 1, shadowRadius: 0, elevation: n });

// Aviso grande: aparece una sola vez
export function AvisoLanzamiento({ t = (a) => a, alCerrar }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 420, easing: Easing.out(Easing.back(1.5)), useNativeDriver: true }).start(); }, []);
  const dias = diasLanzamiento();
  const hoy = dias === 0;
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 6000, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <Animated.View accessibilityViewIsModal style={{ width: '100%', maxWidth: 360, backgroundColor: C.amarillo, borderWidth: 3, borderColor: C.negro, padding: 22, overflow: 'hidden', ...sombra(6), opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }}>
        <View style={{ position: 'absolute', right: -40, top: -40, width: 120, height: 120, borderRadius: 60, backgroundColor: C.rojo }} />
        <Text style={{ alignSelf: 'flex-start', fontFamily: F.negrita, fontSize: 11, letterSpacing: 1, color: C.amarillo, backgroundColor: C.negro, paddingHorizontal: 8, paddingVertical: 4 }}>{t('LANZAMIENTO', 'LAUNCH')}</Text>
        <Text style={{ fontFamily: F.negrita, fontSize: 32, lineHeight: 32, marginTop: 12, color: C.negro }}>{hoy ? t('¡ES HOY!', "IT'S TODAY!") : t('SÁBADO 2 DE ENERO', 'SATURDAY, JANUARY 2')}</Text>
        <Text style={{ fontFamily: F.negrita, fontSize: 15, lineHeight: 20, marginTop: 10, color: C.negro }}>
          {hoy ? t(`Dropper parte hoy en ${LANZAMIENTO.lugar}: hay drops en todo el barrio.`, `Dropper launches today in ${LANZAMIENTO.lugar}.`)
            : t(`Dropper parte en ${LANZAMIENTO.lugar}. Ese día hay drops en todo el barrio.`, `Dropper launches in ${LANZAMIENTO.lugar}, with drops all over the neighborhood.`)}
        </Text>
        {!hoy ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }}>
            <Text style={{ fontFamily: F.negrita, fontSize: 24, backgroundColor: '#FFFFFF', borderWidth: 2.5, borderColor: C.negro, paddingHorizontal: 10, paddingVertical: 4, ...sombra(3) }}>{dias}</Text>
            <Text style={{ fontFamily: F.negrita, fontSize: 13, color: C.negro }}>{dias === 1 ? t('día para el lanzamiento', 'day to launch') : t('días para el lanzamiento', 'days to launch')}</Text>
          </View>
        ) : null}
        <Pressable onPress={alCerrar} accessibilityRole="button" style={{ marginTop: 18, minHeight: 48, backgroundColor: C.negro, alignItems: 'center', justifyContent: 'center', shadowColor: C.azul, shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }}>
          <Text style={{ fontFamily: F.negrita, fontSize: 15, color: C.amarillo }}>{t('Entendido', 'Got it')}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

// Franja chica en Inicio hasta el día del lanzamiento
export function FranjaLanzamiento({ t = (a) => a }) {
  const dias = diasLanzamiento();
  if (dias < 0) return null;
  return (
    <View accessibilityRole="text" style={{ marginHorizontal: 16, marginTop: 10, backgroundColor: C.negro, borderWidth: 3, borderColor: C.negro, paddingHorizontal: 12, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, shadowColor: C.rojo, shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 }}>
      <Text style={{ flex: 1, fontFamily: F.negrita, fontSize: 14, color: C.amarillo }} numberOfLines={1}>
        {dias === 0 ? t(`Hoy es el lanzamiento · ${LANZAMIENTO.lugar}`, `Launch day · ${LANZAMIENTO.lugar}`) : t('Lanzamiento · sáb 2 de enero', 'Launch · Sat Jan 2')}
      </Text>
      {dias > 0 ? <Text style={{ fontFamily: F.negrita, fontSize: 12, color: C.negro, backgroundColor: C.amarillo, paddingHorizontal: 8, paddingVertical: 3 }}>{dias === 1 ? t('FALTA 1 DÍA', '1 DAY LEFT') : t(`FALTAN ${dias} DÍAS`, `${dias} DAYS LEFT`)}</Text> : null}
    </View>
  );
}
