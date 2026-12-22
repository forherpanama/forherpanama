#!/usr/bin/env python3
"""Correos de For Her en español, inglés y portugués.
Cambia textos o diseño aquí y corre:  python3 correos/generar.py
 - email-templates/   cuenta nueva y contraseña (los envía el sistema de sesión de AWS Amplify)
 - correos/           cita confirmada (la envía el servidor de la app)
"""
import json, os, sys
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITIO = 'https://preview-he5c--forherpanama.amplify.app'   # cambiar por el dominio final al publicar
F = "'Ubuntu', 'Trebuchet MS', Helvetica, Arial, sans-serif"
FUCSIA, CIRUELA, BLUSH, GRIS, LINEA = '#D9047F', '#2B1B2E', '#FCE6F1', '#65555F', '#E6D9E1'

COMUN = {
 'es': dict(lema='Tu belleza, a un toque.', pie='Recibes este correo porque tienes una cuenta en For Her.', enlace='Si el botón no abre, copia este enlace en tu navegador:', terminos='Términos', privacidad='Privacidad'),
 'en': dict(lema='Your beauty, one tap away.', pie='You are receiving this email because you have a For Her account.', enlace='If the button does not open, copy this link into your browser:', terminos='Terms', privacidad='Privacy'),
 'pt': dict(lema='Sua beleza, a um toque.', pie='Você recebeu este e-mail porque tem uma conta na For Her.', enlace='Se o botão não abrir, copie este link no seu navegador:', terminos='Termos', privacidad='Privacidade'),
}
VERIFICACION = {
 'es': dict(asunto='Confirma tu correo en For Her', previa='Un toque y tu cuenta queda lista.', titulo='Te damos la bienvenida a For Her', texto='Confirma tu correo para activar tu cuenta. Después podrás reservar en un salón cerca de ti o pedir una profesional a domicilio.', boton='Confirmar mi correo', nota='¿No creaste esta cuenta? Ignora este mensaje y no se activará.'),
 'en': dict(asunto='Confirm your email for For Her', previa='One tap and your account is ready.', titulo='Welcome to For Her', texto='Confirm your email to activate your account. Then you can book a salon near you or have a beauty professional come to your home.', boton='Confirm my email', nota='Did not create this account? Ignore this message and it will not be activated.'),
 'pt': dict(asunto='Confirme seu e-mail na For Her', previa='Um toque e sua conta fica pronta.', titulo='Boas-vindas à For Her', texto='Confirme seu e-mail para ativar sua conta. Depois você poderá agendar em um salão perto de você ou pedir uma profissional em domicílio.', boton='Confirmar meu e-mail', nota='Não criou esta conta? Ignore esta mensagem e ela não será ativada.'),
}
CLAVE = {
 'es': dict(asunto='Cambia tu contraseña de For Her', previa='Pediste cambiar tu contraseña.', titulo='Crea una contraseña nueva', texto='Recibimos una solicitud para cambiar la contraseña de tu cuenta. Toca el botón para elegir una nueva.', boton='Cambiar mi contraseña', nota='¿No la pediste? Ignora este mensaje: tu contraseña sigue igual. For Her nunca te pedirá tu contraseña por correo, WhatsApp ni teléfono.'),
 'en': dict(asunto='Reset your For Her password', previa='You asked to change your password.', titulo='Create a new password', texto='We received a request to change the password for your account. Tap the button to choose a new one.', boton='Change my password', nota='Did not ask for this? Ignore this message: your password stays the same. For Her will never ask for your password by email, WhatsApp or phone.'),
 'pt': dict(asunto='Troque sua senha da For Her', previa='Você pediu para trocar sua senha.', titulo='Crie uma nova senha', texto='Recebemos um pedido para trocar a senha da sua conta. Toque no botão para escolher uma nova.', boton='Trocar minha senha', nota='Não fez este pedido? Ignore esta mensagem: sua senha continua a mesma. A For Her nunca vai pedir sua senha por e-mail, WhatsApp ou telefone.'),
}
CITA = {
 'es': dict(asunto='Cita confirmada: {{fecha}}, {{hora}}', previa='{{negocio}} te espera.', titulo='{{nombre}}, tu cita está confirmada', con='Con', serv='Servicios', donde='Dónde', total='Total', pago='Pagas directo a {{negocio}}. For Her no te cobra nada.', boton='Ver mi cita', mapa='Cómo llegar', nota='¿Cambiaron tus planes? Reprograma o cancela desde Mis citas. {{politica}}'),
 'en': dict(asunto='Appointment confirmed: {{fecha}}, {{hora}}', previa='{{negocio}} is expecting you.', titulo='{{nombre}}, your appointment is confirmed', con='With', serv='Services', donde='Where', total='Total', pago='You pay {{negocio}} directly. For Her does not charge you anything.', boton='View my appointment', mapa='Get directions', nota='Change of plans? Reschedule or cancel from My appointments. {{politica}}'),
 'pt': dict(asunto='Agendamento confirmado: {{fecha}}, {{hora}}', previa='{{negocio}} espera por você.', titulo='{{nombre}}, seu agendamento está confirmado', con='Com', serv='Serviços', donde='Onde', total='Total', pago='Você paga direto para {{negocio}}. A For Her não cobra nada de você.', boton='Ver meu agendamento', mapa='Como chegar', nota='Mudou de planos? Remarque ou cancele em Meus agendamentos. {{politica}}'),
}
CANCELADA = {
 'es': dict(asunto='Cita cancelada: {{fecha}}, {{hora}}', previa='{{negocio}} no podrá atenderte.', titulo='{{nombre}}, tu cita fue cancelada', serv='Servicios', con='Con', disculpa='Lamentamos el cambio. Puedes elegir otro horario u otra opción cerca de ti.', boton='Buscar otra opción', nota='For Her no te cobró nada por esta cita.'),
 'en': dict(asunto='Appointment cancelled: {{fecha}}, {{hora}}', previa='{{negocio}} will not be able to see you.', titulo='{{nombre}}, your appointment was cancelled', serv='Services', con='With', disculpa='We are sorry about the change. You can choose another time or another option near you.', boton='Find another option', nota='For Her did not charge you anything for this appointment.'),
 'pt': dict(asunto='Agendamento cancelado: {{fecha}}, {{hora}}', previa='{{negocio}} não poderá atender você.', titulo='{{nombre}}, seu agendamento foi cancelado', serv='Serviços', con='Com', disculpa='Lamentamos a mudança. Você pode escolher outro horário ou outra opção perto de você.', boton='Buscar outra opção', nota='A For Her não cobrou nada por este agendamento.'),
}

