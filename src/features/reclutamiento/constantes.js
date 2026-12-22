export const TIPOS = {
  REEMPLAZO: { texto: 'Reemplazo', ayuda: 'Cubrir una plaza existente (renuncia, cese, licencia, promoción).' },
  NUEVA: { texto: 'Plaza nueva', ayuda: 'Crear plazas nuevas en el organigrama (al aprobarse).' },
  PROYECTO: { texto: 'Proyecto', ayuda: 'Plazas temporales para un proyecto con fecha de inicio y fin.' },
};

export const ESTADOS_REQ = {
  PEND_JEFE: { texto: 'Pendiente del jefe', badge: 'badge-aviso' },
  PEND_RRHH: { texto: 'Pendiente de RR.HH.', badge: 'badge-aviso' },
  PEND_GERENCIA: { texto: 'Pendiente de Gerencia', badge: 'badge-aviso' },
  APROBADO: { texto: 'Aprobado', badge: 'badge-info' },
  EN_SELECCION: { texto: 'En selección', badge: 'badge-info' },
  CUBIERTO: { texto: 'Cubierto', badge: 'badge-ok' },
  RECHAZADO: { texto: 'Rechazado', badge: 'badge-error' },
  ANULADO: { texto: 'Anulado', badge: 'badge-neutro' },
};

export const ETAPAS_APR = { JEFE: 'Jefe', RRHH: 'RR.HH.', GERENCIA: 'Gerencia' };
export const ESTADO_APR = { P: 'Pendiente', A: 'Aprobado', R: 'Rechazado', O: 'Omitida' };

export const ETAPAS_POS = {
  POSTULANTE: { texto: 'Postulante', badge: 'badge-neutro' },
  PRESELECCION: { texto: 'Preselección', badge: 'badge-info' },
  ENTREVISTA: { texto: 'Entrevista', badge: 'badge-info' },
  FINALISTA: { texto: 'Finalista', badge: 'badge-aviso' },
  OFERTA: { texto: 'Con oferta', badge: 'badge-aviso' },
  CONTRATADO: { texto: 'Seleccionado', badge: 'badge-ok' },
  DESCARTADO: { texto: 'Descartado', badge: 'badge-error' },
};

export const MOTIVOS_REEMPLAZO = { RENUNCIA: 'Renuncia', CESE: 'Cese / término de contrato', LICENCIA: 'Licencia', PROMOCION: 'Promoción o traslado', OTRO: 'Otro' };
export const FUENTES = { BOLSA: 'Bolsa de trabajo', REFERIDO: 'Referido', REDES: 'Redes sociales', INTERNO: 'Postulación interna', OTRO: 'Otro' };
export const TIPOS_ENTREVISTA = { RRHH: 'RR.HH.', JEFE: 'Jefe', TECNICA: 'Técnica' };
export const RESULTADOS = { PENDIENTE: 'Pendiente', APTO: 'Apto', NO_APTO: 'No apto' };
export const CONTRATOS = ['A MODALIDAD', 'TIEMPO PARCIAL', 'SUPLENCIA', 'PRE PROFESIONAL', 'LOCACION DE SERVICIO', 'INDETERMINADO'];
