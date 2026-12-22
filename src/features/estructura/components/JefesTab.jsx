import { useState } from 'react';
import Modal from '../../../components/Modal';
import { ErrorForm, Indicador, Paginacion, Segmentado, Vacio } from '../../../components/ui';
import { mensajeError } from '../../../api/client';
import * as api from '../../../api/endpoints/estructura';
import { useAuth } from '../../../context/AuthContext';
import { useEmpresas } from '../../../context/EmpresaContext';
import { nombreEmpresa, nombrePersona, numero } from '../../../lib/format';
import { useAccionOrg, useJefes } from '../hooks/useEstructura';

const ESTADOS = {
  CAMBIA: { texto: 'Cambia', badge: 'badge-aviso', ayuda: 'Se actualizará el jefe en la intranet' },
  IGUAL: { texto: 'Al día', badge: 'badge-ok', ayuda: 'La intranet ya tiene este jefe' },
  SIN_JEFE: { texto: 'Sin jefe', badge: 'badge-neutro', ayuda: 'Su plaza no reporta a otra ocupada' },
  SIN_USUARIO: { texto: 'Sin usuario', badge: 'badge-error', ayuda: 'El trabajador no tiene usuario de intranet' },
  JEFE_SIN_USUARIO: { texto: 'Jefe sin usuario', badge: 'badge-error', ayuda: 'El jefe no tiene usuario de intranet' },
};

const FILTROS = [{ valor: '', texto: 'Todos', conteo: 'todos' },
  ...Object.entries(ESTADOS).map(([k, v]) => ({ valor: k, texto: v.texto, conteo: k.toLowerCase() }))];

/**
 * Jefe por plaza → quién aprueba. Compara el jefe que corresponde según el organigrama
 * (ocupante de la plaza jefe; si está vacante, el siguiente hacia arriba) con el de la
 * intranet, y aplica los cambios (USUARIOS_INTRANET.COD_PERSONAL_JEFE).
 */
