export async function sendOtpEmail(to: string, code: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.OTP_FROM || "Hallmark Attendance <onboarding@resend.dev>";
  if (!key) {
    throw new Error("Email is not connected. Add RESEND_API_KEY on Vercel.");
  }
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
      text: `Your admin OTP is ${code}. It expires in 10 minutes. If you did not ask for this, ignore the email.`,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Email failed: ${body.slice(0, 180)}`);
  }
}
