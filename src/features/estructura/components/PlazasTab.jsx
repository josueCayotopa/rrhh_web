import { useMemo, useState } from 'react';
import Icon from '../../../components/Icon';
import Modal from '../../../components/Modal';
import { Campo, ErrorForm, Indicador, Paginacion, Segmentado, Vacio } from '../../../components/ui';
import { mensajeError } from '../../../api/client';
import * as api from '../../../api/endpoints/estructura';
import { useAuth } from '../../../context/AuthContext';
import { fecha, hoyIso, nombreEmpresa, nombrePersona, numero } from '../../../lib/format';
import { useAccionOrg, useCatalogosOrg, useOrganigrama, usePlazas, useSinPlaza } from '../hooks/useEstructura';

const ESTADOS = [
  { valor: '', texto: 'Todas', conteo: 'todos' },
  { valor: 'OCUPADA', texto: 'Ocupadas', conteo: 'ocupada' },
  { valor: 'VACANTE', texto: 'Vacantes', conteo: 'vacante' },
  { valor: 'SIN_JEFE', texto: 'Sin plaza jefe', conteo: 'sin_jefe' },
  { valor: 'SIN_PERFIL', texto: 'Puesto sin perfil', conteo: 'sin_perfil' },
];

const vacio = () => ({ plazas: 0, ocupadas: 0, vacantes: 0, personal: 0, sin_plaza: 0 });
const sumar = (a, f) => { ['plazas', 'ocupadas', 'vacantes', 'personal', 'sin_plaza'].forEach((k) => { a[k] += f[k]; }); };

/** Filas empresa/sucursal/área → árbol con totales. */
function armarArbol(filas) {
  const emp = new Map();
  for (const f of filas) {
    if (!emp.has(f.empresa)) emp.set(f.empresa, { clave: f.empresa, nombre: nombreEmpresa(f.empresa_nombre), t: vacio(), hijos: new Map() });
    const e = emp.get(f.empresa);
    if (!e.hijos.has(f.cod_sede)) e.hijos.set(f.cod_sede, { clave: f.cod_sede, nombre: f.sede, t: vacio(), hijos: [] });
    const s = e.hijos.get(f.cod_sede);
    s.hijos.push({ clave: f.cod_area, nombre: nombrePersona(f.area), t: { ...f } });
    sumar(e.t, f); sumar(s.t, f);
  }
  return [...emp.values()].map((e) => ({ ...e, hijos: [...e.hijos.values()] }));
}

function Chips({ t }) {
  return (
    <span className="ml-auto flex shrink-0 items-center gap-1">
      {t.vacantes > 0 && <span className="badge badge-aviso px-1.5! py-0! text-[11px]!" title="Plazas vacantes">{t.vacantes} vac.</span>}
      {t.sin_plaza > 0 && <span className="badge badge-neutro px-1.5! py-0! text-[11px]!" title="Personal sin plaza">{t.sin_plaza} s/p</span>}
      <span className="count tabular-nums" title="Plazas">{numero(t.plazas)}</span>
    </span>
  );
}

// ── Formularios ─────────────────────────────────────────────────────────────

