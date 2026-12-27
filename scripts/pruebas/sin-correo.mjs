// Se carga antes del servidor de /api en las pruebas locales: ningún correo sale de esta máquina.
import nodemailer from 'nodemailer'
nodemailer.createTransport = () => ({ sendMail: async (m) => { console.log('correo (no enviado):', m.subject); return { accepted: [m.to] } } })
