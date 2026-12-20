const nodemailer = require('nodemailer');

let transporter = null;
function getTransporter() {
  if (transporter || !process.env.SMTP_HOST) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return transporter;
}

exports.mailEnabled = () => Boolean(process.env.SMTP_HOST);

// Sends an e-mail. Without SMTP settings the message is printed to the console
// (handy for development) and `false` is returned.
exports.sendMail = async ({ to, subject, text }) => {
  const t = getTransporter();
  if (!t) {
    if (process.env.NODE_ENV !== 'test') console.log(`\n[mail:dev] To: ${to}\nSubject: ${subject}\n${text}\n`);
    return false;
  }
  await t.sendMail({ from: process.env.MAIL_FROM || 'Smart Blog <no-reply@smartblog.local>', to, subject, text });
  return true;
};
