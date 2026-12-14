import nodemailer from "nodemailer";

const textFor = (code: string) =>
  `Your Hallmark admin OTP is ${code}. It expires in 10 minutes. If you did not ask for this, ignore the email.`;

async function sendWithGmail(to: string, code: string) {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  if (!user || !pass) return false;
  const transport = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });
  await transport.sendMail({
    from: `Hallmark Attendance <${user}>`,
    to,
    subject: "Hallmark admin password reset",
    text: textFor(code),
  });
  return true;
}

async function sendWithResend(to: string, code: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const from = process.env.OTP_FROM || "Hallmark Attendance <onboarding@resend.dev>";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: "Hallmark admin password reset",
      text: textFor(code),
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(
      body.includes("only send testing emails")
        ? "Resend free mode only emails kristyjam343@gmail.com. Use Gmail app password instead (GMAIL_USER + GMAIL_APP_PASSWORD on Vercel)."
        : `Email failed: ${body.slice(0, 180)}`,
    );
  }
  return true;
}

export async function sendOtpEmail(to: string, code: string) {
  if (await sendWithGmail(to, code)) return;
  if (await sendWithResend(to, code)) return;
  throw new Error("No mail set up. Add GMAIL_USER and GMAIL_APP_PASSWORD on Vercel.");
}