/** Crear (cantidad) o editar una plaza. */
function PlazaModal({ empresa, inicial, onCerrar, onHecho }) {
  const cat = useCatalogosOrg(empresa);
  const [f, setF] = useState({
    sucursal: inicial?.cod_sucursal ?? '', area: inicial?.cod_areas ?? '',
    cargo: inicial?.cod_cargo ? `${inicial.cod_cargo}|${inicial.cod_categoria}` : '',
    jefe: inicial?.id_plaza_jefe ? String(inicial.id_plaza_jefe) : '', cod_plaza: inicial?.id ? inicial.cod_plaza : '',
    cantidad: 1, obs: inicial?.obs ?? '',
  });
  const [err, setErr] = useState('');
  const mut = useAccionOrg((c) => (inicial?.id ? api.editarPlaza(empresa, inicial.id, c) : api.crearPlaza(c)));
  const d = cat.data;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  function guardar() {
    setErr('');
    const [cod_cargo, cod_categoria] = f.cargo.split('|');
    mut.mutate({
      empresa, sucursal: f.sucursal, area: f.area, cod_cargo, cod_categoria,
      id_plaza_jefe: f.jefe ? Number(f.jefe) : null, cod_plaza: f.cod_plaza || null, obs: f.obs || null,
      cantidad: inicial?.id ? undefined : Number(f.cantidad) || 1,
    }, { onSuccess: (r) => onHecho(r.message), onError: (x) => setErr(mensajeError(x)) });
  }

  return (
    <Modal titulo={inicial?.id ? `Editar plaza ${inicial.cod_plaza}` : 'Nueva plaza presupuestada'} descripcion={nombreEmpresa(inicial?.empresa_nombre ?? empresa)}
      onCerrar={onCerrar} ancho="max-w-2xl"
      pie={<>
        <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="btn btn-primary" disabled={!f.sucursal || !f.area || !f.cargo || mut.isPending} onClick={guardar}>
          {mut.isPending ? 'Guardando…' : 'Guardar'}
        </button>
      </>}>
      {cat.isPending ? <span className="skeleton block h-40 w-full" /> : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo etiqueta="Sucursal">
            <select className="field" value={f.sucursal} onChange={set('sucursal')}>
              <option value="">Elija…</option>
              {d?.sucursales.map((s) => <option key={s.cod_sucursal} value={s.cod_sucursal}>{s.sucursal}</option>)}
            </select>
          </Campo>
          <Campo etiqueta="Área">
            <select className="field" value={f.area} onChange={set('area')}>
              <option value="">Elija…</option>
              {d?.areas.map((a) => <option key={a.cod_areas} value={a.cod_areas}>{nombrePersona(a.area)}</option>)}
            </select>
          </Campo>
          <Campo etiqueta="Puesto (cargo del ERP)" className="sm:col-span-2">
            <select className="field" value={f.cargo} onChange={set('cargo')}>
              <option value="">Elija…</option>
              {d?.cargos.map((c) => (
                <option key={`${c.cod_cargo}|${c.cod_categoria}`} value={`${c.cod_cargo}|${c.cod_categoria}`}>
                  {nombrePersona(c.cargo)}{c.categoria ? ` · ${nombrePersona(c.categoria)}` : ''}{c.tiene_perfil ? '' : ' (sin perfil)'}
                </option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Reporta a (plaza jefe)" ayuda="Define quién aprueba sus vacaciones, permisos y evaluaciones" className="sm:col-span-2">
            <select className="field" value={f.jefe} onChange={set('jefe')}>
              <option value="">— Sin jefe (cabeza de la estructura) —</option>
              {d?.plazas.filter((p) => p.id !== inicial?.id).map((p) => (
                <option key={p.id} value={p.id}>{p.cod_plaza} · {nombrePersona(p.cargo ?? '')}{p.ocupante ? ` — ${nombrePersona(p.ocupante)}` : ' — vacante'}</option>
              ))}
            </select>
          </Campo>
          {!inicial?.id && (
            <Campo etiqueta="Cantidad de plazas" ayuda="Se crean iguales y numeradas (PL-00001…)">
              <input type="number" min="1" max="50" className="field" value={f.cantidad} onChange={set('cantidad')} />
            </Campo>
          )}
          {(inicial?.id || Number(f.cantidad) === 1) && (
            <Campo etiqueta="Código de plaza" ayuda={inicial?.id ? undefined : 'Opcional; vacío = correlativo'}>
              <input className="field uppercase" maxLength={20} value={f.cod_plaza} onChange={set('cod_plaza')} placeholder="Ej.: ENF-HOSP-01" />
            </Campo>
          )}
          <Campo etiqueta="Observación" className="sm:col-span-2">
            <input className="field" maxLength={300} value={f.obs} onChange={set('obs')} placeholder="Ej.: Plaza aprobada en presupuesto 2027" />
          </Campo>
          <div className="sm:col-span-2"><ErrorForm texto={err || (cat.isError ? mensajeError(cat.error) : '')} /></div>
        </div>
      )}
    </Modal>
  );
}

/** Ocupar una plaza vacante con personal activo sin plaza (de la misma empresa). */
function OcuparModal({ plaza, onCerrar, onHecho }) {
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [elegido, setElegido] = useState(null);
  const [desde, setDesde] = useState(hoyIso());
  const [err, setErr] = useState('');
  const lista = useSinPlaza({ empresa: plaza.empresa, q: q || undefined, area: q ? undefined : plaza.cod_areas, per_page: 10 });
  const mut = useAccionOrg(() => api.estadoPlaza(plaza.empresa, plaza.id, 'ocupar', { cod_personal: elegido.cod_personal, fecha: desde }));
  const filas = lista.data?.data ?? [];

  return (
    <Modal titulo={`Ocupar plaza ${plaza.cod_plaza}`} descripcion={`${nombrePersona(plaza.cargo)} · ${nombrePersona(plaza.area)}`} onCerrar={onCerrar}
      pie={<>
        <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="btn btn-primary" disabled={!elegido || mut.isPending}
          onClick={() => { setErr(''); mut.mutate(undefined, { onSuccess: (r) => onHecho(r.message), onError: (x) => setErr(mensajeError(x)) }); }}>
          {mut.isPending ? 'Guardando…' : 'Asignar'}
        </button>
      </>}>
      <div className="flex flex-col gap-3">
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setQ(texto.trim()); }}>
          <input className="field flex-1" type="search" placeholder="Buscar personal sin plaza (nombre, DNI o código)" value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus />
          <button type="submit" className="btn">Buscar</button>
        </form>
        <p className="text-xs text-gris">{q ? 'Resultados de la búsqueda.' : 'Personal sin plaza de la misma área; busque para ver otros.'} Quien ya ocupa otra plaza no aparece (para trasladarlo, libere su plaza o búsquelo en el organigrama).</p>
        {lista.isFetching && <span className="skeleton h-10 w-full" />}
        <div className="flex max-h-[300px] flex-col gap-1 overflow-y-auto">
          {filas.map((p) => (
            <button key={p.cod_personal} type="button" aria-pressed={elegido?.cod_personal === p.cod_personal}
              className={`btn btn-sm justify-start text-left ${elegido?.cod_personal === p.cod_personal ? 'border-rojo! bg-rojo/[0.06]' : ''}`} onClick={() => setElegido(p)}>
              <b>{nombrePersona(p.nombre_completo)}</b>
              <span className="text-xs text-gris">{nombrePersona(p.cargo)} · {nombrePersona(p.area)}</span>
            </button>
          ))}
          {!lista.isFetching && !filas.length && <p className="text-sm text-gris">No hay personal sin plaza con este criterio.</p>}
        </div>
        <Campo etiqueta="Ocupa la plaza desde" className="w-[180px]"><input type="date" className="field" value={desde} onChange={(e) => setDesde(e.target.value)} /></Campo>
        <ErrorForm texto={err} />
      </div>
    </Modal>
  );
}

