import { useState } from 'react';
import Modal from '../../../components/Modal';
import { Campo, ErrorForm, Paginacion, Segmentado, Vacio } from '../../../components/ui';
import { mensajeError } from '../../../api/client';
import * as api from '../../../api/endpoints/estructura';
import { useAuth } from '../../../context/AuthContext';
import { fechaHora, nombreEmpresa, nombrePersona, numero } from '../../../lib/format';
import { useAccionOrg, usePuestos } from '../hooks/useEstructura';

const FILTROS = [
  { valor: '', texto: 'Todos', conteo: 'todos' },
  { valor: 'SIN_PERFIL', texto: 'Sin perfil', conteo: 'sin_perfil' },
  { valor: 'CON_PERFIL', texto: 'Con perfil', conteo: 'con_perfil' },
  { valor: 'CON_PLAZAS', texto: 'Con plazas', conteo: 'con_plazas' },
];

const CAMPOS = [
  ['mision', 'Misión del puesto (obligatoria)', 'Para qué existe el puesto, en 1 o 2 líneas.', 3, 1000],
  ['funciones', 'Funciones (obligatorias, una por línea)', 'Ej.: Administrar la medicación según prescripción médica', 6, 8000],
  ['req_formacion', 'Formación', 'Ej.: Licenciada en Enfermería', 2, 600],
  ['req_experiencia', 'Experiencia', 'Ej.: 1 año en hospitalización', 2, 600],
  ['competencias', 'Competencias', 'Ej.: Trabajo en equipo, orientación al paciente', 2, 1000],
  ['otros_requisitos', 'Otros requisitos', 'Ej.: Colegiatura y habilitación vigentes, SERUMS', 2, 600],
];

function PerfilModal({ puesto, editable, onCerrar, onHecho }) {
  const [f, setF] = useState(Object.fromEntries(CAMPOS.map(([k]) => [k, puesto[k] ?? ''])));
  const [err, setErr] = useState('');
  const mut = useAccionOrg((c) => api.guardarPuesto(puesto.empresa, puesto.cod_cargo, puesto.cod_categoria, c));
  return (
    <Modal titulo={`Perfil del puesto: ${nombrePersona(puesto.cargo)}`}
      descripcion={`${nombreEmpresa(puesto.empresa_nombre)}${puesto.categoria ? ` · ${nombrePersona(puesto.categoria)}` : ''} · ${numero(puesto.plazas)} plazas · ${numero(puesto.personal)} en planilla`}
      onCerrar={onCerrar} ancho="max-w-3xl"
      pie={<>
        <button type="button" className="btn" onClick={onCerrar}>{editable ? 'Cancelar' : 'Cerrar'}</button>
        {editable && (
          <button type="button" className="btn btn-primary" disabled={!f.mision.trim() || !f.funciones.trim() || mut.isPending}
            onClick={() => { setErr(''); mut.mutate(f, { onSuccess: (r) => onHecho(r.message), onError: (x) => setErr(mensajeError(x)) }); }}>
            {mut.isPending ? 'Guardando…' : 'Guardar perfil'}
          </button>
        )}
      </>}>
      <div className="flex flex-col gap-4">
        {CAMPOS.map(([k, etq, ph, filas, max]) => (
          <Campo key={k} etiqueta={etq}>
            <textarea className="field" rows={filas} maxLength={max} value={f[k]} placeholder={ph} disabled={!editable}
              onChange={(e) => setF({ ...f, [k]: e.target.value })} />
          </Campo>
        ))}
        {puesto.perfil_usuario && <p className="text-xs text-gris">Última actualización: {puesto.perfil_usuario} · {fechaHora(puesto.perfil_fecha)}</p>}
        <ErrorForm texto={err} />
      </div>
    </Modal>
  );
}

