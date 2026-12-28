/* Casa em Dia: endereço da nuvem opcional. Vazio, a sincronização fica desligada e o app funciona igual, só neste aparelho.
   Passo a passo no README, em "O mesmo quadro nos dois celulares". Aqui entra somente a chave PÚBLICA (sb_publishable_... ou anon).
   Nunca cole a chave secreta (sb_secret_... ou service_role): o app recusa, e ela daria acesso a tudo. */
globalThis.CD_NUVEM = {
  url: '',
  chave: ''
};
