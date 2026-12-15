import PinLocal from './PinLocal.jsx';
import React, { useEffect, useState } from 'react';
import { LaminaLocal } from './arteLocal.jsx';
import { supabase, explicar } from './supabase.js';
import { subirImagen } from './imagenes.js';
import { COCINAS } from './frases.js';
import { GRUPOS, CON_COCINA, MAX_CATEGORIAS } from './categorias.js';
import EliminarLocal from './EliminarLocal.jsx';

// Sirve para inscribir un local nuevo o editar el propio (si recibe "local")
export default function ConfigurarLocal({ usuario, local, alGuardar, alCancelar, esDueno, alEliminar }) {
  const editando = !!local;
  const [nombre, setNombre] = useState(local ? local.nombre : '');
  const [categorias, setCategorias] = useState(local ? (local.categorias && local.categorias.length ? local.categorias : [local.categoria]) : []);
  const [cocina, setCocina] = useState((local && local.cocina_pais) || 'Chilena');
  const [estrella, setEstrella] = useState((local && local.producto_estrella) || '');
  // Horario de atención (opcional, SQL 041): { "0": [["10:00","15:00"]], ... } 0 = domingo
  const [conHorario, setConHorario] = useState(!!(local && local.horario));
  const [horario, setHorario] = useState(() => {
    const base = {};
    [0, 1, 2, 3, 4, 5, 6].forEach((d) => { const t = local && local.horario && local.horario[String(d)]; base[d] = t && t[0] ? { abierto: true, a: t[0][0], c: t[0][1] } : { abierto: !local || !local.horario ? d !== 0 : false, a: '10:00', c: '20:00' }; });
    return base;
  });
  const cambiarDia = (d, x) => setHorario((h) => ({ ...h, [d]: { ...h[d], ...x } }));
  const [repNecesarias, setRepNecesarias] = useState((local && local.repetidas_necesarias) || '');
  const [repPremio, setRepPremio] = useState((local && local.repetidas_premio) || '');
  const [direccion, setDireccion] = useState((local && local.direccion) || '');
  // ¿En la calle o dentro de un mall, patio o mercado?
  const [donde, setDonde] = useState(local && local.piso_id ? 'lugar' : 'calle');
  const [lugares, setLugares] = useState([]);
  const [lugarId, setLugarId] = useState('');
  const [pisoId, setPisoId] = useState((local && local.piso_id) || '');
  const [marca, setMarca] = useState(local && local.plano_x != null ? { x: local.plano_x, y: local.plano_y } : null);
  useEffect(() => {
    supabase.rpc('lugares_mapa').then(({ data }) => {
      const ls = data || [];
      setLugares(ls);
      if (local && local.piso_id) { const g = ls.find((x) => (x.pisos || []).some((p) => p.id === local.piso_id)); if (g) setLugarId(g.id); }
    });
  }, []);
  const [pos, setPos] = useState(null);
  const puntoActual = (() => { const h = local && local.ubicacion; if (!h || typeof h !== 'string' || h.length < 50) return null; try { const b = new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16))); const v = new DataView(b.buffer); const le = b[0] === 1; let o = 5; if (v.getUint32(1, le) & 0x20000000) o += 4; return { lng: v.getFloat64(o, le), lat: v.getFloat64(o + 8, le) }; } catch (e) { return null; } })();
  const [logo, setLogo] = useState((local && local.logo_url) || '');
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  function alternar(id) {
    setError('');
    if (categorias.includes(id)) setCategorias(categorias.filter((c) => c !== id));
    else if (categorias.length >= MAX_CATEGORIAS) setError(`Elige hasta ${MAX_CATEGORIAS}. La primera que marques es la principal.`);
    else setCategorias([...categorias, id]);
  }

  function ubicar() {
    setError('');
    if (!navigator.geolocation) { setError('Este navegador no entrega la ubicación.'); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => setPos({ lat: p.coords.latitude, lng: p.coords.longitude, precision: Math.round(p.coords.accuracy) }),
      () => setError('No pudimos leer la ubicación. Revisa que el navegador tenga permiso.'),
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }

  // Achica el logo a 400 px en WebP antes de subirlo (pesa ~20 KB)
  // Lámina dibujada por la IA desde una foto de la fachada (estilo cómic en lápiz de Dropper)
  const [dibujando, setDibujando] = useState(false);
  async function dibujarFachada(e) {
    const archivo = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!archivo || !local) return;
    setError(''); setDibujando(true);
    try {
      const img = await createImageBitmap(archivo);
      const escala = Math.min(1, 1400 / Math.max(img.width, img.height));
      const lienzo = document.createElement('canvas');
      lienzo.width = Math.round(img.width * escala);
      lienzo.height = Math.round(img.height * escala);
      lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
      const foto = lienzo.toDataURL('image/jpeg', 0.85).split(',')[1];
      const { data, error: err } = await supabase.functions.invoke('lamina', { body: { local_id: local.id, foto, mime: 'image/jpeg' } });
      if (err) {
        let msg = err.message;
        try { const j = await err.context.json(); if (j && j.error) msg = j.error; } catch (x) { /* sin detalle */ }
        throw new Error(msg);
      }
      if (!data || !data.imagen_url) throw new Error('La IA no devolvió la imagen. Prueba otra vez.');
      setLogo(data.imagen_url);
    } catch (err) { setError(explicar(err)); }
    setDibujando(false);
  }

  async function subirLogo(e) {
    const archivo = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!archivo) return;
    setError(''); setSubiendo(true);
    try { setLogo(await subirImagen(archivo, 'lamina', 600)); } catch (err) { setError(explicar(err)); }
    setSubiendo(false);
  }


  const usaCocina = categorias.some((c) => CON_COCINA.includes(c));
  const lugar = lugares.find((g) => g.id === lugarId) || null;
  const pisosLugar = lugar ? (lugar.pisos || []) : [];
  const piso = pisosLugar.find((p) => p.id === pisoId) || null;
  // Malls y patios ordenados del más cercano al más lejano (si sabemos dónde estás)
  const ref = pos || puntoActual;
  const lugaresOrden = lugares.slice().sort((a, b) => (ref ? Math.hypot(a.lat - ref.lat, a.lng - ref.lng) - Math.hypot(b.lat - ref.lat, b.lng - ref.lng) : a.nombre.localeCompare(b.nombre)));
  const elegirLugar = (id) => { setLugarId(id); const g = lugares.find((x) => x.id === id); const ps = g ? g.pisos || [] : []; setPisoId(ps.length === 1 ? ps[0].id : ''); setMarca(null); };
  const tocarPlano = (e) => { const r = e.currentTarget.getBoundingClientRect(); setMarca({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }); };

  async function guardar(e) {
    e.preventDefault();
    if (!categorias.length) { setError('Elige al menos una categoría.'); return; }
    if (donde === 'lugar' && (!lugar || !piso)) { setError('Elige el mall, patio o mercado y el piso donde está tu local.'); return; }
    if (!editando && !pos && donde !== 'lugar') { setError('Marca la ubicación estando dentro del local.'); return; }
    setGuardando(true); setError('');
    const campos = {
      nombre: nombre.trim(),
      categorias,
      categoria: categorias[0],
      cocina_pais: usaCocina ? cocina : null,
      producto_estrella: estrella.trim() || null,
      direccion: donde === 'lugar' && lugar ? `${lugar.nombre}${piso && pisosLugar.length > 1 ? `, ${piso.nombre || `piso ${piso.nivel}`}` : ''}` : direccion.trim() || null,
      logo_url: logo || null,
    };
    // Repetidas: solo si ya existe la columna (SQL 014) o si el local las configuró
    if ((local && 'repetidas_necesarias' in local) || repNecesarias) {
      campos.repetidas_necesarias = repNecesarias && repPremio.trim() ? Math.min(20, Math.max(2, Number(repNecesarias))) : null;
      campos.repetidas_premio = repNecesarias && repPremio.trim() ? repPremio.trim() : null;
    }
    // Horario: solo si el local lo activó o si ya existe la columna (para poder quitarlo)
    if (conHorario) {
      const h = {};
      [0, 1, 2, 3, 4, 5, 6].forEach((d) => { h[String(d)] = horario[d].abierto && horario[d].a && horario[d].c ? [[horario[d].a, horario[d].c]] : []; });
      campos.horario = h;
    } else if (local && 'horario' in local) campos.horario = null;
    if (pos) campos.ubicacion = `SRID=4326;POINT(${pos.lng} ${pos.lat})`;
    if (donde === 'lugar' && lugar) campos.ubicacion = `SRID=4326;POINT(${lugar.lng} ${lugar.lat})`; // adentro de un mall el GPS falla: usamos el punto del mall
    const r = editando
      ? await supabase.from('locales').update(campos).eq('id', local.id).select().single()
      : await supabase.from('locales').insert({ ...campos, dueno_id: usuario.id }).select().single();
    if (!r.error && !editando) await supabase.from('perfiles').update({ rol: 'local' }).eq('id', usuario.id);
    if (!r.error) {
      // Mall o patio: se guarda aparte (SQL 036). Si todavía no está, el local queda guardado igual.
      const enLugar = donde === 'lugar' && piso;
      if (enLugar || (local && local.piso_id)) {
        const u = await supabase.rpc('ubicar_mi_local', { p_local: r.data.id, p_piso: enLugar ? piso.id : null, p_x: enLugar && marca ? marca.x : null, p_y: enLugar && marca ? marca.y : null });
        if (!u.error) Object.assign(r.data, { piso_id: enLugar ? piso.id : null, plano_x: enLugar && marca ? marca.x : null, plano_y: enLugar && marca ? marca.y : null });
      }
    }
    setGuardando(false);
    if (r.error) { setError(explicar(r.error)); return; }
    alGuardar(r.data);
  }

  return (
    <form className="contenido" onSubmit={guardar}>
      <h1 className="letrista">{editando ? 'EDITAR MI LOCAL' : 'TU LOCAL'}</h1>
      <label className="campo">Nombre del local
        <input required value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Arepera La Chamita" />
      </label>

      <div className="campo">¿Qué es? Elige hasta {MAX_CATEGORIAS} (la primera es la principal)
        {GRUPOS.map((g) => (
          <div key={g.titulo} style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
            <span style={{ fontSize: 12, color: 'var(--gris)', textTransform: 'uppercase', letterSpacing: 0.6 }}>{g.titulo}</span>
            <div className="pildoras">
              {g.items.map((c) => {
                const i = categorias.indexOf(c.id);
                return (
                  <button type="button" key={c.id} className={'pildora' + (i >= 0 ? ' activa' : '')} aria-pressed={i >= 0} onClick={() => alternar(c.id)}>
                    {i >= 0 ? `${i + 1}. ` : ''}{c.texto}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {usaCocina && (
        <div className="campo">Habla como en tu tierra (cocina)
          <div className="pildoras">
            {COCINAS.map((c) => (
              <button type="button" key={c} className={'pildora roja' + (cocina === c ? ' activa' : '')} onClick={() => setCocina(c)}>{c}</button>
            ))}
          </div>
        </div>
      )}
      <div className="tarjeta" style={{ boxShadow: '5px 5px 0 var(--negro)', gap: 12 }}>
        <b className="letrista" style={{ fontSize: 20 }}>TU LÁMINA</b>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          {local || logo ? (
            <span style={{ background: '#fff', border: '3px solid var(--negro)', boxShadow: '4px 4px 0 var(--negro)', padding: 5, transform: 'rotate(-2deg)', flexShrink: 0 }}>
              {local ? <LaminaLocal id={local.id} categoria={categorias[0] || local.categoria} pista={nombre} tam={96} imagen={logo || null} style={{ boxShadow: 'none', border: 0 }} />
                : <img src={logo} alt="" style={{ width: 96, height: 96, objectFit: 'cover', display: 'block' }} />}
            </span>
          ) : (
            <span style={{ width: 96, height: 96, border: '2.5px dashed var(--negro)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 26, flexShrink: 0 }}>?</span>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
            <span className="ayuda">La que ganan tus clientes en el álbum y la que se ve en el mapa. Un dibujo, tu producto estrella o tu fachada. Cuadrada, idealmente.</span>
            <label className="boton" style={{ minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, boxShadow: '3px 3px 0 var(--negro)' }}>
              {subiendo ? 'Subiendo…' : logo ? 'Cambiar imagen' : 'Subir imagen'}
              <input type="file" accept="image/*" onChange={subirLogo} disabled={subiendo} style={{ display: 'none' }} />
            </label>
            {local ? (
              <label className="boton" style={{ minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, background: 'var(--amarillo)', boxShadow: '3px 3px 0 var(--negro)' }}>
                {dibujando ? 'Dibujando tu fachada… (hasta 30 s)' : '✏️ Dibujar mi fachada estilo Dropper'}
                <input type="file" accept="image/*" capture="environment" onChange={dibujarFachada} disabled={dibujando} style={{ display: 'none' }} />
              </label>
            ) : null}
            {local ? <span className="ayuda">Saca una foto de tu fachada de frente y de día: la convertimos en una lámina dibujada en lápiz, como el cómic de Dropper.</span> : null}
            {logo ? <button type="button" className="pildora" onClick={() => setLogo('')}>Usar la que hace Dropper</button> : null}
          </div>
        </div>
        {logo && local && logo !== local.logo_url ? <span className="ayuda">Aprieta “Guardar cambios” para dejarla.</span> : null}
      </div>
      <label className="campo">Tu producto estrella (para la lámina del álbum)
        <input value={estrella} onChange={(e) => setEstrella(e.target.value)} placeholder="Ej: arepa, cortado, vinilo, chaqueta vintage" />
      </label>
      <div className="tarjeta">
        <b>Horario de atención <span className="ayuda" style={{ fontWeight: 400 }}>(opcional)</span></b>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6 }}>
          <input type="checkbox" checked={conHorario} onChange={(e) => setConHorario(e.target.checked)} />
          Mostrar mi horario en la app (“Abierto · cierra 22:00”)
        </label>
        {conHorario ? (
          <div style={{ display: 'grid', gap: 6, marginTop: 10 }}>
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <div key={d} style={{ display: 'grid', gridTemplateColumns: '96px auto 1fr', gap: 8, alignItems: 'center' }}>
                <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontWeight: 700 }}>
                  <input type="checkbox" checked={horario[d].abierto} onChange={(e) => cambiarDia(d, { abierto: e.target.checked })} />
                  {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][d]}
                </label>
                {horario[d].abierto ? (
                  <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <input type="time" value={horario[d].a} onChange={(e) => cambiarDia(d, { a: e.target.value })} style={{ minHeight: 40 }} aria-label="Abre" />
                    a
                    <input type="time" value={horario[d].c} onChange={(e) => cambiarDia(d, { c: e.target.value })} style={{ minHeight: 40 }} aria-label="Cierra" />
                  </span>
                ) : <span className="ayuda">Cerrado</span>}
                <span />
              </div>
            ))}
            <button type="button" className="boton" style={{ justifySelf: 'start', minHeight: 40, fontSize: 14 }}
              onClick={() => setHorario((h) => { const n = { ...h }; [2, 3, 4, 5, 6, 0].forEach((d) => { n[d] = { ...h[1] }; }); return n; })}>
              Copiar el lunes a todos los días
            </button>
            <span className="ayuda">Si cierras después de medianoche, pon la hora tal cual (ej. 20:00 a 02:00).</span>
          </div>
        ) : null}
      </div>
      <div className="tarjeta">
        <b>Láminas repetidas</b>
        <p className="ayuda">Cada vez que un caserito vuelve a canjear en tu local, gana una lámina repetida. Elige qué le das cuando junta varias: es un buen motivo para que vuelva.</p>
        <label className="campo">¿Cuántas repetidas pides para el cambio? (de 2 a 20; vacío = no cambio repetidas)
          <input type="number" inputMode="numeric" min={2} max={20} value={repNecesarias} placeholder="Ej: 5"
            onChange={(e) => setRepNecesarias(e.target.value.replace(/\D/g, '').slice(0, 2))} />
        </label>
        {repNecesarias && (
          <label className="campo">¿Qué das a cambio?
            <input value={repPremio} maxLength={80} required onChange={(e) => setRepPremio(e.target.value)} placeholder="Ej: un cortado gratis, 20% en tu compra, un sticker" />
          </label>
        )}
      </div>
      <div className="tarjeta">
        <b>¿Dónde está tu local?</b>
        <div className="pildoras">
          <button type="button" className={'pildora' + (donde === 'calle' ? ' activa' : '')} onClick={() => setDonde('calle')}>En la calle</button>
          <button type="button" className={'pildora' + (donde === 'lugar' ? ' activa' : '')} onClick={() => setDonde('lugar')} disabled={!lugares.length}>En un mall, patio o mercado</button>
        </div>
        {donde === 'calle' ? (
          <label className="campo">Dirección
            <input value={direccion} onChange={(e) => setDireccion(e.target.value)} placeholder="Ej: Av. Italia 1234" />
          </label>
        ) : (
          <>
            <div className="pildoras">
              {lugaresOrden.map((g) => (
                <button type="button" key={g.id} className={'pildora' + (g.id === lugarId ? ' activa' : '')} onClick={() => elegirLugar(g.id)}>{g.nombre}</button>
              ))}
            </div>
            {lugar && pisosLugar.length > 1 && (
              <div className="campo">¿En qué piso?
                <div className="pildoras">
                  {pisosLugar.map((p) => (
                    <button type="button" key={p.id} className={'pildora' + (p.id === pisoId ? ' activa' : '')} onClick={() => { setPisoId(p.id); setMarca(null); }}>{p.nombre || `Piso ${p.nivel}`}</button>
                  ))}
                </div>
              </div>
            )}
            {piso && piso.plano_url && (
              <div className="campo">Toca en el plano dónde está tu local
                <div onClick={tocarPlano} role="button" aria-label="Plano del piso: toca donde está tu local" style={{ position: 'relative', border: '2.5px solid var(--negro)', cursor: 'crosshair', background: '#fff' }}>
                  <img src={piso.plano_url} alt="" style={{ width: '100%', display: 'block' }} />
                  {marca && <span style={{ position: 'absolute', left: `${marca.x * 100}%`, top: `${marca.y * 100}%`, width: 18, height: 18, marginLeft: -9, marginTop: -9, borderRadius: '50%', background: 'var(--rojo)', border: '3px solid var(--negro)' }} />}
                </div>
              </div>
            )}
            {lugar && piso && <p className="ayuda">Tu local aparece dentro de <b>{lugar.nombre}</b>{pisosLugar.length > 1 ? `, ${piso.nombre || `piso ${piso.nivel}`}` : ''}. Adentro el GPS falla, así que usamos el punto del {lugar.tipo === 'mall' ? 'mall' : 'lugar'}.</p>}
            <p className="ayuda">¿No está tu mall o patio? Escríbenos y lo agregamos.</p>
          </>
        )}
      </div>
      <div className="tarjeta" style={donde === 'lugar' ? { display: 'none' } : undefined}>
        <b>Ubicación del local</b>
        <p className="ayuda">{editando ? 'Si quedó mal, arrastra el pin hasta la puerta del local, o aprieta el botón estando adentro.' : 'Aprieta el botón estando dentro del local. Así los caseritos te encuentran a la cuadra exacta.'}</p>
        <button type="button" className="boton negro" onClick={ubicar}>{pos ? 'Ubicación marcada ✓' : 'Estoy en mi local'}</button>
        {pos && !pos.manual && <p className="ayuda">Precisión: ±{pos.precision} m</p>}
        {pos && pos.manual && <p className="ayuda">Ubicación ajustada a mano ✓ (se guarda al apretar Guardar)</p>}
        <PinLocal punto={pos || puntoActual} alCambiar={setPos} />
        {editando && !pos && local.barrio && <p className="ayuda">Tu local está en <b>{local.barrio}</b>{local.barrio_id === null ? ' (fuera de los barrios de Dropper por ahora)' : ''}. El barrio se reconoce solo por la ubicación.</p>}
      </div>
      {error && <div className="error">{error}</div>}
      <button className="boton grande" disabled={guardando || subiendo}>{editando ? 'Guardar cambios' : 'Guardar local'}</button>
      {editando && <button type="button" className="pildora" onClick={alCancelar}>Cancelar</button>}
      {editando && esDueno && (
        <div style={{ marginTop: 24, paddingTop: 16, borderTop: '2px dashed #CDBF9F', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <b>Zona peligrosa</b>
          <EliminarLocal local={local} texto="Eliminar mi local" alEliminar={alEliminar} />
        </div>
      )}
    </form>
  );
}
