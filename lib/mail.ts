import nodemailer from "nodemailer";

const textFor = (code: string) =>
  `Your Hallmark admin OTP is ${code}. It expires in 10 minutes. If you did not ask for this, ignore the email.`;

async function sendWithBrevo(to: string, code: string) {
  const key = process.env.BREVO_API_KEY;
  const sender = process.env.BREVO_SENDER;
  if (!key || !sender) return false;
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": key,
      "Content-Type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender: { email: sender, name: "Hallmark Attendance" },
      to: [{ email: to }],
      subject: "Hallmark admin password reset",
      textContent: textFor(code),
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Brevo failed: ${body.slice(0, 220)}`);
  }
  return true;
}

async function sendWithGmail(to: string, code: string) {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  if (!user || !pass) return false;
  const transport = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  await transport.sendMail({
    from: `Hallmark Attendance <${user}>`,
    to,
    subject: "Hallmark admin password reset",
    text: textFor(code),
  });
  return true;
}

export async function sendOtpEmail(to: string, code: string) {
  if (await sendWithBrevo(to, code)) return;
  if (await sendWithGmail(to, code)) return;
  throw new Error("Mail is not set. Add BREVO_API_KEY and BREVO_SENDER on Vercel.");
}
