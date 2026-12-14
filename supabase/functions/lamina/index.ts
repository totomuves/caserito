// Lámina del local desde su fachada: el local sube una foto de su fachada y Gemini (Nano Banana)
// la dibuja en el estilo del cómic de Dropper (lápiz realista, como las viñetas del reel).
// Devuelve la URL de la imagen; el local la deja como su lámina con "Guardar cambios".
// Secreto necesario en Supabase → Edge Functions → Secrets: GEMINI_API_KEY (el mismo del Caserito de Honor)
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MODELO = Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash-image';

function prompt(local: string, conPersonaje: boolean) {
  return [
    'Redraw the storefront in this photo as a vertical collectible trading-card illustration.',
    'Style: realistic graphite pencil comic-book drawing, black and white, detailed hand hatching and cross-hatching,',
    'like a panel from a Latin American comic, clean confident ink-like outlines, soft paper texture.',
    'Keep the facade clearly recognizable: same door, windows, awning, sign shape, trees and sidewalk.',
    'Only the shop sign and a few small accents are in flat color (warm yellow #FFD100, red #E30A2F, blue #1E5AA8); everything else stays pencil.',
    conPersonaje
      ? 'On the sidewalk, small and to one side, a happy young man with a red cap, blue t-shirt and a crossbody bag shows his phone with a discount on screen, full body, not covering the entrance.'
      : '',
    `The shop is "${local}". Frontal view, facade centered, a bit of sky on top.`,
    'No extra text, no speech bubbles, no frame, no logos other than the existing sign.',
  ].join(' ');
}

function responder(cuerpo: unknown, estado = 200) {
  return new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return responder({ error: 'Usa POST' }, 405);

  const llave = Deno.env.get('GEMINI_API_KEY');
  if (!llave) return responder({ error: 'Falta GEMINI_API_KEY en los secretos de Supabase.' }, 500);

  const url = Deno.env.get('SUPABASE_URL')!;
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const servidor = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { db: { schema: 'caserito' } });
  const { data: quien } = await servidor.auth.getUser(token);
  if (!quien?.user) return responder({ error: 'Tienes que entrar al panel primero.' }, 401);

  let datos: { local_id?: string; foto?: string; mime?: string; personaje?: boolean };
  try { datos = await req.json(); } catch { return responder({ error: 'Pedido inválido' }, 400); }
  const { local_id, foto } = datos;
  const mime = datos.mime && /^image\/(jpeg|png|webp)$/.test(datos.mime) ? datos.mime : 'image/jpeg';
  if (!local_id || !foto) return responder({ error: 'Falta la foto o el local.' }, 400);
  if (foto.length > 7_000_000) return responder({ error: 'La foto es muy pesada. Prueba con otra.' }, 413);

  // Solo el dueño o alguien del equipo con permiso para editar el local
  const comoUsuario = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    db: { schema: 'caserito' }, global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const [{ data: dueno }, { data: permisos }] = await Promise.all([
    comoUsuario.rpc('es_dueno', { p_local: local_id }),
    comoUsuario.rpc('permisos_en_local', { p_local: local_id }),
  ]);
  if (!dueno && !(Array.isArray(permisos) && permisos.includes('local'))) {
    return responder({ error: 'No tienes permiso para cambiar la lámina de este local.' }, 403);
  }

  const { data: local } = await servidor.from('locales').select('nombre').eq('id', local_id).single();
  if (!local) return responder({ error: 'No encontramos el local.' }, 404);

  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': llave },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt(local.nombre, datos.personaje !== false) }, { inline_data: { mime_type: mime, data: foto } }] }],
      generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '3:4' } },
    }),
  });
  const g = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = g?.error?.message || `Gemini respondió ${r.status}`;
    const cuota = r.status === 429 || /quota|billing/i.test(msg);
    return responder({ error: cuota ? 'La IA no tiene cupo: hay que activar la facturación de Gemini (o esperar a mañana).' : msg }, cuota ? 429 : 502);
  }
  const partes = g?.candidates?.[0]?.content?.parts || [];
  const img = partes.find((p: any) => p.inlineData || p.inline_data);
  const b64 = img?.inlineData?.data || img?.inline_data?.data;
  if (!b64) return responder({ error: 'La IA no pudo dibujar esta foto. Prueba con otra: la fachada de frente, de día y sin gente tapándola.' }, 422);
  const tipo = img?.inlineData?.mimeType || img?.inline_data?.mime_type || 'image/png';

  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const ruta = `${quien.user.id}/lamina-fachada-${local_id}-${Date.now()}.${tipo.includes('jpeg') ? 'jpg' : 'png'}`;
  const sube = await servidor.storage.from('caserito-logos').upload(ruta, bytes, { contentType: tipo });
  if (sube.error) return responder({ error: sube.error.message }, 500);
  const { data: pub } = servidor.storage.from('caserito-logos').getPublicUrl(ruta);
  return responder({ imagen_url: pub.publicUrl });
});
