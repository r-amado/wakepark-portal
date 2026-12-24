export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function yearOf(date: string): string {
  return date.slice(0, 4);
}

export const ACTION_LABELS: Record<string, string> = {
  otp_pedido_nao_autorizado: "Pedido de código recusado",
  otp_sem_envio: "Código pedido sem envio de correio",
  otp_enviado: "Código enviado",
  otp_envio_falhou: "Falha no envio do código",
  otp_invalido: "Código inválido",
  sessao_iniciada: "Sessão iniciada",
  sessao_arranque: "Sessão de arranque",
  sessao_terminada: "Sessão terminada",
  arranque_recusado: "Arranque recusado",
  abriu_pdf: "Abriu PDF",
  descarregou_pdf: "Descarregou PDF",
  allowlist_atualizada: "Lista de acesso atualizada",
  allowlist_removida: "Acesso removido",
  codigo_emitido: "Código emitido por administrador",
  documento_carregado: "Documento carregado",
};
