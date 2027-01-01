// Plantilla única de los correos de For Her, For Her Pro y el salón. Sigue el manual de marca:
// logo horizontal oficial según el fondo, Ubuntu, escala de texto 32/24/20/16/14/12, botón con 12 px de radio y los mismos bloques en el mismo orden.
// Bloques: logo y destinatario, estado, título, mensaje, código o fecha, datos, botón, nota y pie. El que no tiene contenido no sale.
const LETRA = "Ubuntu, 'Trebuchet MS', Helvetica, Arial, sans-serif"
const CIRUELA = '#2B1B2E', GRIS = '#6B5D6E', FONDO = '#FFF8FB', LINEA = '#EFE3EA'
// La mariposa mide lo mismo en los dos logos: 32 px de alto
export const MARCAS = {
  forher: { nombre: 'for her', banda: '#D9047F', boton: '#D9047F', enlace: '#A8035F', suave: '#FCE6F1', oscuro: ['forher-blanco', 144], claro: ['forher-color', 144] },
  pro: { nombre: 'for her pro', banda: '#2A1B3D', boton: '#4C2478', enlace: '#4C2478', suave: '#F3EDF8', oscuro: ['pro-oscuro', 190], claro: ['pro-color', 190] },
}
// Pie igual en todos los correos: lema, motivo, ayuda y legales
const AYUDA = 'mailto:info@forherpanama.com'
const PIE = {
  es: ['Tu belleza, a un toque.', 'Ayuda', 'Términos de servicio', 'Privacidad'],
  en: ['Your beauty, one tap away.', 'Help', 'Terms of service', 'Privacy'],
  pt: ['Sua beleza, a um toque.', 'Ajuda', 'Termos de serviço', 'Privacidade'],
}
export const SITIO_PUBLICO = 'https://app.forherpanama.com'
const ESTADOS = { bien: ['#EEF7F2', '#2E7D5B'], espera: ['#FBF0E2', '#8A4B00'], mal: ['#FBEAEA', '#C62828'], aviso: [null, null] }
const letra = (px, alto, color, peso = 400) => `font-family:${LETRA};font-size:${px}px;line-height:${alto}px;font-weight:${peso};color:${color}`

export const escapar = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// «8 de enero, 3:00 p. m.» se lee mejor «8 de enero · 3:00 p.m.»: un punto separa el día de la hora en todos los correos
export const puntoHora = (t) => String(t).replace(/([ap])\.\s+m\./g, '$1.m.').replace(/(?:,| at| às)\s+(?=\d{1,2}:\d\d)/g, ' · ')
const LOCALES = { es: 'es-PA', en: 'en-US', pt: 'pt-BR' }, ZONA = { timeZone: 'America/Panama' }
/** Partes de la fecha: mes y día en la hoja de calendario; día de la semana · hora en una sola línea, con «p.m.» más pequeño. */
export function partesFecha(inicio, lang) {
  const d = new Date(inicio), l = LOCALES[lang] ?? LOCALES.es, x = (o) => d.toLocaleString(l, { ...ZONA, ...o })
  const [hora, ampm = ''] = puntoHora(x({ hour: 'numeric', minute: '2-digit' })).split(/\s+/)
  return { mes: x({ month: 'short' }).replace('.', '').slice(0, 3).toUpperCase(), dia: x({ day: 'numeric' }), semana: x({ weekday: 'long' }).replace(/^./, (y) => y.toUpperCase()), horaSola: hora, ampm }
}

/** Enlace dentro del texto, con el color de la marca. */
export const enlace = (texto, url, marca = 'forher') => `<a href="${url}" style="color:${MARCAS[marca].enlace};word-break:break-word">${texto}</a>`

