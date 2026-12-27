// Nombre con que aparece la cuenta en la app autenticadora. Producción y pruebas tienen claves distintas: el nombre las distingue.
export const EMISOR = window.location.hostname.startsWith('preview-') ? 'For Her Panamá (pruebas)' : 'For Her Panamá'
