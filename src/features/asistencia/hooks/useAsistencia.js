import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '../../../api/endpoints/asistencia';
import { useEmpresas } from '../../../context/EmpresaContext';

export const useRelojes = () => useQuery({ queryKey: ['asistencia', 'relojes'], queryFn: api.getRelojes });

export const useEnlaces = (cod) => useQuery({
  queryKey: ['asistencia', 'enlaces', cod], queryFn: () => api.getEnlaces(cod), enabled: Boolean(cod),
});

export function useMarcas(filtros) {
  const { seleccionadas } = useEmpresas();
  return useQuery({
    queryKey: ['asistencia', 'marcas', seleccionadas, filtros],
    queryFn: () => api.getMarcas(seleccionadas, filtros),
    placeholderData: (previo) => previo,
  });
}

export const useMarcasDia = (empresa, cod, fecha) => useQuery({
  queryKey: ['asistencia', 'dia', empresa, cod, fecha],
  queryFn: () => api.getMarcasDia(empresa, cod, fecha),
  enabled: Boolean(empresa && cod && fecha),
});

export function useImportaciones() {
  const { seleccionadas } = useEmpresas();
  return useQuery({ queryKey: ['asistencia', 'importaciones', seleccionadas], queryFn: () => api.getImportaciones(seleccionadas) });
}

/** Cualquier cambio refresca todo el módulo. */
export function useAccionAsistencia(accion) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: accion,
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['asistencia'] }),
  });
}

export const useHorarios = () => useQuery({ queryKey: ['asistencia', 'horarios'], queryFn: api.getHorarios });

export function useHorarioPersonal(filtros) {
  const { seleccionadas } = useEmpresas();
  return useQuery({
    queryKey: ['asistencia', 'horario-personal', seleccionadas, filtros],
    queryFn: () => api.getHorarioPersonal(seleccionadas, filtros),
    placeholderData: (previo) => previo,
  });
}

export const useRol = (personal, desde, hasta) => useQuery({
  queryKey: ['asistencia', 'rol', personal, desde, hasta],
  queryFn: () => api.getRol(personal, desde, hasta),
  enabled: personal.length > 0,
});

export function useTareoPrevia(filtros) {
  const { seleccionadas } = useEmpresas();
  return useQuery({
    queryKey: ['asistencia', 'tareo-previa', seleccionadas, filtros],
    queryFn: () => api.getTareoPrevia(seleccionadas, filtros),
    placeholderData: (previo) => previo,
  });
}

export function useTareoCargado(filtros) {
  const { seleccionadas } = useEmpresas();
  return useQuery({
    queryKey: ['asistencia', 'tareo-cargado', seleccionadas, filtros],
    queryFn: () => api.getTareoCargado(seleccionadas, filtros),
    placeholderData: (previo) => previo,
  });
}

export function useJustificaciones(filtros) {
  const { seleccionadas } = useEmpresas();
  return useQuery({
    queryKey: ['asistencia', 'justificaciones', seleccionadas, filtros],
    queryFn: () => api.getJustificaciones(seleccionadas, filtros),
    placeholderData: (previo) => previo,
  });
}

export function useCondiciones(filtros) {
  const { seleccionadas } = useEmpresas();
  return useQuery({
    queryKey: ['asistencia', 'condiciones', seleccionadas, filtros],
    queryFn: () => api.getCondiciones(seleccionadas, filtros),
    placeholderData: (previo) => previo,
  });
}

export const useFeriados = (anio) => useQuery({
  queryKey: ['asistencia', 'feriados', anio], queryFn: () => api.getFeriados(anio), placeholderData: (previo) => previo,
});
