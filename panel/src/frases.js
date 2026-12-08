// Frases con modismos del país de la cocina. Tono de guiño cariñoso y entretenido, nunca de burla.
// El dueño elige una (o toca "Otra frase") y la aprueba antes de publicar.
// Variables: {p} producto, {$} precio, {n} cupo, {h} hora de término.

export const COCINAS = [
  'Chilena', 'Mapuche', 'Rapa Nui', 'Venezolana', 'Peruana', 'Colombiana', 'Mexicana', 'Argentina', 'Uruguaya', 'Paraguaya',
  'Boliviana', 'Ecuatoriana', 'Cubana', 'Dominicana', 'Puertorriqueña', 'Haitiana', 'Brasileña', 'Costarricense', 'Panameña',
  'Salvadoreña', 'Guatemalteca', 'Hondureña', 'Nicaragüense', 'Italiana', 'Española', 'Portuguesa', 'Francesa', 'Inglesa',
  'Estadounidense', 'Alemana', 'Polaca', 'Rusa', 'Ucraniana', 'Griega', 'Turca', 'Árabe', 'Marroquí', 'Israelí', 'Persa',
  'Etíope', 'Senegalesa', 'India', 'China', 'Japonesa', 'Coreana', 'Tailandesa', 'Vietnamita', 'Filipina', 'Indonesia', 'Otra',
];

