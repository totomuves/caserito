import React from 'react';
import { Text, View } from 'react-native';
import { C, F, precio } from './tema';
import { ArteLocal } from './arteLocal';
import { PosterLugar } from './Poster';

// Pines del mapa en la app (mismos que en la web): lámina chica del local y póster del mall
// escala: 1 de lejos; crece al acercarte con el zoom para ver bien la lámina
export function LaminaPin({ l, d, escala = 1 }) {
  const e = escala;
  return (
    <View style={{ alignItems: 'center', width: Math.round(58 * e) }}>
      {d ? (
        <View style={{ backgroundColor: C.amarillo, borderRadius: 8, paddingHorizontal: Math.round(6 * e), paddingVertical: 1, marginBottom: 2 }}>
          <Text style={{ fontFamily: F.negrita, fontSize: Math.round(10 * e), color: '#111111' }}>{d.tipo === 'sorpresa' ? '¿?' : (precio(d.precio) || 'DROP')}</Text>
        </View>
      ) : null}
      <View style={{ backgroundColor: '#FFFFFF', borderRadius: 8, padding: 2, borderWidth: d ? 2 : 1, borderColor: d ? '#111111' : '#D9D9DF' }}>
        <ArteLocal id={l.id} categoria={l.categoria} pista={l.nombre} ancho={Math.round(36 * e)} alto={Math.round(36 * e)} borde={false} imagen={l.logo_url || (d && d.lamina_url)} />
      </View>
      <Text numberOfLines={1} style={{ fontFamily: F.negrita, fontSize: Math.round(8 * Math.min(e, 1.5)), maxWidth: Math.round(56 * e), marginTop: 1, color: '#111111' }}>{l.nombre}</Text>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#111111', marginTop: 2 }} />
    </View>
  );
}
export function PosterPin({ g }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <PosterLugar lugar={g} ancho={54} compacto />
      <View style={{ width: 0, height: 0, borderLeftWidth: 7, borderRightWidth: 7, borderTopWidth: 9, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: '#111111' }} />
    </View>
  );
}
