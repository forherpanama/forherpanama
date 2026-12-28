// Publica legal/*.md como páginas del sitio: /web/terminos/, /web/privacidad/ los dos contratos y sus políticas.
// La versión oficial es la española; en inglés y portugués se agrega un resumen traducido.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const R = new URL('../', import.meta.url).pathname
const DOCS = ['terminos', 'privacidad', 'contrato-salon', 'contrato-profesional', 'politica-salon', 'politica-profesional']
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const linea = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>')
  .replace(/\[([^\]]+)\]/g, '<mark>$1</mark>').replace(/info@forherpanama\.com/g, '<a href="mailto:info@forherpanama.com">$&</a>')
function html(md) {
  const out = [], ls = md.split('\n'); let i = 0
  const lista = (re, t) => { const xs = []; while (i < ls.length && re.test(ls[i])) xs.push(`<li>${linea(ls[i++].replace(re, ''))}</li>`); out.push(`<${t}>${xs.join('')}</${t}>`) }
  while (i < ls.length) {
    const l = ls[i]
    if (!l.trim()) { i++; continue }
    const h = l.match(/^(#{1,3}) (.*)/)
    if (h) { out.push(`<h${h[1].length}${h[1].length === 2 ? ` id="s-${out.length}"` : ''}>${linea(h[2])}</h${h[1].length}>`); i++ }
    else if (/^- \[ \] /.test(l)) lista(/^- \[ \] /, 'ul')
    else if (/^- /.test(l)) lista(/^- /, 'ul')
    else if (/^\d+\. /.test(l)) lista(/^\d+\. /, 'ol')
    else if (l.startsWith('>')) { const xs = []; while (i < ls.length && ls[i].startsWith('>')) xs.push(ls[i++].replace(/^> ?/, '')); out.push(`<blockquote>${xs.filter(Boolean).map((x) => `<p>${linea(x)}</p>`).join('')}</blockquote>`) }
    else if (l.startsWith('|')) {
      const f = []; while (i < ls.length && ls[i].startsWith('|')) f.push(ls[i++].slice(1, -1).split('|').map((c) => linea(c.trim())))
      out.push(`<div class="legal-tabla"><table><thead><tr>${f[0].map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${f.slice(2).map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`)
    } else { out.push(`<p>${linea(l)}</p>`); i++ }
  }
  return out.join('\n')
}
const X = {
  es: { volver: 'Volver al inicio', otros: 'Otros documentos', terminos: 'Términos de servicio', privacidad: 'Política de privacidad', 'contrato-salon': 'Contrato para salones', 'contrato-profesional': 'Contrato para profesionales', 'politica-salon': 'Política de servicio para salones', 'politica-profesional': 'Política de conducta para profesionales' },
  en: { volver: 'Back to home', otros: 'Other documents', aviso: 'The official version is in Spanish and appears below. This summary helps you read it.', terminos: 'Terms of service', privacidad: 'Privacy policy', 'contrato-salon': 'Salon agreement', 'contrato-profesional': 'Professional agreement', 'politica-salon': 'Salon service policy', 'politica-profesional': 'Professional conduct policy',
    r: {
      'politica-salon': ['What you see in the app is true: premises, services and prices.', 'Trained staff, clean tools and products within their expiry date.', 'The client pays only the price she accepted.', 'The salon protects client data and is responsible for its team.', 'Injuries, harassment and other serious incidents are reported to For Her the same day.'],
      'politica-profesional': ['Treat every client with respect, and expect the same.', 'Clean tools and products within their expiry date.', 'Charge only the price the client accepted.', 'Protect her home, address and data.', 'If you do not feel safe, leave. It never counts against you.'],
      terminos: ['You go to a salon, or an independent professional comes to you. Salons work only at their premises; professionals work only at the client’s place.', 'For Her helps you find and book. The salon or professional you choose provides the service and charges for it.', 'For Her is free for you.', 'An appointment is firm once the business confirms it.', 'There are no fees for cancelling an appointment, arriving late or not showing up. If you can’t go, let the business know at least 12 hours before. Events follow the terms of their quote.', 'Nothing here takes away your rights under Panamanian law.'],
      privacidad: ['We use your data so you can book or receive bookings.', 'We do not sell your data.', 'The business that serves you only gets what it needs for that appointment or event.', 'You can view, correct, download and delete your data from the app.'],
      'contrato-salon': ['Basic plan: free. Your first 5 new clients are commission-free. After that, 20% of the first booking of each new client, once, up to $20. Founding members: 12%, up to $10, from October 2027.', 'Special events: 10% of the accepted quote, only if the event took place.', 'The salon works only at its premises. Services at the client’s place belong to independent professionals.', 'The salon sets its prices and hours, charges clients directly and is responsible for the service and its staff.', 'No exclusivity. Either party can leave with 30 days’ notice.'],
      'contrato-profesional': ['Basic plan: free. Your first 5 new clients are commission-free. After that, 20% of the first booking of each new client, once, up to $20. Founding members: 12%, up to $10, from October 2027.', 'Special events: 10% of the accepted quote, only if the event took place.', 'You work only at the client’s place. To serve clients at your own premises, register them separately as a salon.', 'You work for yourself: you set prices, hours and area, and accept or decline each request.', 'No exclusivity. Either party can leave with 30 days’ notice.'] } },
  pt: { volver: 'Voltar ao início', otros: 'Outros documentos', aviso: 'A versão oficial é em espanhol e aparece abaixo. Este resumo ajuda a ler.', terminos: 'Termos de serviço', privacidad: 'Política de privacidade', 'contrato-salon': 'Contrato para salões', 'contrato-profesional': 'Contrato para profissionais', 'politica-salon': 'Política de serviço para salões', 'politica-profesional': 'Política de conduta para profissionais',
    r: {
      'politica-salon': ['O que aparece no app é verdadeiro: espaço, serviços e preços.', 'Equipe capacitada, ferramentas limpas e produtos dentro da validade.', 'A cliente paga só o preço que aceitou.', 'O salão protege os dados da cliente e responde pela equipe.', 'Lesões, assédio e outros casos graves são informados ao For Her no mesmo dia.'],
      'politica-profesional': ['Trate cada cliente com respeito e espere o mesmo.', 'Ferramentas limpas e produtos dentro da validade.', 'Cobre só o preço que a cliente aceitou.', 'Proteja a casa, o endereço e os dados dela.', 'Se não se sentir segura, vá embora. Isso nunca conta contra você.'],
      terminos: ['Você vai a um salão, ou uma profissional autônoma vai até você. Os salões atendem só no próprio espaço; as profissionais, só em domicílio.', 'O For Her ajuda você a encontrar e reservar. O serviço é prestado e cobrado pelo salão ou pela profissional que você escolher.', 'O For Her é grátis para você.', 'O horário fica firme quando o negócio confirma.', 'Não há taxas por cancelar um agendamento, chegar atrasada ou não comparecer. Se não puder ir, avise com pelo menos 12 horas. Eventos seguem as condições da cotação.', 'Nada aqui tira os direitos que a lei do Panamá dá a você.'],
      privacidad: ['Usamos seus dados para você reservar ou receber reservas.', 'Não vendemos seus dados.', 'O negócio que atende você só recebe o necessário para aquele atendimento.', 'Você pode ver, corrigir, baixar e apagar seus dados pelo app.'],
      'contrato-salon': ['Plano Básico: grátis. Suas primeiras 5 clientes novas não pagam comissão. Depois, 20% do primeiro horário de cada cliente nova, uma vez, no máximo US$ 20. Fundadoras: 12%, no máximo US$ 10, a partir de outubro de 2027.', 'Eventos especiais: 10% da cotação aceita, só se o evento aconteceu.', 'O salão atende só no próprio espaço. O atendimento em domicílio é das profissionais autônomas.', 'O salão define preços e horários, cobra direto e responde pelo serviço e pela equipe.', 'Sem exclusividade. Qualquer parte pode sair com 30 dias de aviso.'],
      'contrato-profesional': ['Plano Básico: grátis. Suas primeiras 5 clientes novas não pagam comissão. Depois, 20% do primeiro horário de cada cliente nova, uma vez, no máximo US$ 20. Fundadoras: 12%, no máximo US$ 10, a partir de outubro de 2027.', 'Eventos especiais: 10% da cotação aceita, só se o evento aconteceu.', 'Você atende só em domicílio. Para atender em um espaço próprio, cadastre-o à parte como salão.', 'Você trabalha por conta própria: define preços, horários e região, e aceita ou recusa cada pedido.', 'Sem exclusividade. Qualquer parte pode sair com 30 dias de aviso.'] } },
}
for (const lang of ['es', 'en', 'pt']) for (const d of DOCS) {
  const md = readFileSync(`${R}legal/${d}.md`, 'utf8'), x = X[lang], pre = lang === 'es' ? '' : `${lang}/`, sube = lang === 'es' ? '../' : '../../'
  const cuerpo = html(md)
  const p = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${x[d]} · For Her Panamá</title>
  <meta name="robots" content="noindex">
  <link rel="icon" type="image/svg+xml" href="${sube}favicon.svg">
  <link href="https://fonts.googleapis.com/css2?family=Ubuntu:wght@300;400;500;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="${sube}estilos.css?v=209">
</head>
<body>
  <header class="cab scroll"><div class="cont cab-in"><a class="logo" href="/web/${pre}"><img src="${sube}img/mariposa.svg" alt="" width="38" height="30"><span><b>for her</b><small>PANAMÁ</small></span></a><nav class="legal-idiomas" aria-label="Idioma · Language">${['es', 'en', 'pt'].map((l) => `<a${l === lang ? ' aria-current="true"' : ''} href="/web/${l === 'es' ? '' : `${l}/`}${d}/" hreflang="${l}" lang="${l}">${l.toUpperCase()}</a>`).join('')}</nav></div></header>
  <main class="seccion"><article class="cont cont-angosto legal">
${lang === 'es' ? cuerpo : `<section class="legal-resumen"><h1>${x[d]}</h1><ul>${x.r[d].map((r) => `<li>${r}</li>`).join('')}</ul><p>${x.aviso}</p></section>\n<div lang="es">${cuerpo.replace('<h1>', '<h2>').replace('</h1>', '</h2>')}</div>`}
    <nav class="legal-otros"><b>${x.otros}</b>${DOCS.filter((o) => o !== d).map((o) => `<a href="/web/${pre}${o}/">${x[o]}</a>`).join('')}<a href="/web/${pre}">${x.volver}</a></nav>
  </article></main>
</body>
</html>
`
  mkdirSync(`${R}public/web/${pre}${d}`, { recursive: true }); writeFileSync(`${R}public/web/${pre}${d}/index.html`, p)
}
console.log('Páginas legales al día')