export default function JefesTab({ onAviso }) {
  const { puede } = useAuth();
  const { seleccionadas } = useEmpresas();
  const [estado, setEstado] = useState('');
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [confirmar, setConfirmar] = useState(false);
  const [err, setErr] = useState('');
  const lista = useJefes({ estado: estado || undefined, q: q || undefined, page, per_page: 25 });
  const aplicar = useAccionOrg(() => api.aplicarJefes(seleccionadas));
  const filas = lista.data?.data ?? [];
  const c = lista.data?.meta?.conteos ?? {};

  return (
    <>
      <section aria-label="Indicadores" className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-4">
        <Indicador titulo="Por aplicar" valor={c.cambia ?? 0} color="text-aviso" detalle="Jefe distinto en la intranet" cargando={lista.isPending}
          onClick={() => { setEstado('CAMBIA'); setPage(1); }} activo={estado === 'CAMBIA'} />
        <Indicador titulo="Al día" valor={c.igual ?? 0} color="text-ok" detalle="Plazas ocupadas con su jefe correcto" cargando={lista.isPending} />
        <Indicador titulo="Sin usuario de intranet" valor={(c.sin_usuario ?? 0) + (c.jefe_sin_usuario ?? 0)} color="text-rojo-texto"
          detalle="Trabajador o jefe sin cuenta" cargando={lista.isPending} />
      </section>

      <section className="glass min-w-0 py-2" aria-label="Jefes por plaza">
        <div className="flex flex-wrap items-center gap-3 px-5 pt-3 pb-3">
          <div className="flex-[1_1_300px]">
            <h2 className="text-[17px] font-extrabold">Jefe por plaza → quién aprueba</h2>
            <p className="text-xs text-gris">El jefe de cada trabajador es quien ocupa su plaza jefe (si está vacante, el siguiente hacia arriba). Al aplicar, la intranet usa ese jefe para vacaciones, permisos y evaluaciones.</p>
          </div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setQ(texto.trim()); setPage(1); }}>
            <input className="field min-h-[38px]! w-[200px]!" type="search" placeholder="Trabajador, jefe o plaza" value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Buscar" />
            <button type="submit" className="btn btn-sm">Buscar</button>
          </form>
          {puede('estructura.gestionar') && (
            <button type="button" className="btn btn-primary" disabled={!c.cambia} onClick={() => { setErr(''); setConfirmar(true); }}>
              Aplicar {numero(c.cambia ?? 0)} cambio(s) en la intranet
            </button>
          )}
        </div>
        <div className="overflow-x-auto px-5 pb-3">
          <Segmentado etiqueta="Estado" valor={estado} onCambio={(v) => { setEstado(v); setPage(1); }} opciones={FILTROS.map((x) => ({ ...x, total: c[x.conteo] }))} />
        </div>
        {lista.isError && <p role="alert" className="px-5 py-3 text-sm font-semibold text-rojo-texto">{mensajeError(lista.error)}</p>}
        <div className="overflow-x-auto">
          <table className="tbl min-w-[900px]">
            <thead><tr>
              <th scope="col" className="pl-5!">Trabajador (plaza)</th><th scope="col">Jefe actual en la intranet</th>
              <th scope="col">Jefe según el organigrama</th><th scope="col" className="pr-5!">Estado</th>
            </tr></thead>
            <tbody>
              {lista.isPending && <tr><td colSpan={4} className="px-5!"><span className="skeleton block h-8 w-full" /></td></tr>}
              {filas.map((f) => {
                const e = ESTADOS[f.estado] ?? { texto: f.estado, badge: 'badge-neutro' };
                return (
                  <tr key={`${f.empresa}|${f.id}`}>
                    <td className="pl-5! text-[13px]"><b>{nombrePersona(f.ocupante)}</b>
                      <div className="text-xs text-gris">{nombrePersona(f.cargo)} · {f.cod_plaza} · {nombreEmpresa(f.empresa_nombre)}{f.usuario_intranet ? ` · ${f.usuario_intranet}` : ''}</div></td>
                    <td className="text-xs">{f.jefe_actual_usuario
                      ? <>{nombrePersona(f.jefe_actual_nombre ?? f.jefe_actual_usuario)}<div className="text-gris">{f.jefe_actual_usuario}</div></>
                      : <span className="text-gris">Sin jefe</span>}</td>
                    <td className="text-xs">{f.jefe_cod_plaza
                      ? <>{nombrePersona(f.jefe_nombre)}<div className="text-gris">{nombrePersona(f.jefe_cargo ?? '')} · {f.jefe_cod_plaza}{f.jefe_usuario ? ` · ${f.jefe_usuario}` : ''}</div>
                        {f.via_vacante && <div className="text-aviso">Su plaza jefe directa está vacante</div>}</>
                      : <span className="text-gris">—</span>}</td>
                    <td className="pr-5!"><span className={`badge ${e.badge}`} title={e.ayuda}>{e.texto}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!lista.isPending && !filas.length && <Vacio texto="No hay plazas ocupadas con este filtro. Primero cree y ocupe las plazas en “Organigrama y plazas”." />}
        <Paginacion meta={lista.data?.meta} onPagina={setPage} />
      </section>

      {confirmar && (
        <Modal titulo="Aplicar jefes en la intranet" onCerrar={() => setConfirmar(false)}
          pie={<>
            <button type="button" className="btn" onClick={() => setConfirmar(false)}>Cancelar</button>
            <button type="button" className="btn btn-primary" disabled={aplicar.isPending}
              onClick={() => aplicar.mutate(undefined, {
                onSuccess: (r) => { setConfirmar(false); onAviso({ tipo: 'ok', texto: `Jefe actualizado en la intranet para ${numero(r.meta?.aplicados ?? 0)} trabajador(es).` }); },
                onError: (x) => setErr(mensajeError(x)),
              })}>
              {aplicar.isPending ? 'Aplicando…' : `Aplicar ${numero(c.cambia ?? 0)} cambio(s)`}
            </button>
          </>}>
          <p className="text-sm">Se cambiará el jefe de <b>{numero(c.cambia ?? 0)}</b> trabajador(es) en la intranet (empresas elegidas arriba). Desde ese momento sus solicitudes de vacaciones y permisos, y sus evaluaciones, irán al nuevo jefe; los permisos que aún esperan la autorización del jefe también pasan a verlos el nuevo jefe.</p>
          <p className="mt-2 text-xs text-gris">Los trabajadores sin plaza conservan el jefe que tienen hoy.</p>
          <ErrorForm texto={err} />
        </Modal>
      )}
    </>
  );
}
