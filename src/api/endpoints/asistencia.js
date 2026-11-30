import { api, empresasParam } from '../client';

const datos = (r) => r.data.data;

// ── Relojes y enlaces ──────────────────────────────────────────────────────
export const getRelojes = () => api.get('asistencia/relojes').then(datos);
export const guardarReloj = (cod, cuerpo) => api.put(`asistencia/relojes/${encodeURIComponent(cod)}`, cuerpo).then((r) => r.data);
export const getEnlaces = (cod) => api.get(`asistencia/relojes/${encodeURIComponent(cod)}/enlaces`).then(datos);
/** cuerpo: { empresa, cod_personal, nom_reloj? } */
export const guardarEnlace = (cod, num, cuerpo) =>
  api.put(`asistencia/relojes/${encodeURIComponent(cod)}/enlaces/${encodeURIComponent(num)}`, cuerpo).then((r) => r.data);
export const quitarEnlace = (cod, num) =>
  api.delete(`asistencia/relojes/${encodeURIComponent(cod)}/enlaces/${encodeURIComponent(num)}`).then((r) => r.data);

// ── Importación ────────────────────────────────────────────────────────────
/** → { token, archivo, cod_reloj, empresas, sin_enlace, totales } */
export const importarMarcas = (codReloj, archivo) => {
  const fd = new FormData();
  fd.append('cod_reloj', codReloj);
  fd.append('archivo', archivo);
  return api.post('asistencia/importar', fd).then((r) => r.data);
};
export const reprocesarImportacion = (token) => api.post(`asistencia/importar/${token}`).then((r) => r.data);
export const getImportaciones = (empresas) => api.get('asistencia/importaciones', { params: empresasParam(empresas) }).then(datos);

// ── Marcas ─────────────────────────────────────────────────────────────────
/** filtros: { desde, hasta, cod_reloj?, filtro?, q?, page, per_page } → paginado con data[].dias */
export const getMarcas = (empresas, filtros) =>
  api.get('asistencia/marcas', { params: { ...empresasParam(empresas), ...filtros } }).then((r) => r.data);
export const getMarcasDia = (empresa, codPersonal, fecha) =>
  api.get(`asistencia/marcas/${empresa}/${codPersonal}/${fecha}`).then(datos);
export const agregarMarca = (cuerpo) => api.post('asistencia/marcas', cuerpo).then((r) => r.data);
export const cambiarMarca = (empresa, id, accion, motivo) =>
  api.post(`asistencia/marcas/${empresa}/${id}/${accion}`, { motivo }).then((r) => r.data);

// ── Horarios y turnos (tablas del módulo; no escriben planilla) ────────────
export const getHorarios = () => api.get('asistencia/horarios').then(datos);
export const guardarHorario = (cod, cuerpo) => api.put(`asistencia/horarios/${encodeURIComponent(cod)}`, cuerpo).then((r) => r.data);
export const getHorarioPersonal = (empresas, filtros) =>
  api.get('asistencia/horario-personal', { params: { ...empresasParam(empresas), ...filtros } }).then((r) => r.data);
/** cuerpo: { personal: [{empresa, cod}], desde, dias: {lun..dom} } */
export const asignarHorario = (cuerpo) => api.post('asistencia/horario-personal', cuerpo).then((r) => r.data);
export const getRol = (personal, desde, hasta) =>
  api.get('asistencia/rol', { params: { personal: JSON.stringify(personal), desde, hasta } }).then(datos);
/** celdas: [{empresa, cod, fecha, tipo: T|D|X, horario?}] */
export const guardarRol = (celdas) => api.put('asistencia/rol', { celdas }).then((r) => r.data);

// ── Tareo (vista previa: solo calcula, no guarda) ──────────────────────────
export const getTareoPrevia = (empresas, filtros) =>
  api.get('asistencia/tareo-previa', { params: { ...empresasParam(empresas), ...filtros } }).then((r) => r.data);

/** Tareo YA cargado a planilla (PLA_TAREO_DECO), solo lectura. Sin periodo → el último cargado. */
export const getTareoCargado = (empresas, filtros) =>
  api.get('asistencia/tareo-cargado', { params: { ...empresasParam(empresas), ...filtros } }).then((r) => r.data);

// ── Reglas de RR.HH.: justificaciones, condiciones y feriados ──────────────
export const getJustificaciones = (empresas, filtros) =>
  api.get('asistencia/justificaciones', { params: { ...empresasParam(empresas), ...filtros } }).then((r) => r.data);
/** cuerpo: { empresa, cod_personal, tipo, desde, hasta?, medio_dia?, motivo } */
export const guardarJustificacion = (cuerpo) => api.post('asistencia/justificaciones', cuerpo).then((r) => r.data);
export const anularJustificacion = (empresa, id, motivo) =>
  api.delete(`asistencia/justificaciones/${encodeURIComponent(empresa)}/${id}`, { data: { motivo } }).then((r) => r.data);

export const getCondiciones = (empresas, filtros) =>
  api.get('asistencia/condiciones', { params: { ...empresasParam(empresas), ...filtros } }).then((r) => r.data);
/** cuerpo: { empresa, cod_personal | id, tipo, desde, hasta?, obs? } */
export const guardarCondicion = (cuerpo) => api.post('asistencia/condiciones', cuerpo).then((r) => r.data);
export const quitarCondicion = (empresa, id) => api.delete(`asistencia/condiciones/${encodeURIComponent(empresa)}/${id}`).then((r) => r.data);

export const getFeriados = (anio) => api.get('asistencia/feriados', { params: { anio } }).then(datos);
/** cuerpo: { fecha, descripcion, alcance, empresa?, cod_reloj?, quitar? } */
export const guardarFeriado = (cuerpo) => api.post('asistencia/feriados', cuerpo).then((r) => r.data);