const PLANTILLAS = {
  Chilena: [
    'Dropper, {p} a {$}, ¡al tiro que se acaba!',
    'Está la media promo: {p} a {$} hasta las {h}.',
    'Cachai que quedan {n} no más. ¡Ven altiro por tu {p}!',
    '¡Pulento! {p} a {$}. Hay {n} y se van más rápido que micro vacía.',
    'Ya po, date una vuelta: {p} a {$}. Después no digai que no te avisamos.',
    '¡Está filete! {p} a {$} hasta las {h}. Trae a la polola, al pololo o a la mamá.',
    'Caserito, esto es pa’ ponerse: {p} a {$}. Quedan {n}.',
    'Salida de la pega aprobada: {p} a {$} hasta las {h}.',
  ],
  Mapuche: [
    '¡Mari mari, caserito! {p} a {$}. Quedan {n}.',
    'Chaltu may por pasar: {p} a {$} hasta las {h}.',
    'Ven con tu gente: {p} a {$}, que se acaba.',
  ],
  'Rapa Nui': [
    '¡Iorana! {p} a {$}. Quedan {n}.',
    'Maururu por venir: {p} a {$} hasta las {h}.',
    'Ritmo de isla, precio de barrio: {p} a {$}.',
  ],
  Venezolana: [
    '¡Epa, chamo! {p} a {$}. Está burda de bueno, quedan {n}.',
    'Pana, esto está demasiado chévere: {p} a {$} hasta las {h}.',
    '¡Qué molleja de precio! {p} a {$}, vente antes que se acabe.',
    '¡Na’ guará! {p} a {$}. Ni tu abuela lo vendía tan barato.',
    'Chamo, trae a tu jeva o a tu jevo: {p} a {$} hasta las {h}.',
    'Está fino, mi pana: {p} a {$}. Quedan {n}, ¡vente rapidito!',
  ],
  Peruana: [
    'Causa, {p} a {$}: está de chuparse los dedos. Solo {n}.',
    'Habla, causita: {p} a precio bacán hasta las {h}.',
    'Está paja: {p} a {$}. ¡No te lo pierdas!',
    '¡Está bravazo! {p} a {$}. Al toque, que vuela.',
    'Trae a tu flaca o a tu flaco: {p} a {$} hasta las {h}.',
    'Ya, mi causa, no te hagas el loco: {p} a {$}, quedan {n}.',
  ],
  Colombiana: [
    '¡Qué nota, parce! {p} a {$}, quedan poquitos.',
    'Parcero, esto está bacanísimo: {p} a {$} hasta las {h}.',
    '¡Hágale, que se acaba! {p} a {$}.',
    'Mi llave, venga le cuento: {p} a {$}. Pero de una, que vuela.',
    'Plan con su amorcito: {p} a {$} hasta las {h}. ¡Eso está una nota!',
    'Quedan {n}, mi rey. {p} a {$}. ¡No me lo deje pasar!',
  ],
  Mexicana: [
    '¡Hay un drop bien chingón! {p} a {$} hasta las {h}.',
    '¿Qué onda? {p} a precio de cuates, nomás {n}.',
    'Órale, se está yendo el {p}. ¡Ándale, a {$}!',
    '¡Qué padre! {p} a {$}. Aguas, que quedan {n}.',
    'Está bien chido: {p} a {$}. Jálale con tu morra o tu vato.',
    'Ahorita es ahorita: {p} a {$} hasta las {h}.',
  ],
  Argentina: [
    '¡Che, mirá esto! {p} a {$}, quedan {n}.',
    'Está re bueno: {p} a {$} hasta las {h}.',
    'Posta, {p} a {$}. ¡Vení antes que vuele!',
    '¡Una masa! {p} a {$}. Traé a tu novia, a tu novio o a tu suegra.',
    'Qué copado: {p} a {$}. Son {n} nomás, dale que va.',
    'Bárbaro, che: {p} a {$} hasta las {h}. Sin vueltas.',
  ],
  Uruguaya: [
    '¡Está de más, bo! {p} a {$}, quedan {n}.',
    'Tá, te lo dejo fácil: {p} a {$} hasta las {h}.',
    '¡Vamo arriba! {p} a {$} antes que se termine.',
    'Está buenazo, bo: {p} a {$}. Traé el mate y la compañía.',
  ],
  Paraguaya: [
    '¡Mba’éichapa, che ra’a! {p} a {$}. Quedan {n}.',
    'Está porã: {p} a {$} hasta las {h}.',
    '¡Vamo, que se acaba! {p} a {$}, che ra’a.',
  ],
  Boliviana: [
    '¡Jallalla, caserito! {p} a {$}. Solo {n}.',
    'Está macanudo: {p} a {$} hasta las {h}.',
    '¡Apurate, cumpa! {p} a {$}, quedan poquitos.',
    '¡Ya pues, cumpita! {p} a {$}. Rico nomás está.',
  ],
  Ecuatoriana: [
    '¡Qué bacán, ñaño! {p} a {$}. Quedan {n}.',
    'De ley que te gusta: {p} a {$} hasta las {h}.',
    '¡Chévere, mijo! {p} a {$}, ven nomás.',
    '¡Qué bestia, ñaño! {p} a {$}. Ya mismo se acaba.',
  ],
  Cubana: [
    '¡Qué volá, asere! {p} a {$}. Quedan {n}.',
    'Esto está en talla: {p} a {$} hasta las {h}.',
    '¡Dale, que se acaba! {p} a {$}, mi socio.',
    'Está escapao, mi hermano: {p} a {$}. ¡Échale, que vuela!',
  ],
  Dominicana: [
    '¡Klk! {p} a {$}, quedan {n} nomás.',
    'Eso está chévere, manito: {p} a {$} hasta las {h}.',
    '¡Dale, que se va! {p} a {$}.',
    '¡Qué chulo! {p} a {$}. Tá to’, ven con tu jevi.',
  ],
  Puertorriqueña: [
    '¡Wepa! {p} a {$}. Quedan {n}.',
    'Está brutal, boricua: {p} a {$} hasta las {h}.',
    '¡Ay, bendito, que se acaba! {p} a {$}.',
  ],
  Haitiana: [
    'Sak pase! {p} a {$}. Quedan {n}.',
    'Li bon anpil: {p} a {$} hasta las {h}.',
    'Vini vit! {p} a {$} antes que se acabe.',
    'Bon apeti! {p} a {$}. Ann ale!',
  ],
  Brasileña: [
    'Que legal! {p} a {$}, quedan {n}.',
    'Tá demais: {p} a {$} hasta las {h}. Bora!',
    'Nossa! {p} a {$}. Vem logo!',
    'Delícia! {p} a {$}. Corre que acaba!',
    'Traz o mozão: {p} a {$} hasta las {h}.',
  ],
  Costarricense: [
    '¡Pura vida! {p} a {$}. Quedan {n}.',
    '¡Qué tuanis, mae! {p} a {$} hasta las {h}.',
    'Está demasiado chiva: {p} a {$}. ¡Diay, venga!',
  ],
  Panameña: [
    '¡Qué xopá! {p} a {$}. Quedan {n}.',
    'Está buenaxo, fren: {p} a {$} hasta las {h}.',
    '¡Juega vivo, que se acaba! {p} a {$}.',
  ],
  Salvadoreña: [
    '¡Qué chivo! {p} a {$}. Quedan {n}.',
    '¡Puchica, qué precio! {p} a {$} hasta las {h}.',
    '¡Vaya pues! {p} a {$}, antes que se acabe.',
  ],
  Guatemalteca: [
    '¡Qué chilero! {p} a {$}. Quedan {n}.',
    '¡Púchica, se acaba! {p} a {$} hasta las {h}.',
    'Va pues, vos: {p} a {$}. ¡Venite!',
  ],
  Hondureña: [
    '¡Qué macizo! {p} a {$}. Quedan {n}.',
    'Vaya pues, maje: {p} a {$} hasta las {h}.',
    '¡Cheque! {p} a {$}, antes que se acabe.',
  ],
  Nicaragüense: [
    '¡Ideay! {p} a {$}. Quedan {n}.',
    '¡Tuanis, chele! {p} a {$} hasta las {h}.',
    '¡Dale pues, que se va! {p} a {$}.',
  ],
  Italiana: [
    '¡Mamma mia! {p} a {$}. Quedan {n}, andiamo!',
    'Che buono: {p} a {$} hasta las {h}. ¡Ecco!',
    'Avanti, caserito: {p} a {$}. Basta così, se acaba.',
    'Dai, dai! {p} a {$}. Más rápido que una Vespa.',
    'Amore mio, ¿vamos? {p} a {$} hasta las {h}.',
  ],
  Española: [
    '¡Qué guay! {p} a {$}, quedan {n}.',
    'Esto mola un montón: {p} a {$} hasta las {h}.',
    '¡Venga, vamos! {p} a {$} antes de que vuele.',
    '¡Qué pasada, tío! {p} a {$}. Ojo, que quedan {n}.',
  ],
  Portuguesa: [
    'Que fixe! {p} a {$}. Quedan {n}.',
    'Bom apetite: {p} a {$} hasta las {h}.',
    'Vá lá, despacha-te! {p} a {$}.',
  ],
  Francesa: [
    'Oh là là! {p} a {$}. Solo {n}.',
    'C’est magnifique: {p} a {$} hasta las {h}.',
    'Allez, allez! {p} a {$}, et voilà.',
    'Mon amour, ¿vamos? {p} a {$}. C’est trop bon.',
    'Vite, vite! {p} a {$}. Ça vaut le coup.',
  ],
  Inglesa: [
    'Lovely! {p} a {$}. Solo {n}, cheers.',
    'Brilliant: {p} a {$} hasta las {h}.',
    'Fancy a {p}? A {$}, quedan {n}.',
    'Cracking deal: {p} a {$}. Mind the clock, ¡hasta las {h}!',
  ],
  Estadounidense: [
    'Awesome deal: {p} a {$}. Quedan {n}!',
    'Yummy: {p} a {$} hasta las {h}.',
    'Grab it! {p} a {$}, antes que se acabe.',
    'No way! {p} a {$}. Date night approved.',
  ],
  Alemana: [
    'Wunderbar! {p} a {$}. Quedan {n}.',
    'Prost, caserito: {p} a {$} hasta las {h}.',
    'Schnell, schnell! {p} a {$}, se acaba.',
    'Lecker! {p} a {$}. Puntual como reloj alemán: hasta las {h}.',
  ],
  Polaca: [
    'Pyszne! {p} a {$}. Quedan {n}.',
    'Smacznego: {p} a {$} hasta las {h}.',
    'Szybko! {p} a {$}, que se acaba.',
  ],
  Rusa: [
    'Vkusno! {p} a {$}. Quedan {n}.',
    'Davai, davai! {p} a {$} hasta las {h}.',
    'Priyatnogo appetita: {p} a {$}.',
  ],
  Ucraniana: [
    'Smachno! {p} a {$}. Quedan {n}.',
    'Chudovo: {p} a {$} hasta las {h}.',
    'Smachnoho: {p} a {$}, antes que vuele.',
  ],
  Griega: [
    'Opa! {p} a {$}. Solo {n}.',
    'Kalí órexi: {p} a {$} hasta las {h}.',
    'Éla, éla! {p} a {$} antes que vuele.',
    'Yamas! {p} a {$}. Poli kalo, quedan {n}.',
  ],
  Turca: [
    'Afiyet olsun! {p} a {$}. Quedan {n}.',
    'Çok güzel: {p} a {$} hasta las {h}.',
    'Hadi! {p} a {$}, que se acaba.',
    'Buyrun, caserito: {p} a {$}. Harika!',
  ],
  Árabe: [
    'Yalla, yalla! {p} a {$}. Quedan {n}.',
    'Sahtein: {p} a {$} hasta las {h}.',
    'Habibi, este precio no se repite: {p} a {$}.',
    'Ahlan wa sahlan: {p} a {$}. Tfaddal, quedan {n}.',
  ],
  Marroquí: [
    'Bsaha! {p} a {$}. Quedan {n}.',
    'Zwin bezzaf: {p} a {$} hasta las {h}.',
    'Yalla, caserito: {p} a {$}, que se acaba.',
  ],
  Israelí: [
    'Sababa! {p} a {$}. Quedan {n}.',
    'Be’teavon: {p} a {$} hasta las {h}.',
    'Achla precio: {p} a {$}. ¡Yalla!',
  ],
  Persa: [
    'Nooshe jan! {p} a {$}. Quedan {n}.',
    'Kheili khoobe: {p} a {$} hasta las {h}.',
    'Zood bash! {p} a {$}, que se acaba.',
  ],
  Etíope: [
    'Enibla! {p} a {$}. Quedan {n}.',
    'Betam tiru: {p} a {$} hasta las {h}.',
    'Para compartir, como manda la injera: {p} a {$}.',
  ],
  Senegalesa: [
    'Nanga def? {p} a {$}. Quedan {n}.',
    'Neex na! {p} a {$} hasta las {h}.',
    'Jërëjëf por venir: {p} a {$}.',
  ],
  India: [
    'Bahut badhiya! {p} a {$}, quedan {n}.',
    'Chalo, chalo: {p} a {$} hasta las {h}.',
    'Ekdum fresco: {p} a {$}. ¡Ven por el tuyo!',
    'Jaldi karo! {p} a {$}. Ekdum mast.',
  ],
  China: [
    'Hǎo chī! {p} a {$}. Quedan {n}.',
    'Jiāyóu, caserito: {p} a {$} hasta las {h}.',
    'Precio de buena suerte: {p} a {$}. Solo {n}.',
    'Kuài lái! {p} a {$}. Tài bàng le.',
  ],
  Japonesa: [
    'Oishii! {p} a {$}. Solo {n}, hayaku!',
    'Itadakimasu: {p} a {$} hasta las {h}.',
    'Sugoi: {p} a {$}. ¡Ven antes que se acabe!',
    'Irasshaimase! {p} a {$}. Yatta, quedan {n}.',
  ],
  Coreana: [
    'Daebak! {p} a {$}. Quedan {n}.',
    'Masisseoyo: {p} a {$} hasta las {h}.',
    'Ppalli ppalli! {p} a {$} antes que vuele.',
    'Plan de K-drama para dos: {p} a {$}. Jjang!',
  ],
  Tailandesa: [
    'Aroi mak! {p} a {$}. Solo {n}.',
    'Sabai sabai: {p} a {$} hasta las {h}.',
    'Mai pen rai con el precio: {p} a {$}.',
    'Rew rew! {p} a {$}. Chok dee, quedan {n}.',
  ],
  Vietnamita: [
    'Ngon quá! {p} a {$}. Quedan {n}.',
    'Đi nào, caserito: {p} a {$} hasta las {h}.',
    'Ăn ngon nhé: {p} a {$}, se acaba.',
    'Nhanh lên! {p} a {$}. Quedan {n}.',
  ],
  Filipina: [
    'Masarap! {p} a {$}. Quedan {n}.',
    'Kain tayo! {p} a {$} hasta las {h}.',
    'Ang mura! {p} a {$}, que se acaba.',
  ],
  Indonesia: [
    'Enak sekali! {p} a {$}. Quedan {n}.',
    'Selamat makan: {p} a {$} hasta las {h}.',
    'Ayo, cepat! {p} a {$}.',
  ],
  Otra: [
    '{p} a {$} hasta las {h}. ¡Quedan {n}!',
    'Hoy en el barrio: {p} a {$}. Solo {n}.',
    'Pasa por tu {p} a {$} antes de las {h}.',
  ],
};