/** Puestos (cargos del ERP) con su perfil: misión, funciones y requisitos. */
export default function PuestosTab({ onAviso }) {
  const { puede } = useAuth();
  const editable = puede('estructura.gestionar');
  const [filtro, setFiltro] = useState('');
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [abierto, setAbierto] = useState(null);
  const lista = usePuestos({ filtro: filtro || undefined, q: q || undefined, page, per_page: 25 });
  const filas = lista.data?.data ?? [];
  const c = lista.data?.meta?.conteos ?? {};

  return (
    <section className="glass min-w-0 py-2" aria-label="Puestos y perfiles">
      <div className="flex flex-wrap items-center gap-3 px-5 pt-3 pb-3">
        <div className="flex-[1_1_260px]">
          <h2 className="text-[17px] font-extrabold">Puestos y perfiles</h2>
          <p className="text-xs text-gris">Cargos del ERP con plazas o personal activo. El perfil se usa en las plazas, la inducción y las evaluaciones.</p>
        </div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setQ(texto.trim()); setPage(1); }}>
          <input className="field min-h-[38px]! w-[220px]!" type="search" placeholder="Cargo o categoría" value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Buscar puestos" />
          <button type="submit" className="btn btn-sm">Buscar</button>
        </form>
      </div>
      <div className="overflow-x-auto px-5 pb-3">
        <Segmentado etiqueta="Perfil" valor={filtro} onCambio={(v) => { setFiltro(v); setPage(1); }} opciones={FILTROS.map((x) => ({ ...x, total: c[x.conteo] }))} />
      </div>
      {lista.isError && <p role="alert" className="px-5 py-3 text-sm font-semibold text-rojo-texto">{mensajeError(lista.error)}</p>}
      <div className="overflow-x-auto">
        <table className="tbl min-w-[820px]">
          <thead><tr>
            <th scope="col" className="pl-5!">Puesto</th><th scope="col">Empresa</th><th scope="col">Perfil</th>
            <th scope="col" className="text-right">Plazas</th><th scope="col" className="text-right">Ocupadas</th><th scope="col" className="text-right">En planilla</th>
            <th scope="col" className="pr-5!"><span className="sr-only">Acciones</span></th>
          </tr></thead>
          <tbody>
            {lista.isPending && <tr><td colSpan={7} className="px-5!"><span className="skeleton block h-8 w-full" /></td></tr>}
            {filas.map((p) => (
              <tr key={`${p.empresa}|${p.cod_cargo}|${p.cod_categoria}`}>
                <td className="pl-5! text-[13px]"><b>{nombrePersona(p.cargo)}</b>{p.directivo && <span className="badge badge-info ml-1.5 px-1.5! py-0! text-[10px]!">Directivo</span>}
                  <div className="text-xs text-gris">{p.categoria ? nombrePersona(p.categoria) : ''} · cód. {p.cod_cargo}-{p.cod_categoria}</div></td>
                <td><span className="count whitespace-nowrap">{nombreEmpresa(p.empresa_nombre)}</span></td>
                <td className="max-w-[300px] text-xs">{p.perfil_id
                  ? <><span className="badge badge-ok">Completo</span><div className="mt-1 line-clamp-2 text-gris">{p.mision}</div></>
                  : <span className="badge badge-neutro">Sin perfil</span>}</td>
                <td className="text-right tabular-nums">{numero(p.plazas)}</td>
                <td className="text-right tabular-nums">{numero(p.ocupadas)}</td>
                <td className="text-right tabular-nums">{numero(p.personal)}</td>
                <td className="pr-5!">
                  {(editable || p.perfil_id) && (
                    <button type="button" className={`btn btn-sm ${!p.perfil_id ? 'btn-primary' : ''}`} onClick={() => setAbierto(p)}>
                      {!p.perfil_id ? 'Cargar perfil' : editable ? 'Editar' : 'Ver'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!lista.isPending && !filas.length && <Vacio texto="No hay puestos con este filtro." />}
      <Paginacion meta={lista.data?.meta} onPagina={setPage} />
      {abierto && <PerfilModal puesto={abierto} editable={editable} onCerrar={() => setAbierto(null)}
        onHecho={(m) => { setAbierto(null); onAviso({ tipo: 'ok', texto: m }); }} />}
    </section>
  );
}
