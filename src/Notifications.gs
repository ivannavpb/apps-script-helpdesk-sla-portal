/**
 * Pluggable Notifications Dispatcher (Telegram Bot API & Email)
 *
 * All secrets are loaded dynamically from ScriptProperties so zero credentials
 * are ever committed to source control. In local preview / unconfigured mode,
 * notifications are formatted and recorded cleanly as dry-run audit events.
 */

function formatTelegramTicketHtml(ticket, routing) {
  const lines = [
    '<b>🎫 Nuevo Ticket ' + ticket.code + '</b>',
    '<b>Portal:</b> ' + ticket.portalLevel,
    '<b>Equipo:</b> ' + routing.team,
    '<b>Origen:</b> ' + (ticket.storeName || ticket.department || 'Corporativo'),
    '<b>Categoría:</b> ' + ticket.category,
    '<b>Prioridad:</b> ' + ticket.priority,
    '<b>Descripción:</b> ' + String(ticket.description || '').slice(0, 180)
  ];
  return lines.join('\n');
}

function dispatchTelegramNotification(ticket, routing) {
  const htmlBody = formatTelegramTicketHtml(ticket, routing);
  try {
    if (typeof PropertiesService === 'undefined' || typeof UrlFetchApp === 'undefined') {
      return { delivered: false, mode: 'dry_run', preview: htmlBody };
    }
    const props = PropertiesService.getScriptProperties();
    const token = props.getProperty('TELEGRAM_BOT_TOKEN');
    const chatId = props.getProperty('TELEGRAM_DEFAULT_CHAT_ID');
    if (!token || !chatId) {
      return { delivered: false, mode: 'unconfigured_dry_run', preview: htmlBody };
    }
    const response = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        chat_id: chatId,
        text: htmlBody,
        parse_mode: 'HTML'
      }),
      muteHttpExceptions: true
    });
    return {
      delivered: response.getResponseCode() === 200,
      mode: 'live',
      statusCode: response.getResponseCode()
    };
  } catch (err) {
    return { delivered: false, mode: 'error', error: String(err) };
  }
}

function dispatchDevelopmentEmail(ticket) {
  const subject = '[NovaRetail Dev] ' + ticket.code + ' - ' + ticket.category;
  const body = [
    'Nuevo requerimiento de Desarrollo registrado desde Portal L2:',
    '',
    'Código: ' + ticket.code,
    'Solicitante: ' + ticket.requesterName + ' (' + ticket.department + ')',
    'Problema Actual: ' + (ticket.devProblem || ticket.description),
    'Criterios de Aceptación: ' + (ticket.devAcceptance || 'No especificado')
  ].join('\n');

  try {
    if (typeof PropertiesService === 'undefined' || typeof MailApp === 'undefined') {
      return { delivered: false, mode: 'dry_run', subject: subject };
    }
    const recipient = PropertiesService.getScriptProperties().getProperty('DEV_INBOX_EMAIL');
    if (!recipient) {
      return { delivered: false, mode: 'unconfigured_dry_run', subject: subject };
    }
    MailApp.sendEmail(recipient, subject, body);
    return { delivered: true, mode: 'live', subject: subject };
  } catch (err) {
    return { delivered: false, mode: 'error', error: String(err) };
  }
}
