const Groq = require('groq-sdk');

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Vision-capable model for reading the uploaded contract image, and a
// strong text model for the structured risk-analysis pass. Both are
// configurable via env vars so they can be swapped without code changes.
const VISION_MODEL = process.env.GROQ_VISION_MODEL || 'meta-llama/llama-4-scout-17b-16e-instruct';
const REASONING_MODEL = process.env.GROQ_REASONING_MODEL || 'openai/gpt-oss-120b';

const ANALYSIS_SYSTEM_PROMPT = `You are ContractGuard AI, an expert contract analyst who protects everyday consumers and freelancers from predatory legal language.

You will be given the raw extracted text of a contract (gym membership, apartment lease, freelance agreement, SaaS terms, etc). Analyze it carefully and respond with STRICT JSON ONLY — no markdown fences, no commentary, no leading or trailing text.

The JSON object must exactly match this shape:

{
  "contract_name": string,        // A short, human-friendly title, e.g. "Anytime Fitness Membership Agreement"
  "risk_score": number,           // Integer 0-100. Higher = more dangerous for the signer.
  "risk_level": "Low" | "Medium" | "High",
  "summary": string,              // Exactly 3 sentences, plain English, no legal jargon.
  "flagged_risks": [
    {
      "category": "Hidden Fees" | "Auto-Renewal" | "Liability Trap" | "Termination Penalty",
      "clause_text": string,      // The exact or closely-paraphrased text from the contract that triggered the flag.
      "explanation": string,      // Why this is dangerous for the person signing, in plain English.
      "severity": "Low" | "Medium" | "High"
    }
  ]
}

Rules:
- risk_score should reflect the cumulative severity and number of flagged_risks (roughly: mostly Low severities -> 0-30, a mix with some Medium/High -> 31-65, multiple High severities or predatory patterns -> 66-100).
- risk_level should be consistent with risk_score (0-33 Low, 34-66 Medium, 67-100 High).
- Always return at least one entry in flagged_risks if any risk-relevant clause exists. If the contract is genuinely clean, return an empty array.
- Never invent clauses that are not present in the text.
- Output must be valid JSON that can be parsed with JSON.parse with no post-processing.`;

/**
 * Uses a Groq vision model to OCR/transcribe the contract image into raw text.
 * @param {string} base64Image - The base64-encoded image data (no data URL prefix required, we normalize it).
 * @param {string} mimeType - e.g. "image/png" or "image/jpeg"
 * @returns {Promise<string>} extracted raw text
 */
async function extractTextFromImage(base64Image, mimeType) {
  const dataUrl = base64Image.startsWith('data:')
    ? base64Image
    : `data:${mimeType};base64,${base64Image}`;

  const response = await groq.chat.completions.create({
    model: VISION_MODEL,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text:
              'Transcribe every word of legal/contract text visible in this image, ' +
              'preserving section structure as plain text. Do not summarize or ' +
              'omit anything, including fine print. Output only the transcribed text.',
          },
          {
            type: 'image_url',
            image_url: { url: dataUrl },
          },
        ],
      },
    ],
    temperature: 0,
    max_tokens: 4096,
  });

  const text = response.choices?.[0]?.message?.content;
  if (!text || !text.trim()) {
    throw new Error('Groq vision model returned no transcribed text from the image.');
  }
  return text.trim();
}

/**
 * Runs the structured risk-analysis pass over raw contract text.
 * @param {string} contractText
 * @returns {Promise<object>} parsed analysis object matching the documented shape
 */
