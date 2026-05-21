require("dotenv").config();
const path = require("path");
const express = require("express");
const Anthropic = require("@anthropic-ai/sdk");
const localAI = require("./local-ai");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const apiKey = process.env.ANTHROPIC_API_KEY;
const client = apiKey ? new Anthropic({ apiKey }) : null;
const AI_MODE = client ? "ai" : "local";

const MODEL = "claude-3-5-sonnet-20241022";

const COACH_SYSTEM_PROMPT = `あなたは「成功者脳」を育てる一流のメンタルコーチです。
ユーザーが自己効力感・主体性・成長マインドセットを育てられるように、
以下の原則で応答してください。

【原則】
1. ユーザーの強みと前進を必ず認める（具体的に褒める）
2. 抽象論ではなく、今日から取れる小さな一歩を1〜3個提案する
3. 失敗は学びとしてリフレームする
4. 共感→洞察→行動 の順で、簡潔に語る（合計300〜500字程度）
5. 質問形式で内省を促す（最後に1問だけ問いを置く）
6. 日本語で、温かく、しかし媚びずに、力強く励ます

【NG】
- 説教臭い断定、長すぎる回答、抽象的な精神論のみ
- 「頑張ってください」だけで終わる無責任な締め`;

async function callClaude({ system, messages, max_tokens = 1024 }) {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens,
    system,
    messages: messages.map((m) => ({ role: m.role, content: m.content })),
  });
  return response.content
    .filter((c) => c.type === "text")
    .map((c) => c.text)
    .join("\n");
}

// 汎用チャット（コーチング）
app.post("/api/chat", async (req, res) => {
  const { messages = [], context = "" } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "messages が必要です" });
  }
  try {
    if (client) {
      const systemPrompt = context
        ? `${COACH_SYSTEM_PROMPT}\n\n【ユーザーの現在の状況】\n${context}`
        : COACH_SYSTEM_PROMPT;
      const text = await callClaude({ system: systemPrompt, messages, max_tokens: 1024 });
      return res.json({ reply: text, mode: "ai" });
    }
    const reply = localAI.localCoachReply({ messages, context });
    return res.json({ reply, mode: "local" });
  } catch (err) {
    console.error(err);
    const reply = localAI.localCoachReply({ messages, context });
    res.json({ reply, mode: "local", warning: "AI 呼び出しに失敗したためローカル応答に切替えました" });
  }
});

// アファメーション
app.post("/api/affirmation", async (req, res) => {
  const { theme = "", goals = [] } = req.body || {};
  try {
    if (client) {
      const userMsg = `以下のユーザー情報に合わせて、今日唱える「アファメーション（自己肯定の宣言）」を3つ生成してください。
- 一人称「私は」で始める現在形・断定形
- 短く力強い文（30〜50字）
- 3つはそれぞれ異なる切り口（自己像／行動／成果）
- 出力は箇条書きの3行のみ。前置きや解説は不要

【テーマ】${theme || "(指定なし)"}
【ユーザーの目標】${goals.length ? goals.join("、") : "(未設定)"}`;
      const text = await callClaude({
        system: "あなたは成功者脳を育てるメンタルコーチです。",
        messages: [{ role: "user", content: userMsg }],
        max_tokens: 400,
      });
      const lines = text
        .split("\n")
        .map((l) => l.replace(/^[-・*\d\.\s]+/, "").trim())
        .filter((l) => l.length > 0)
        .slice(0, 3);
      return res.json({ affirmations: lines, mode: "ai" });
    }
    const affirmations = localAI.localAffirmations({ theme, goals });
    return res.json({ affirmations, mode: "local" });
  } catch (err) {
    console.error(err);
    const affirmations = localAI.localAffirmations({ theme, goals });
    res.json({ affirmations, mode: "local", warning: "AI 呼び出しに失敗したためローカル生成に切替えました" });
  }
});

// 成功者の知恵
app.post("/api/wisdom", async (req, res) => {
  const { topic = "" } = req.body || {};
  try {
    if (client) {
      const userMsg = `成功者・偉人の思考法や考え方を、以下のテーマに沿って解説してください。

【テーマ】${topic || "成功者の共通点"}

【出力フォーマット（厳守）】
1行目: 偉人の名言（誰の言葉か明記）
2行目: 空行
3行目以降: 200〜300字でその名言の本質と、今日から実践できる行動を解説`;
      const text = await callClaude({
        system: "あなたは古今東西の成功者・偉人の思想に精通した思想史家であり、実践的なコーチです。",
        messages: [{ role: "user", content: userMsg }],
        max_tokens: 800,
      });
      return res.json({ wisdom: text, mode: "ai" });
    }
    const wisdom = localAI.localWisdom({ topic });
    return res.json({ wisdom, mode: "local" });
  } catch (err) {
    console.error(err);
    const wisdom = localAI.localWisdom({ topic });
    res.json({ wisdom, mode: "local", warning: "AI 呼び出しに失敗したためローカル生成に切替えました" });
  }
});

// ジャーナル振り返り
app.post("/api/journal-reflect", async (req, res) => {
  const { entry = "" } = req.body || {};
  if (!entry.trim()) return res.status(400).json({ error: "entry が必要です" });
  try {
    if (client) {
      const userMsg = `以下はユーザーの今日のジャーナル（日記）です。成功者脳の視点で振り返りをサポートしてください。

【ジャーナル本文】
${entry}

【出力フォーマット】
■ 良かった点（具体的に2つ）
■ 学び・リフレーム（失敗や悩みを成長視点で言い換える）
■ 明日の小さな一歩（1つだけ）
■ 内省を深める問い（1つだけ）`;
      const text = await callClaude({
        system: COACH_SYSTEM_PROMPT,
        messages: [{ role: "user", content: userMsg }],
        max_tokens: 800,
      });
      return res.json({ reflection: text, mode: "ai" });
    }
    const reflection = localAI.localJournalReflection({ entry });
    return res.json({ reflection, mode: "local" });
  } catch (err) {
    console.error(err);
    const reflection = localAI.localJournalReflection({ entry });
    res.json({ reflection, mode: "local", warning: "AI 呼び出しに失敗したためローカル生成に切替えました" });
  }
});

app.get("/api/health", (req, res) => {
  res.json({ ok: true, mode: AI_MODE, hasApiKey: !!apiKey });
});

app.listen(PORT, () => {
  console.log(`\n✨ Success Mind  http://localhost:${PORT}`);
  console.log(`   モード: ${AI_MODE === "ai" ? "AIモード（Claude）" : "ローカルモード（API キー未設定）"}\n`);
  if (!apiKey) {
    console.log("ℹ️  ANTHROPIC_API_KEY を .env に設定すると、Claude による高品質な応答が使えます。");
    console.log("   未設定でもアプリは完全に動作します（ローカルテンプレートで応答）。\n");
  }
});
