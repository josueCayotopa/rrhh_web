import { abrirPdf, api, empresasParam } from '../client';

const e = encodeURIComponent;

/** Lista de requerimientos { data, meta: { conteos } } (SP_RRHH_REC_REQUERIMIENTOS_LISTAR) */
export const getRequerimientos = (empresas, filtros) =>
  api.get('reclutamiento', { params: { ...empresasParam(empresas), ...filtros } }).then((r) => r.data);
/** Detalle: requerimiento, aprobaciones, plazas, postulantes, entrevistas, ofertas */
export const getRequerimiento = (empresa, id) => api.get(`reclutamiento/${e(empresa)}/${id}`).then((r) => r.data.data);
export const crearRequerimiento = (cuerpo) => api.post('reclutamiento', cuerpo).then((r) => r.data);
/** accion: aprobar | rechazar (etapa RR.HH.) */
export const resolverRequerimiento = (empresa, id, accion, comentario) =>
  api.post(`reclutamiento/${e(empresa)}/${id}/${accion}`, { comentario }).then((r) => r.data);
export const anularRequerimiento = (empresa, id, motivo) => api.post(`reclutamiento/${e(empresa)}/${id}/anular`, { motivo }).then((r) => r.data);

/** Postulante (FormData con cv opcional). Sin idPostulante = nuevo en el requerimiento. */
export const guardarPostulante = (empresa, idReq, idPostulante, formData) =>
  api.post(idPostulante ? `reclutamiento/${e(empresa)}/postulantes/${idPostulante}` : `reclutamiento/${e(empresa)}/${idReq}/postulantes`, formData)
    .then((r) => r.data);
export const etapaPostulante = (empresa, id, etapa, motivo) =>
  api.post(`reclutamiento/${e(empresa)}/postulantes/${id}/etapa`, { etapa, motivo }).then((r) => r.data);
export const verCv = (empresa, id) => abrirPdf(`reclutamiento/${e(empresa)}/postulantes/${id}/cv`);
export const guardarEntrevista = (empresa, idPostulante, idEntrevista, cuerpo) =>
  (idEntrevista
    ? api.put(`reclutamiento/${e(empresa)}/entrevistas/${idEntrevista}`, cuerpo)
    : api.post(`reclutamiento/${e(empresa)}/postulantes/${idPostulante}/entrevistas`, cuerpo)).then((r) => r.data);
export const guardarOferta = (empresa, idPostulante, cuerpo) =>
  api.post(`reclutamiento/${e(empresa)}/postulantes/${idPostulante}/oferta`, cuerpo).then((r) => r.data);
/** respuesta: aceptada | rechazada */
export const responderOferta = (empresa, idOferta, respuesta, motivo) =>
  api.post(`reclutamiento/${e(empresa)}/ofertas/${idOferta}/${respuesta}`, { motivo }).then((r) => r.data);