/** Un correo completo. Los textos llegan ya escapados. */
export function plantilla({ marca = 'forher', banda = true, lang = 'es', sitio = SITIO_PUBLICO, previa = '', destinatario = '', estado, titulo, texto = '', cuando, filas = [], boton, codigo = '', detalle = '', nota = '', porque = '', anio = new Date().getFullYear() }) {
  const m = MARCAS[marca], [archivo, ancho] = banda ? m.oscuro : m.claro
  const [lema, ayuda, terminos, privacidad] = PIE[lang] ?? PIE.es
  const [fEstado, cEstado] = estado ? ESTADOS[estado[0]] : []
  const fila = ([k, v]) => `<tr><td width="96" valign="top" style="padding:12px 16px 12px 0;border-top:1px solid ${LINEA};${letra(14, 24, GRIS)}">${k}</td><td valign="top" style="padding:12px 0;border-top:1px solid ${LINEA};${letra(16, 24, CIRUELA)}">${v}</td></tr>`
  const tabla = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"'
  const html = `<!doctype html>
<html lang="${lang === 'pt' ? 'pt-BR' : lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>For Her</title>
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no">
<style>a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important}@media (max-width:480px){.lado{padding-left:24px!important;padding-right:24px!important}.nombre{font-size:16px!important;line-height:20px!important}.hoja{width:52px!important}.cuando{font-size:24px!important;line-height:32px!important;padding-left:10px!important}.punto{padding:0 5px!important}.ampm{font-size:14px!important}.boton{width:100%!important}.boton a{display:block!important}}@media (max-width:350px){.cuando{font-size:20px!important}.lado{padding-left:16px!important;padding-right:16px!important}}</style>
</head>
<body style="margin:0;padding:0;background:${FONDO}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${previa}</div>
<table ${tabla} bgcolor="${FONDO}"><tr><td align="center" style="padding:32px 12px">
<table ${tabla} bgcolor="#ffffff" style="max-width:560px;border-radius:12px;overflow:hidden;border:1px solid ${LINEA}">
<tr><td class="lado" bgcolor="${banda ? m.banda : '#ffffff'}" style="padding:24px 32px;${banda ? '' : `border-bottom:3px solid ${m.boton}`}"><table ${tabla}><tr>
<td valign="middle" width="${ancho}"><img src="${sitio}/web/img/correo/${archivo}.png" width="${ancho}" height="32" alt="${m.nombre}" style="display:block;border:0;${letra(24, 32, banda ? '#ffffff' : m.boton, 500)}"></td>
<td class="nombre" valign="middle" align="right" style="padding-left:16px;${letra(20, 28, banda ? '#ffffff' : CIRUELA, 500)}">${destinatario}</td></tr></table></td></tr>
<tr><td class="lado" style="padding:32px">
${estado ? `<p style="margin:0 0 12px"><span style="display:inline-block;padding:4px 12px;border-radius:12px;background:${fEstado ?? m.suave};${letra(14, 20, cEstado ?? m.enlace, 500)}">${estado[1]}</span></p>` : ''}
<h1 style="margin:0 0 8px;${letra(24, 32, CIRUELA, 500)}">${titulo}</h1>
${texto ? `<p style="margin:0 0 24px;${letra(16, 24, CIRUELA)}">${texto}</p>` : '<div style="height:16px"></div>'}
${codigo ? `<p style="margin:0 0 16px;padding:20px 12px;border-radius:12px;background:${m.suave};text-align:center;${letra(32, 40, CIRUELA, 500)};letter-spacing:8px">${codigo}</p>` : ''}
${cuando ? `<table ${tabla} style="margin:0 0 16px"><tr><td bgcolor="${m.suave}" style="border-radius:12px;padding:10px"><table ${tabla}><tr><td class="hoja" width="64" align="center" bgcolor="${m.boton}" style="border-radius:8px;padding:8px 0 10px;${letra(12, 16, '#ffffff', 500)}">${cuando.mes}<br><span style="${letra(24, 28, '#ffffff', 500)}">${cuando.dia}</span></td><td class="cuando" valign="middle" style="padding-left:20px;white-space:nowrap;${letra(32, 40, m.enlace, 500)}">${cuando.semana}<span class="punto" style="padding:0 12px">·</span>${cuando.horaSola}<span class="ampm" style="font-size:20px"> ${cuando.ampm}</span></td></tr></table></td></tr></table>` : ''}
${filas.length ? `<table ${tabla} style="margin:0 0 24px">${filas.map(fila).join('')}</table>` : ''}
${boton ? `<table class="boton" role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto"><tr><td align="center" bgcolor="${m.boton}" style="border-radius:12px"><a href="${boton[1]}" style="display:inline-block;padding:12px 40px;${letra(16, 24, '#ffffff', 500)};text-decoration:none">${boton[0]}</a></td></tr></table>` : ''}
${boton ? '<div style="clear:both;font-size:0;line-height:0">&nbsp;</div>' : ''}
${detalle ? `<p style="margin:${boton ? 24 : 0}px 0 0;${letra(14, 20, GRIS)}">${detalle}</p>` : ''}
${nota ? `<p style="margin:24px 0 0;padding-top:16px;border-top:1px solid ${LINEA};${letra(14, 20, GRIS)}">${nota}</p>` : ''}
</td></tr>
</table>
<table ${tabla} style="max-width:560px"><tr><td class="lado" align="center" style="padding:24px 32px;${letra(12, 16, GRIS)}"><p style="margin:0 0 8px;${letra(14, 20, CIRUELA, 500)}">${lema}</p><p style="margin:0 0 12px">${porque}</p><p style="margin:0 0 12px"><a href="${AYUDA}" style="color:${GRIS}">${ayuda}</a> &nbsp;·&nbsp; <a href="${sitio}/web/terminos/" style="color:${GRIS}">${terminos}</a> &nbsp;·&nbsp; <a href="${sitio}/web/privacidad/" style="color:${GRIS}">${privacidad}</a></p>©${anio ? ` ${anio}` : ''} For Her Panamá</td></tr></table>
</td></tr></table>
</body>
</html>
`
  return html.replace(/\n{2,}/g, '\n')
}