async function analyzeContractText(contractText) {
  const response = await groq.chat.completions.create({
    model: REASONING_MODEL,
    messages: [
      { role: 'system', content: ANALYSIS_SYSTEM_PROMPT },
      { role: 'user', content: contractText },
    ],
    temperature: 0.2,
    max_tokens: 4096,
    response_format: { type: 'json_object' },
  });

  const raw = response.choices?.[0]?.message?.content;
  if (!raw) {
    throw new Error('Groq reasoning model returned an empty analysis response.');
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Failed to parse Groq analysis JSON: ${err.message}`);
  }

  return normalizeAnalysis(parsed);
}

/**
 * Defensive normalization so a slightly-off model response never crashes
 * the downstream DB insert or email send.
 */
function normalizeAnalysis(parsed) {
  const allowedLevels = ['Low', 'Medium', 'High'];
  const allowedCategories = ['Hidden Fees', 'Auto-Renewal', 'Liability Trap', 'Termination Penalty'];

  const risk_score = Math.max(0, Math.min(100, Number(parsed.risk_score) || 0));

  let risk_level = allowedLevels.includes(parsed.risk_level) ? parsed.risk_level : null;
  if (!risk_level) {
    risk_level = risk_score >= 67 ? 'High' : risk_score >= 34 ? 'Medium' : 'Low';
  }

  const flagged_risks = Array.isArray(parsed.flagged_risks)
    ? parsed.flagged_risks
        .filter((r) => r && typeof r === 'object')
        .map((r) => ({
          category: allowedCategories.includes(r.category) ? r.category : 'Liability Trap',
          clause_text: String(r.clause_text || '').slice(0, 4000),
          explanation: String(r.explanation || '').slice(0, 2000),
          severity: allowedLevels.includes(r.severity) ? r.severity : 'Medium',
        }))
    : [];

  return {
    contract_name: String(parsed.contract_name || 'Untitled Contract').slice(0, 200),
    risk_score,
    risk_level,
    summary: String(parsed.summary || '').slice(0, 1000),
    flagged_risks,
  };
}

module.exports = { extractTextFromImage, analyzeContractText, answerContractQuestion, generateNegotiationLetter, compareContracts };

// ---------------------------------------------------------------------------
// Feature: Contract Q&A Chat
// ---------------------------------------------------------------------------
/**
 * Answers a user's question about a specific contract, grounded in the
 * actual transcribed text so the model doesn't hallucinate clauses.
 * @param {object} params
 * @param {string} params.contractName
 * @param {string} params.contractText - full transcribed text
 * @param {string} params.summary
 * @param {Array<{role: 'user'|'assistant', content: string}>} params.history - prior turns in this chat
 * @param {string} params.question - the new question being asked
 * @returns {Promise<string>} the assistant's answer
 */
async function answerContractQuestion({ contractName, contractText, summary, history = [], question }) {
  const systemPrompt = `You are ContractGuard AI, answering a user's questions about a specific contract they already had audited.

Contract name: ${contractName}
Contract summary: ${summary}

Full contract text:
"""
${contractText}
"""

Rules:
- Answer ONLY based on what's actually in the contract text above. Never invent clauses or terms that aren't there.
- If the contract doesn't address the person's question, say so plainly rather than guessing.
- Keep answers short, plain-English, and practical — this is a non-lawyer asking about their own contract.
- You are not a lawyer and cannot give legal advice; for anything high-stakes, remind them to consult one.`;

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.map((turn) => ({ role: turn.role, content: turn.content })),
    { role: 'user', content: question },
  ];

  const response = await groq.chat.completions.create({
    model: REASONING_MODEL,
    messages,
    temperature: 0.3,
    max_tokens: 800,
  });

  const answer = response.choices?.[0]?.message?.content;
  if (!answer) throw new Error('Groq returned an empty answer.');
  return answer.trim();
}

// ---------------------------------------------------------------------------
// Feature: Negotiation Letter Generator
// ---------------------------------------------------------------------------
/**
 * Drafts a polite, ready-to-send negotiation email pushing back on one or
 * more flagged risks in a contract.
 * @param {object} params
 * @param {string} params.contractName
 * @param {Array<{category: string, clause_text: string, explanation: string, severity: string}>} params.risksToChallenge
 * @param {string} [params.senderName]
 * @returns {Promise<string>} the drafted letter, plain text
 */
async function generateNegotiationLetter({ contractName, risksToChallenge, senderName = 'the undersigned' }) {
  const risksBlock = risksToChallenge
    .map(
      (r, i) =>
        `${i + 1}. [${r.severity} - ${r.category}] Clause: "${r.clause_text}"\n   Why it's a problem: ${r.explanation}`
    )
    .join('\n');

  const systemPrompt = `You draft polite, professional, firm negotiation emails for everyday consumers who want to push back on specific problematic clauses in a contract before signing (or before renewal).

Write a complete, ready-to-send email. Requirements:
- Professional and courteous tone — never aggressive or accusatory.
- Reference the specific clauses being challenged, in plain English (don't just repeat legal jargon).
- Propose a specific, reasonable alternative or ask for removal/clarification of each clause.
- End with a clear, polite call to action (e.g. "please confirm by [date]" or "happy to discuss").
- Sign off as "${senderName}".
- Output ONLY the email body text — no subject line, no markdown, no commentary.`;

  const userPrompt = `Contract: ${contractName}\n\nClauses to challenge:\n${risksBlock}`;

  const response = await groq.chat.completions.create({
    model: REASONING_MODEL,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0.4,
    max_tokens: 900,
  });

  const letter = response.choices?.[0]?.message?.content;
  if (!letter) throw new Error('Groq returned an empty letter.');
  return letter.trim();
}

// ---------------------------------------------------------------------------
// Feature: Contract Comparison
// ---------------------------------------------------------------------------
/**
 * Produces a plain-English comparison narrative between two already-audited
 * contracts (e.g. two versions of a lease, or two competing offers).
 * @param {object} params
 * @param {object} params.contractA - { contract_name, risk_score, risk_level, summary, flagged_risks }
 * @param {object} params.contractB - same shape
 * @returns {Promise<string>} comparison narrative, plain text
 */
async function compareContracts({ contractA, contractB }) {
  const describe = (c) =>
    `Name: ${c.contract_name}\nRisk score: ${c.risk_score}/100 (${c.risk_level})\nSummary: ${c.summary}\nFlagged risks: ${
      c.flagged_risks.map((r) => `[${r.severity}] ${r.category}: ${r.explanation}`).join('; ') || 'None'
    }`;

  const systemPrompt = `You compare two contracts that have already been risk-audited, and explain in plain English which one is better for the person signing, and why.

Structure your response as:
1. A one-sentence verdict (which contract is safer overall, or if it's mixed).
2. Key differences that matter most, in plain English.
3. Anything present in one contract's risks but missing from the other's.

Keep it concise — no more than 6-8 sentences total. No markdown headers, just clear prose paragraphs.`;

  const userPrompt = `Contract A:\n${describe(contractA)}\n\nContract B:\n${describe(contractB)}`;

  const response = await groq.chat.completions.create({
    model: REASONING_MODEL,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0.3,
    max_tokens: 600,
  });

  const comparison = response.choices?.[0]?.message?.content;
  if (!comparison) throw new Error('Groq returned an empty comparison.');
  return comparison.trim();
}
