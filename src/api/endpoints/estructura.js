import { api, empresasParam } from '../client';

/** GET /estructura/resumen → una fila por empresa/sede/área/cargo (SP_RRHH_ESTRUCTURA_RESUMEN) */
export const getEstructura = (empresas) =>
  api.get('estructura/resumen', { params: empresasParam(empresas) }).then((r) => r.data.data);

/** GET /estructura/personal → { data, meta } personal del nodo (SP_RRHH_ESTRUCTURA_PERSONAL) */
export const getPersonalNodo = (empresas, filtros) =>
  api.get('estructura/personal', { params: { ...empresasParam(empresas), ...filtros } }).then((r) => r.data);

/** POST /evaluaciones/asignar → resultado por trabajador (SP_RRHH_EVALUACIONES_ASIGNAR) */
export const asignarEvaluaciones = (cuerpo) => api.post('evaluaciones/asignar', cuerpo).then((r) => r.data);

// ── Organigrama: plazas presupuestadas, puestos con perfil y jefe por plaza ─────
/** GET /estructura/organigrama → empresa › sucursal › área con plazas, vacantes y personal sin plaza */
export const getOrganigrama = (empresas) =>
  api.get('estructura/organigrama', { params: empresasParam(empresas) }).then((r) => r.data.data);
/** GET /estructura/plazas → { data, meta: { conteos } }  (todas: 1 + empresa = sin paginar) */
export const getPlazas = (empresas, filtros) =>
  api.get('estructura/plazas', { params: { ...empresasParam(empresas), ...filtros } }).then((r) => r.data);
export const getSinPlaza = (empresas, filtros) =>
  api.get('estructura/sin-plaza', { params: { ...empresasParam(empresas), ...filtros } }).then((r) => r.data);
export const getCatalogosOrg = (empresa) => api.get(`estructura/catalogos/${encodeURIComponent(empresa)}`).then((r) => r.data.data);
/** cuerpo: { empresa, sucursal, area, cod_cargo, cod_categoria, id_plaza_jefe?, cod_plaza?, obs?, cantidad? } */
export const crearPlaza = (cuerpo) => api.post('estructura/plazas', cuerpo).then((r) => r.data);
export const editarPlaza = (empresa, id, cuerpo) => api.put(`estructura/plazas/${encodeURIComponent(empresa)}/${id}`, cuerpo).then((r) => r.data);
/** accion: ocupar ({ cod_personal, fecha? }) · liberar · baja */
export const estadoPlaza = (empresa, id, accion, cuerpo = {}) =>
  api.post(`estructura/plazas/${encodeURIComponent(empresa)}/${id}/${accion}`, cuerpo).then((r) => r.data);
export const getPuestos = (empresas, filtros) =>
  api.get('estructura/puestos', { params: { ...empresasParam(empresas), ...filtros } }).then((r) => r.data);
export const guardarPuesto = (empresa, cargo, categoria, cuerpo) =>
  api.put(`estructura/puestos/${encodeURIComponent(empresa)}/${encodeURIComponent(cargo)}/${encodeURIComponent(categoria)}`, cuerpo).then((r) => r.data);
export const getJefes = (empresas, filtros) =>
  api.get('estructura/jefes', { params: { ...empresasParam(empresas), ...filtros } }).then((r) => r.data);
export const aplicarJefes = (empresas) => api.post('estructura/jefes/aplicar', null, { params: empresasParam(empresas) }).then((r) => r.data);
