// Pie de la app: los mismos links que el footer de dropper.site (amarillo, todo en negro)
import React from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { C, F, R } from './tema';
import { useIdioma } from './idioma';
import Logo from './Logo';

const WEB = 'https://dropper.site';
export default function Pie({ style }) {
  const { t } = useIdioma();
  const grupos = [
    [t('DROPPER', 'DROPPER'), [['/conoce/', t('Cómo funciona', 'How it works')], ['/bases/', t('Bases de los drops', 'Drop rules')], ['/conoce/#descargar', t('Descargar', 'Download')]]],
    [t('LOCALES', 'PLACES'), [['/locales/', t('Suma tu local', 'Add your place')], ['https://local.dropper.site', t('Panel de locales', 'Places panel')], ['/locales/terminos/', t('Términos para locales', 'Terms for places')]]],
    [t('AYUDA Y LEGAL', 'HELP & LEGAL'), [['/contacto/', t('Contacto', 'Contact')], ['/terminos/', t('Términos y condiciones', 'Terms')], ['/privacidad/', t('Privacidad', 'Privacy')]]],
  ];
  const abrir = (r) => Linking.openURL(r.startsWith('http') ? r : `${WEB}${r}`).catch(() => {});
  return (
    <View style={[{ marginHorizontal: 16, marginTop: 28, backgroundColor: C.amarillo, borderRadius: R(26), borderWidth: 2, borderColor: C.negro, padding: 20, gap: 18, overflow: 'hidden' }, style]}>
      <View style={{ position: 'absolute', right: -46, top: -46, width: 110, height: 110, borderRadius: 55, backgroundColor: C.rojo }} />
      <View style={{ gap: 8 }}>
        <Logo ancho={130} />
        <Text style={{ fontFamily: F.media, fontSize: 13, color: C.negro, maxWidth: 260 }}>{t('Ofertas cortas de los locales de tu barrio. Pocos cupos, por poco tiempo.', 'Short-lived deals from your neighbourhood.')}</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 16, columnGap: 18 }}>
        {grupos.map(([titulo, links]) => (
          <View key={titulo} style={{ minWidth: 140, flexGrow: 1, gap: 8 }}>
            <Text style={{ fontFamily: F.negrita, fontSize: 11, letterSpacing: 1.6, color: C.negro, opacity: 0.6 }}>{titulo}</Text>
            {links.map(([r, texto]) => (
              <Pressable key={r} onPress={() => abrir(r)} accessibilityRole="link" hitSlop={4}>
                <Text style={{ fontFamily: F.negrita, fontSize: 14, color: C.negro }}>{texto}</Text>
              </Pressable>
            ))}
          </View>
        ))}
      </View>
      <View style={{ borderTopWidth: 2, borderTopColor: C.negro, paddingTop: 10 }}>
        <Text style={{ fontFamily: F.media, fontSize: 12, color: C.negro }}>© {new Date().getFullYear()} Dropper · Santiago de Chile</Text>
      </View>
    </View>
  );
}
