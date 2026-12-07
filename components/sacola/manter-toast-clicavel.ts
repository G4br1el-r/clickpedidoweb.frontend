type EventoFora = {
  target: EventTarget | null
  detail?: { originalEvent?: { target?: EventTarget | null } }
  preventDefault: () => void
}

export function manterToastClicavel(evento: EventoFora) {
  const alvo = evento.detail?.originalEvent?.target ?? evento.target
  if (alvo instanceof Element && alvo.closest("[data-sonner-toaster]")) {
    evento.preventDefault()
  }
}
