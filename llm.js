// The only file that talks to the LLM provider.
// The provider, the model and the key come from .env:
//   process.env.LLM_BASE_URL, process.env.LLM_MODEL, process.env.LLM_API_KEY

// TODO P4: make a constant SYSTEM here: the rules for every answer (tone, length, format).
//          Then send it as the first message, before the user's message, in ask().
const SYSTEM = `말투는 존댓말(해요체)로 답해야 한다. 길이는 한 문단, 세 문장 이내로 답한다. 형식은 목록, 제목, 굵은 글씨 같은 마크다운을 쓰지 않는다.`;
const SYSTEM_JSON = `JSON으로만 답하세요. 다른 텍스트나 마크다운 없이 순수 JSON 객체만 반환하세요.
키는 정확히 "sentiment", "score", "summary" 세 개만 사용하세요.
- "sentiment": "positive", "negative", "neutral" 중 하나
- "score": 1 이상 5 이하의 정수
- "summary": 한 줄 요약 문자열`;

// ask("a question")  ->  the model's answer, as a string
export async function ask(question) {
  const res = await fetch(`${process.env.LLM_BASE_URL}/chat/completions`, {
  method: "POST",
  headers: {
  "Content-Type": "application/json",
  Authorization: `Bearer ${process.env.LLM_API_KEY}`,
  },
  body: JSON.stringify({
  model: process.env.LLM_MODEL,
  messages: [{ role: "system", content: SYSTEM },{ role: "user", content: question }],
  reasoning_effort: "low",
  }),
  });
  if (!res.ok) throw new Error(`LLM: HTTP ${res.status}`);
  const data = await res.json();
  return (data.choices[0].message.content.trim());
}

// chat([{ role: "user", content: "..." }, { role: "assistant", content: "..." }, ...])
//   ->  the model's next answer, as a string
export async function chat(history) {
  const res = await fetch(`${process.env.LLM_BASE_URL}/chat/completions`, {
  method: "POST",
  headers: {
  "Content-Type": "application/json",
  Authorization: `Bearer ${process.env.LLM_API_KEY}`,
  },
  body: JSON.stringify({
  model: process.env.LLM_MODEL,
  messages: [{ role: "system", content: SYSTEM }, ...history],
  reasoning_effort: "low",
  }),
  });
  if (!res.ok) throw new Error(`LLM: HTTP ${res.status}`);
  const data = await res.json();
  return (data.choices[0].message.content.trim());
}

// analyze("a review")  ->  an object, not a sentence:
//   { sentiment: "positive" | "negative" | "neutral", score: 1..5, summary: "one short sentence" }
export async function analyze(text) {
  const res = await fetch(`${process.env.LLM_BASE_URL}/chat/completions`, {
  method: "POST",
  headers: {
  "Content-Type": "application/json",
  Authorization: `Bearer ${process.env.LLM_API_KEY}`,
  },
  body: JSON.stringify({
  model: process.env.LLM_MODEL,
  messages: [{ role: "system", content: SYSTEM_JSON },{ role: "user", content: text }],
  response_format: { type: "json_object" },
  reasoning_effort: "low",
  }),
  });
  if (!res.ok) throw new Error(`LLM: HTTP ${res.status}`);
  const data = await res.json();
  const content = (data.choices[0].message.content.trim());
  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("LLM: the answer has the wrong shape");
  }

  const { sentiment, score, summary } = parsed ?? {};

  const validSentiments = ["positive", "negative", "neutral"];
  const isValidSentiment = validSentiments.includes(sentiment);
  const isValidScore = Number.isInteger(score) && score >= 1 && score <= 5;
  const isValidSummary = typeof summary === "string";

  if (!isValidSentiment || !isValidScore || !isValidSummary) {
    throw new Error("LLM: the answer has the wrong shape");
  }

  return { sentiment, score, summary };
}
