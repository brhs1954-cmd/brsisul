export default function handler(_req: any, res: any) {
  res.status(200).json({ ok: true, aiEnabled: Boolean(process.env.GEMINI_API_KEY) });
}
