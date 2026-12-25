import type { SendEmailParams } from '../../services/email-service'

export function passwordResetEmail(to: string, link: string): SendEmailParams {
  return {
    to,
    subject: 'Redefina sua senha do Deck',
    text: [
      'Recebemos um pedido para redefinir a senha da sua conta no Deck.',
      `Para criar uma nova senha, abra este link: ${link}`,
      'O link vale por 1 hora e só pode ser usado uma vez.',
      'Se não foi você que pediu, ignore este e-mail. Sua senha continua a mesma.',
    ].join('\n\n'),
    html: [
      '<div style="max-width:480px;margin:0 auto;font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#1f002e">',
      '<h1 style="font-size:24px">Redefina sua senha</h1>',
      '<p>Recebemos um pedido para redefinir a senha da sua conta no Deck.</p>',
      `<p><a href="${link}" style="display:inline-block;padding:12px 24px;border-radius:6px;background:#1f002e;color:#ffffff;text-decoration:none">Criar nova senha</a></p>`,
      `<p style="font-size:14px">Se o botão não funcionar, copie este link no navegador:<br><a href="${link}" style="word-break:break-all">${link}</a></p>`,
      '<p style="font-size:14px">O link vale por 1 hora e só pode ser usado uma vez. Se não foi você que pediu, ignore este e-mail. Sua senha continua a mesma.</p>',
      '</div>',
    ].join('\n'),
  }
}