function ConfirmarModal({ titulo, texto, boton, peligro, accion, onCerrar, onHecho }) {
  const [err, setErr] = useState('');
  const mut = useAccionOrg(accion);
  return (
    <Modal titulo={titulo} onCerrar={onCerrar}
      pie={<>
        <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
        <button type="button" className={`btn ${peligro ? 'btn-peligro' : 'btn-primary'}`} disabled={mut.isPending}
          onClick={() => { setErr(''); mut.mutate(undefined, { onSuccess: (r) => onHecho(r.message), onError: (x) => setErr(mensajeError(x)) }); }}>
          {mut.isPending ? 'Procesando…' : boton}
        </button>
      </>}>
      <p className="text-sm">{texto}</p>
      <ErrorForm texto={err} />
    </Modal>
  );
}

// ── Jerarquía por plaza jefe ────────────────────────────────────────────────

function NodoJerarquia({ plaza, hijos, nivel, onAccion, puede }) {
  const [abierto, setAbierto] = useState(nivel < 2);
  const subs = hijos.get(plaza.id) ?? [];
  return (
    <li className="flex flex-col gap-1.5">
      <div className={`glass-soft flex flex-wrap items-center gap-2 px-3 py-2 ${plaza.cod_personal ? '' : 'border-dashed! border-aviso/60!'}`}>
        {subs.length > 0
          ? <button type="button" className="btn btn-sm btn-icon" aria-expanded={abierto} aria-label={abierto ? 'Contraer' : 'Expandir'} onClick={() => setAbierto(!abierto)}>{abierto ? '−' : '+'}</button>
          : <span className="w-9" />}
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-bold">{nombrePersona(plaza.cargo)} <span className="font-mono text-xs font-normal text-gris">{plaza.cod_plaza}</span></div>
          <div className="text-xs">{plaza.cod_personal ? nombrePersona(plaza.ocupante) : <span className="font-semibold text-aviso">Vacante</span>}
            <span className="text-gris"> · {nombrePersona(plaza.area)}</span></div>
        </div>
        {subs.length > 0 && <span className="count" title="Plazas que le reportan">{subs.length}</span>}
        {puede && <button type="button" className="btn btn-sm" onClick={() => onAccion({ tipo: 'editar', plaza })}>Editar</button>}
      </div>
      {abierto && subs.length > 0 && (
        <ul className="ml-6 flex flex-col gap-1.5 border-l border-linea pl-3">
          {subs.map((h) => <NodoJerarquia key={h.id} plaza={h} hijos={hijos} nivel={nivel + 1} onAccion={onAccion} puede={puede} />)}
        </ul>
      )}
    </li>
  );
}