// Frases entretenidas para cualquier local: con la pareja, los amigos, la pega o solo.
// Se mezclan con las de la cocina cuando el dueño toca "Otra frase".
const SITUACIONES = [
  'Plan pa’ dos: {p} a {$}. Tú pones la compañía, nosotros el precio.',
  'Si tu pareja dice "no sé, lo que tú quieras": {p} a {$}. De nada.',
  'Aniversario, reconciliación o martes cualquiera: {p} a {$} hasta las {h}.',
  'Sorprende a tu pareja: {p} a {$}. Quedas como experto en panoramas.',
  'Primera cita sin nervios: {p} a {$}. Si sale mal, al menos comiste rico.',
  'Para los que dijeron "hoy no salgo": {p} a {$}. Ya, ahora sí.',
  'Junta a los amigos, que alcanzan {n}: {p} a {$}.',
  'Hoy se sale. {p} a {$}. No acepto excusas.',
  'Tu billetera te lo va a agradecer: {p} a {$}.',
  'Mejor que scrollear en la cama: {p} a {$}, a pasos de ti.',
  'Más rápido que tu ex respondiendo: {p} a {$}. Quedan {n}.',
  'Si llegas antes de las {h}: {p} a {$}. Si llegas después, te lo contamos.',
  'Quedan {n}. Esto no es un simulacro: {p} a {$}.',
  'Pásale el dato a quien te debe una salida: {p} a {$}.',
  'Hasta tu abuela vendría corriendo: {p} a {$}, quedan {n}.',
  'Cuando el bolsillo dice "no" y el antojo dice "sí": {p} a {$}.',
  'Para la once, la junta o el antojo: {p} a {$} hasta las {h}.',
  'Viernes de salir o domingo de pijama, da igual: {p} a {$}.',
  'Escápate un rato de la pega: {p} a {$}. Nadie se va a dar cuenta.',
  'Lo bueno se acaba, y esto más rápido: {p} a {$}. Quedan {n}.',
  'Ven solo, en pareja o con la familia entera: {p} a {$}.',
  'Tu horóscopo dice que hoy toca {p} a {$}. Nosotros no discutimos con los astros.',
];