def boton(txt, url):
    return f'<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="{FUCSIA}" style="border-radius:999px"><a href="{url}" style="display:inline-block;padding:16px 32px;font:500 17px/1.2 {F};color:#ffffff;text-decoration:none">{txt}</a></td></tr></table>'

def pagina(lang, c, cuerpo):
    k = COMUN[lang]
    return f'''{{{{!subject: {c['asunto']}}}}}
<!doctype html>
<html lang="{'pt-BR' if lang == 'pt' else lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>For Her</title>
<style>
@media (max-width: 480px) {{ .lado {{ padding-left: 24px !important; padding-right: 24px !important }} .t {{ font-size: 28px !important }} }}
</style>
</head>
<body style="margin:0;padding:0;background:{BLUSH}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">{c['previa']}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="{BLUSH}"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="max-width:560px;border-radius:24px;overflow:hidden">
<tr><td class="lado" bgcolor="{FUCSIA}" style="padding:28px 40px"><img src="{SITIO}/web/img/correo/logo.png" width="150" height="46" alt="for her Panamá" style="display:block;border:0;font:500 24px/46px {F};color:#ffffff"></td></tr>
<tr><td class="lado" style="padding:40px 40px 36px">
<h1 class="t" style="margin:0 0 16px;font:500 32px/1.15 {F};letter-spacing:-.5px;color:{CIRUELA}">{c['titulo']}</h1>
{cuerpo}
</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px"><tr><td class="lado" style="padding:24px 40px;font:400 13px/1.6 {F};color:{GRIS}">
<b style="font-weight:500;color:{CIRUELA}">{k['lema']}</b><br>{k['pie']}<br>
<a href="{SITIO}/web/terminos/" style="color:{GRIS}">{k['terminos']}</a> &nbsp; <a href="{SITIO}/web/privacidad/" style="color:{GRIS}">{k['privacidad']}</a>
</td></tr></table>
</td></tr></table>
</body>
</html>
'''
P = lambda t, extra='': f'<p style="margin:0 0 28px;font:400 17px/1.6 {F};color:{CIRUELA};{extra}">{t}</p>'
NOTA = lambda t: f'<p style="margin:0;font:400 14px/1.6 {F};color:{GRIS}">{t}</p>'