function Jerarquia({ empresa, onAccion, puede }) {
  const lista = usePlazas({ empresa, todas: 1 });
  const filas = useMemo(() => lista.data?.data ?? [], [lista.data]);
  const { raices, hijos } = useMemo(() => {
    const ids = new Set(filas.map((p) => p.id));
    const h = new Map();
    filas.forEach((p) => { if (p.id_plaza_jefe && ids.has(p.id_plaza_jefe)) h.set(p.id_plaza_jefe, [...(h.get(p.id_plaza_jefe) ?? []), p]); });
    return { raices: filas.filter((p) => !p.id_plaza_jefe || !ids.has(p.id_plaza_jefe)), hijos: h };
  }, [filas]);
  if (lista.isPending) return <span className="skeleton mx-5 block h-40" />;
  if (!filas.length) return <Vacio texto="Esta empresa aún no tiene plazas. Cree la plaza de la gerencia y luego las que le reportan." />;
  return (
    <ul className="flex flex-col gap-1.5 px-5 pb-4">
      {raices.map((p) => <NodoJerarquia key={p.id} plaza={p} hijos={hijos} nivel={0} onAccion={onAccion} puede={puede} />)}
    </ul>
  );
}

// ── Pestaña ─────────────────────────────────────────────────────────────────

/** Organigrama por empresa › sucursal › área, con plazas presupuestadas, vacantes y personal sin plaza. */
export default function PlazasTab({ onAviso }) {
  const { puede } = useAuth();
  const gestionar = puede('estructura.gestionar');
  const org = useOrganigrama({});
  const arbol = useMemo(() => armarArbol(org.data ?? []), [org.data]);
  const totales = useMemo(() => (org.data ?? []).reduce((a, f) => { sumar(a, f); return a; }, vacio()), [org.data]);

  const [sel, setSel] = useState({ empresa: '', sucursal: '', area: '', etiqueta: 'Todas las empresas', empresaNombre: '' });
  const [abiertos, setAbiertos] = useState(new Set());
  const [vista, setVista] = useState('lista');
  const [estado, setEstado] = useState('');
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [pageSp, setPageSp] = useState(1);
  const [modal, setModal] = useState(null);

  const nodo = { empresa: sel.empresa || undefined, sucursal: sel.sucursal || undefined, area: sel.area || undefined };
  const plazas = usePlazas({ ...nodo, estado: estado || undefined, q: q || undefined, page, per_page: 25 });
  const sinPlaza = useSinPlaza({ ...nodo, page: pageSp, per_page: 10 });
  const filas = plazas.data?.data ?? [];
  const c = plazas.data?.meta?.conteos ?? {};

  const elegir = (s) => { setSel(s); setPage(1); setPageSp(1); if (!s.empresa) setVista('lista'); };
  const alternar = (k) => setAbiertos((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const hecho = (m) => { setModal(null); onAviso({ tipo: 'ok', texto: m }); };
  const accion = ({ tipo, plaza }) => setModal({ tipo, plaza });

  return (
    <>
      <section aria-label="Indicadores" className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-4">
        <Indicador titulo="Plazas presupuestadas" valor={totales.plazas} detalle={`${arbol.length} empresas`} cargando={org.isPending} />
        <Indicador titulo="Ocupadas" valor={totales.ocupadas} color="text-ok" cargando={org.isPending}
          detalle={totales.plazas ? `${Math.round((totales.ocupadas * 100) / totales.plazas)}% de las plazas` : ''} />
        <Indicador titulo="Vacantes" valor={totales.vacantes} color="text-aviso" detalle="Plazas por cubrir" cargando={org.isPending}
          onClick={() => { setEstado('VACANTE'); setPage(1); }} activo={estado === 'VACANTE'} />
        <Indicador titulo="Personal sin plaza" valor={totales.sin_plaza} color="text-rojo-texto" detalle={`De ${numero(totales.personal)} activos`} cargando={org.isPending} />
      </section>

      {org.isError && <p role="alert" className="glass px-5 py-4 text-sm font-semibold text-rojo-texto">{mensajeError(org.error)}</p>}

      <div className="flex flex-wrap items-start gap-4">
        <nav aria-label="Organigrama" className="glass flex max-h-[calc(100vh-6rem)] min-w-0 flex-[1_1_320px] flex-col overflow-hidden lg:sticky lg:top-20">
          <div className="flex items-center gap-2 border-b border-linea px-4 py-3">
            <h2 className="flex-1 text-[15px] font-extrabold">Empresa › Sucursal › Área</h2>
          </div>
          <div className="overflow-y-auto px-2 py-2">
            <button type="button" aria-current={!sel.empresa ? 'true' : undefined}
              className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] font-bold ${!sel.empresa ? 'bg-rojo/[0.08] text-rojo-texto' : 'hover:bg-tinta/[0.04]'}`}
              onClick={() => elegir({ empresa: '', sucursal: '', area: '', etiqueta: 'Todas las empresas' })}>
              Todas las empresas <Chips t={totales} />
            </button>
            {org.isPending && <span className="skeleton mt-2 block h-40 w-full" />}
            <ul>
              {arbol.map((e) => {
                const ke = e.clave;
                return (
                  <li key={ke}>
                    <div className="flex items-center">
                      <button type="button" className="btn btn-sm btn-icon border-0! bg-transparent!" aria-expanded={abiertos.has(ke)} aria-label="Expandir" onClick={() => alternar(ke)}>{abiertos.has(ke) ? '▾' : '▸'}</button>
                      <button type="button" aria-current={sel.empresa === ke && !sel.sucursal ? 'true' : undefined}
                        className={`flex flex-1 items-center gap-2 rounded-xl px-2 py-1.5 text-left text-[13px] font-bold ${sel.empresa === ke && !sel.sucursal ? 'bg-rojo/[0.08] text-rojo-texto' : 'hover:bg-tinta/[0.04]'}`}
                        onClick={() => { elegir({ empresa: ke, sucursal: '', area: '', etiqueta: e.nombre, empresaNombre: e.nombre }); setAbiertos((s) => new Set(s).add(ke)); }}>
                        {e.nombre} <Chips t={e.t} />
                      </button>
                    </div>
                    {abiertos.has(ke) && (
                      <ul className="ml-5">
                        {e.hijos.map((s) => {
                          const ks = `${ke}|${s.clave}`;
                          return (
                            <li key={ks}>
                              <div className="flex items-center">
                                <button type="button" className="btn btn-sm btn-icon border-0! bg-transparent!" aria-expanded={abiertos.has(ks)} aria-label="Expandir" onClick={() => alternar(ks)}>{abiertos.has(ks) ? '▾' : '▸'}</button>
                                <button type="button" aria-current={sel.empresa === ke && sel.sucursal === s.clave && !sel.area ? 'true' : undefined}
                                  className={`flex flex-1 items-center gap-2 rounded-xl px-2 py-1.5 text-left text-[13px] font-semibold ${sel.empresa === ke && sel.sucursal === s.clave && !sel.area ? 'bg-rojo/[0.08] text-rojo-texto' : 'hover:bg-tinta/[0.04]'}`}
                                  onClick={() => { elegir({ empresa: ke, sucursal: s.clave, area: '', etiqueta: `${e.nombre} › ${s.nombre}`, empresaNombre: e.nombre }); setAbiertos((x) => new Set(x).add(ks)); }}>
                                  {s.nombre} <Chips t={s.t} />
                                </button>
                              </div>
                              {abiertos.has(ks) && (
                                <ul className="ml-9">
                                  {s.hijos.map((a) => (
                                    <li key={a.clave}>
                                      <button type="button" aria-current={sel.empresa === ke && sel.sucursal === s.clave && sel.area === a.clave ? 'true' : undefined}
                                        className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-[13px] ${sel.empresa === ke && sel.sucursal === s.clave && sel.area === a.clave ? 'bg-rojo/[0.08] font-semibold text-rojo-texto' : 'hover:bg-tinta/[0.04]'}`}
                                        onClick={() => elegir({ empresa: ke, sucursal: s.clave, area: a.clave, etiqueta: `${e.nombre} › ${s.nombre} › ${a.nombre}`, empresaNombre: e.nombre })}>
                                        {a.nombre} <Chips t={a.t} />
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="border-t border-linea px-4 py-2.5 text-xs text-gris">
            <span className="count">n</span> plazas · <span className="badge badge-aviso px-1.5! py-0!">vac.</span> vacantes · <span className="badge badge-neutro px-1.5! py-0!">s/p</span> personal sin plaza
          </p>
        </nav>

        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
          <section className="glass min-w-0 py-2" aria-label="Plazas del nodo">
            <div className="flex flex-wrap items-center gap-3 px-5 pt-3 pb-3">
              <div className="min-w-0 flex-[1_1_240px]">
                <h2 className="truncate text-[17px] font-extrabold">{sel.etiqueta}</h2>
                <p className="text-xs text-gris">{numero(plazas.data?.meta?.total)} plazas{plazas.isFetching && !plazas.isPending ? ' · actualizando…' : ''}</p>
              </div>
              {sel.empresa && (
                <Segmentado etiqueta="Vista" valor={vista} onCambio={setVista}
                  opciones={[{ valor: 'lista', texto: 'Lista' }, { valor: 'jerarquia', texto: 'Jerarquía' }]} />
              )}
              {gestionar && (
                <button type="button" className="btn btn-primary" disabled={!sel.empresa} title={sel.empresa ? '' : 'Elija una empresa en el organigrama'}
                  onClick={() => setModal({ tipo: 'nueva', plaza: { empresa: sel.empresa, empresa_nombre: sel.empresaNombre, cod_sucursal: sel.sucursal, cod_areas: sel.area } })}>
                  <Icon name="mas" size={16} /> Nueva plaza
                </button>
              )}
            </div>

            {vista === 'jerarquia' && sel.empresa ? (
              <Jerarquia empresa={sel.empresa} onAccion={accion} puede={gestionar} />
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3 overflow-x-auto px-5 pb-3">
                  <Segmentado etiqueta="Estado" valor={estado} onCambio={(v) => { setEstado(v); setPage(1); }} opciones={ESTADOS.map((x) => ({ ...x, total: c[x.conteo] }))} />
                  <form className="ml-auto flex gap-2" onSubmit={(e) => { e.preventDefault(); setQ(texto.trim()); setPage(1); }}>
                    <input className="field min-h-[38px]! w-[220px]!" type="search" placeholder="Plaza, puesto u ocupante" value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Buscar plazas" />
                    <button type="submit" className="btn btn-sm">Buscar</button>
                  </form>
                </div>
                {plazas.isError && <p role="alert" className="px-5 py-3 text-sm font-semibold text-rojo-texto">{mensajeError(plazas.error)}</p>}
                <div className="overflow-x-auto">
                  <table className="tbl min-w-[880px]">
                    <thead><tr>
                      <th scope="col" className="pl-5!">Plaza / puesto</th><th scope="col">Ubicación</th><th scope="col">Ocupante</th>
                      <th scope="col">Reporta a</th><th scope="col" className="pr-5!"><span className="sr-only">Acciones</span></th>
                    </tr></thead>
                    <tbody>
                      {plazas.isPending && <tr><td colSpan={5} className="px-5!"><span className="skeleton block h-8 w-full" /></td></tr>}
                      {filas.map((p) => (
                        <tr key={`${p.empresa}|${p.id}`}>
                          <td className="pl-5! text-[13px]">
                            <b>{nombrePersona(p.cargo)}</b>{p.directivo && <span className="badge badge-info ml-1.5 px-1.5! py-0! text-[10px]!">Directivo</span>}
                            {!p.tiene_perfil && <span className="badge badge-neutro ml-1.5 px-1.5! py-0! text-[10px]!" title="El puesto no tiene perfil cargado">Sin perfil</span>}
                            <div className="font-mono text-xs text-gris">{p.cod_plaza}{p.subordinados ? ` · ${p.subordinados} le reportan` : ''}</div>
                          </td>
                          <td className="text-xs">{nombrePersona(p.area)}<div className="text-gris">{p.sucursal}{!sel.empresa ? ` · ${nombreEmpresa(p.empresa_nombre)}` : ''}</div></td>
                          <td className="text-[13px]">{p.cod_personal
                            ? <>{nombrePersona(p.ocupante)}<div className="text-xs text-gris">cód. {p.cod_personal}{p.fec_ocupacion ? ` · desde ${fecha(p.fec_ocupacion)}` : ''}</div></>
                            : p.reserva_nombre
                              ? <><span className="badge badge-ok">Reservada</span><div className="text-xs text-gris">{p.reserva_nombre} · DNI {p.reserva_dni}{p.reserva_fec_ingreso ? ` · ingresa ${fecha(p.reserva_fec_ingreso)}` : ''}</div></>
                              : <span className="badge badge-aviso">Vacante</span>}</td>
                          <td className="text-xs">{p.jefe_cod_plaza
                            ? <>{nombrePersona(p.jefe_cargo ?? '')}<div className="text-gris">{p.jefe_ocupante ? nombrePersona(p.jefe_ocupante) : 'vacante'} · {p.jefe_cod_plaza}</div></>
                            : <span className="text-gris">— Cabeza</span>}</td>
                          <td className="pr-5! whitespace-nowrap">
                            {gestionar && (
                              <>
                                {p.cod_personal
                                  ? <button type="button" className="btn btn-sm" onClick={() => setModal({ tipo: 'liberar', plaza: p })}>Liberar</button>
                                  : <button type="button" className="btn btn-sm btn-primary" onClick={() => setModal({ tipo: 'ocupar', plaza: p })}>Ocupar</button>}
                                <button type="button" className="btn btn-sm ml-1" onClick={() => setModal({ tipo: 'editar', plaza: p })}>Editar</button>
                                {!p.cod_personal && <button type="button" className="btn btn-sm btn-peligro ml-1" onClick={() => setModal({ tipo: 'baja', plaza: p })}>Baja</button>}
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!plazas.isPending && !filas.length && <Vacio texto={sel.empresa ? 'No hay plazas con este filtro. Use “Nueva plaza” para presupuestarlas.' : 'Aún no hay plazas. Elija una empresa y cree sus plazas.'} />}
                <Paginacion meta={plazas.data?.meta} onPagina={setPage} />
              </>
            )}
          </section>

          <section className="glass min-w-0 py-2" aria-label="Personal sin plaza">
            <div className="flex flex-wrap items-center gap-3 px-5 pt-3 pb-3">
              <div className="flex-1">
                <h2 className="text-[16px] font-extrabold">Personal activo sin plaza</h2>
                <p className="text-xs text-gris">Asígnelos a una plaza vacante o cree la plaza que les corresponde.</p>
              </div>
              <span className="count">{numero(sinPlaza.data?.meta?.total)}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="tbl min-w-[720px]">
                <thead><tr><th scope="col" className="pl-5!">Trabajador</th><th scope="col">Cargo y área (ERP)</th><th scope="col">Jefe actual (intranet)</th><th scope="col" className="pr-5!"><span className="sr-only">Acciones</span></th></tr></thead>
                <tbody>
                  {sinPlaza.isPending && <tr><td colSpan={4} className="px-5!"><span className="skeleton block h-8 w-full" /></td></tr>}
                  {(sinPlaza.data?.data ?? []).map((w) => (
                    <tr key={`${w.empresa}|${w.cod_personal}`}>
                      <td className="pl-5! text-[13px]"><b>{nombrePersona(w.nombre_completo)}</b><div className="text-xs text-gris">{nombreEmpresa(w.empresa_nombre)} · cód. {w.cod_personal}</div></td>
                      <td className="text-xs">{nombrePersona(w.cargo)}<div className="text-gris">{nombrePersona(w.area)} · {w.sede}</div></td>
                      <td className="text-xs">{w.jefe_nombre ? nombrePersona(w.jefe_nombre) : <span className="text-gris">—</span>}</td>
                      <td className="pr-5!">{gestionar && (
                        <button type="button" className="btn btn-sm"
                          onClick={() => setModal({ tipo: 'nueva', plaza: { empresa: w.empresa, empresa_nombre: w.empresa_nombre, cod_sucursal: w.cod_sede === '---' ? '' : w.cod_sede, cod_areas: w.cod_area === '---' ? '' : w.cod_area } })}>
                          Crear su plaza
                        </button>)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!sinPlaza.isPending && !(sinPlaza.data?.data ?? []).length && <Vacio texto="Todo el personal de este nodo ocupa una plaza." />}
            <Paginacion meta={sinPlaza.data?.meta} onPagina={setPageSp} />
          </section>
        </div>
      </div>

      {(modal?.tipo === 'nueva' || modal?.tipo === 'editar') && (
        <PlazaModal empresa={modal.plaza.empresa} inicial={modal.tipo === 'editar' ? modal.plaza : { ...modal.plaza, id: undefined }} onCerrar={() => setModal(null)} onHecho={hecho} />
      )}
      {modal?.tipo === 'ocupar' && <OcuparModal plaza={modal.plaza} onCerrar={() => setModal(null)} onHecho={hecho} />}
      {modal?.tipo === 'liberar' && (
        <ConfirmarModal titulo={`Liberar plaza ${modal.plaza.cod_plaza}`} boton="Liberar"
          texto={`${nombrePersona(modal.plaza.ocupante)} dejará de ocupar esta plaza y quedará como personal sin plaza. La plaza queda vacante.`}
          accion={() => api.estadoPlaza(modal.plaza.empresa, modal.plaza.id, 'liberar')} onCerrar={() => setModal(null)} onHecho={hecho} />
      )}
      {modal?.tipo === 'baja' && (
        <ConfirmarModal titulo={`Dar de baja la plaza ${modal.plaza.cod_plaza}`} boton="Dar de baja" peligro
          texto={`La plaza deja de estar presupuestada.${modal.plaza.subordinados ? ` Las ${modal.plaza.subordinados} plazas que le reportan pasarán a reportar a su jefe.` : ''}`}
          accion={() => api.estadoPlaza(modal.plaza.empresa, modal.plaza.id, 'baja')} onCerrar={() => setModal(null)} onHecho={hecho} />
      )}
    </>
  );
}