export function formatoPrecio(n) {
  if (n === null || n === undefined || n === '' || isNaN(Number(n))) return '';
  return '$' + Number(n).toLocaleString('es-CL');
}

// Mezcla estable según el producto, para que cada drop parta con frases distintas
function revolver(lista, semilla) {
  let h = 0;
  for (const c of semilla) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) >>> 0;
    const j = h % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function frasesPara(cocina, { producto, precio, cupo, hora }) {
  // sin cupo o sin hora, no ofrecemos frases que los nombren (evita "quedan ." o "hasta las .")
  const sirve = (t) => (cupo || !t.includes('{n}')) && (hora || !t.includes('{h}'));
  let propias = (PLANTILLAS[cocina] || PLANTILLAS.Otra).filter(sirve);
  if (!propias.length) propias = PLANTILLAS.Otra.filter(sirve);
  const situaciones = revolver(SITUACIONES.filter(sirve), producto || cocina || '');
  // primero una de la cocina, después se van turnando con las entretenidas
  const lista = [];
  for (let i = 0; i < Math.max(propias.length, situaciones.length); i++) {
    if (i < propias.length) lista.push(propias[i]);
    if (i < situaciones.length) lista.push(situaciones[i]);
  }
  return lista.map((t) =>
    t
      .replaceAll('{p}', producto || 'el drop')
      .replaceAll('{$}', formatoPrecio(precio) || 'precio de caserito')
      .replaceAll('{n}', String(cupo || ''))
      .replaceAll('{h}', hora || '')
  );
}