def simple(lang, c, var):
    return pagina(lang, c, P(c['texto']) + boton(c['boton'], var)
        + f'<p style="margin:28px 0 24px;font:400 14px/1.6 {F};color:{GRIS}">{COMUN[lang]["enlace"]}<br><a href="{var}" style="color:#A8035F;word-break:break-all">{var}</a></p>'
        + f'<div style="border-top:1px solid {LINEA};padding-top:20px">{NOTA(c["nota"])}</div>')

def cita(lang, c):
    fila = lambda a, b, fuerte=False: f'<tr><td valign="top" style="padding:12px 16px 12px 0;border-top:1px solid {LINEA};font:400 15px/1.5 {F};color:{GRIS};white-space:nowrap">{a}</td><td valign="top" style="padding:12px 0;border-top:1px solid {LINEA};font:{500 if fuerte else 400} {18 if fuerte else 16}px/1.5 {F};color:{CIRUELA}">{b}</td></tr>'
    return pagina(lang, c,
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px"><tr><td bgcolor="{BLUSH}" style="border-radius:16px;padding:20px 24px;font:500 24px/1.25 {F};color:#A8035F">{{{{fecha}}}}<br>{{{{hora}}}}</td></tr></table>'
        + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">'
        + fila(c['con'], '{{negocio}}') + fila(c['serv'], '{{servicios}}') + fila(c['donde'], f'{{{{lugar}}}}<br><a href="{{{{urlMapa}}}}" style="color:#A8035F">{c["mapa"]}</a>') + fila(c['total'], '{{total}}', True)
        + '</table>' + f'<p style="margin:4px 0 28px;font:400 14px/1.6 {F};color:{GRIS}">{c["pago"]}</p>' + boton(c['boton'], '{{urlCita}}')
        + f'<div style="border-top:1px solid {LINEA};margin-top:28px;padding-top:20px">{NOTA(c["nota"])}</div>')

def cancelada(lang, c):
    fila = lambda a, b: f'<tr><td valign="top" style="padding:12px 16px 12px 0;border-top:1px solid {LINEA};font:400 15px/1.5 {F};color:{GRIS};white-space:nowrap">{a}</td><td valign="top" style="padding:12px 0;border-top:1px solid {LINEA};font:400 16px/1.5 {F};color:{CIRUELA}">{b}</td></tr>'
    return pagina(lang, c, P('{{razon}} ' + c['disculpa'], 'margin-bottom:20px')
        + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px">'
        + fila({'es': 'Fecha', 'en': 'Date', 'pt': 'Data'}[lang], '{{fecha}}, {{hora}}') + fila(c['con'], '{{negocio}}') + fila(c['serv'], '{{servicios}}') + '</table>'
        + boton(c['boton'], '{{urlInicio}}') + f'<div style="border-top:1px solid {LINEA};margin-top:28px;padding-top:20px">{NOTA(c["nota"])}</div>')

def escribir(ruta, t): open(os.path.join(RAIZ, ruta), 'w').write(t); print(ruta)
CITAS, CANCELADAS = {}, {}
for lang in ('es', 'en', 'pt'):
    v, r = simple(lang, VERIFICACION[lang], '{{confirmationUrl}}'), simple(lang, CLAVE[lang], '{{resetUrl}}')
    escribir(f'email-templates/verification.{lang}.html', v); escribir(f'email-templates/resetPassword.{lang}.html', r)
    if lang == 'es': escribir('email-templates/verification.html', v); escribir('email-templates/resetPassword.html', r)   # idioma por defecto
    CITAS[lang] = cita(lang, CITA[lang]); escribir(f'correos/cita-confirmada.{lang}.html', CITAS[lang])
    CANCELADAS[lang] = cancelada(lang, CANCELADA[lang]); escribir(f'correos/cita-cancelada.{lang}.html', CANCELADAS[lang])
# El servidor lee la cita confirmada desde aquí
escribir('server/plantillas.mjs', '// Creado por correos/generar.py. No editar a mano.\nexport const CITA_CONFIRMADA = ' + json.dumps(CITAS, ensure_ascii=False, indent=1) + '\nexport const CITA_CANCELADA = ' + json.dumps(CANCELADAS, ensure_ascii=False, indent=1) + '\n')
