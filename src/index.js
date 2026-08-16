const MODEL = "@cf/meta/llama-3.1-8b-instruct-fast";

const APPROVED_DOMAINS = [
  "doe.virginia.gov", "khanacademy.org", "desmos.com", "ck12.org",
  "readwritethink.org", "gutenberg.org", "nasa.gov", "si.edu",
  "learninglab.si.edu", "loc.gov", "pbslearningmedia.org"
];

const RESOURCE_LIBRARY = {
  reading: [
    { title: "Virginia English Standards of Learning", url: "https://www.doe.virginia.gov/teaching-learning-assessment/k-12-standards-instruction/english-reading-literacy/standards-of-learning", why: "Official Virginia English SOL reference and instructional alignment." },
    { title: "VDOE English Instructional Resources", url: "https://www.doe.virginia.gov/teaching-learning-assessment/k-12-standards-instruction/english-reading-literacy/instructional-resources", why: "Virginia-aligned literacy instructional resources." },
    { title: "ReadWriteThink", url: "https://www.readwritethink.org/", why: "Free reading, comprehension, writing, and literacy learning activities." },
    { title: "Library of Congress Teachers", url: "https://www.loc.gov/programs/teachers/", why: "Primary-source reading and analysis resources from the Library of Congress." },
    { title: "Smithsonian Learning Lab", url: "https://learninglab.si.edu/", why: "Free collections that support close reading, research, history, science, and media analysis." },
    { title: "Project Gutenberg", url: "https://www.gutenberg.org/", why: "Free public-domain literature for additional reading practice." },
    { title: "PBS LearningMedia", url: "https://www.pbslearningmedia.org/", why: "Free educational videos and classroom resources across reading and content areas." }
  ],
  math: [
    { title: "Virginia 2023 Mathematics SOL Resources", url: "https://www.doe.virginia.gov/teaching-learning-assessment/k-12-standards-instruction/mathematics/2023-sol-instructional-resources", why: "Official Virginia mathematics instructional resources aligned to the current SOL." },
    { title: "Khan Academy 8th Grade Math", url: "https://www.khanacademy.org/math/cc-eighth-grade-math", why: "Free video lessons, worked examples, and practice for major Grade 8 math skills." },
    { title: "Desmos Calculator", url: "https://www.desmos.com/calculator", why: "Interactive graphing for linear relationships, slope, equations, and functions." },
    { title: "Desmos Geometry", url: "https://www.desmos.com/geometry", why: "Interactive geometry for transformations, similarity, coordinate reasoning, and construction." },
    { title: "CK-12 Student Learning", url: "https://www.ck12.org/student/", why: "Free digital lessons and practice in mathematics and science." },
    { title: "PBS LearningMedia Mathematics", url: "https://www.pbslearningmedia.org/", why: "Free instructional media and contextualized mathematics resources." }
  ]
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });
}

function isAllowed(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && APPROVED_DOMAINS.some(d => u.hostname === d || u.hostname.endsWith("." + d));
  } catch { return false; }
}

function chooseResources(subject, context = {}, mode = "hint") {
  const list = RESOURCE_LIBRARY[subject] || [];
  const skill = `${context.standard || ""} ${context.skill || ""} ${context.topic || ""}`.toLowerCase();
  let scored = list.map((r, i) => {
    let score = 0;
    const t = (r.title + " " + r.why).toLowerCase();
    for (const word of skill.split(/[^a-z0-9]+/).filter(w => w.length > 3)) if (t.includes(word)) score += 2;
    if (subject === "math" && /slope|linear|function|graph/.test(skill) && r.url.includes("desmos.com/calculator")) score += 8;
    if (subject === "math" && /geometry|transform|similar|pythag|distance/.test(skill) && r.url.includes("desmos.com/geometry")) score += 8;
    if (subject === "math" && r.url.includes("khanacademy.org")) score += 5;
    if (subject === "reading" && /source|media|research|credible|evidence/.test(skill) && (r.url.includes("loc.gov") || r.url.includes("learninglab.si.edu"))) score += 7;
    if (subject === "reading" && /literary|theme|vocabulary|central|main idea|inference/.test(skill) && r.url.includes("readwritethink.org")) score += 7;
    if (r.url.includes("doe.virginia.gov")) score += 4;
    return { r, score, i };
  }).sort((a,b) => b.score - a.score || a.i - b.i);
  const max = mode === "resource" ? 3 : 2;
  return scored.slice(0, max).map(x => x.r).filter(r => isAllowed(r.url));
}

function cleanContext(raw = {}) {
  const s = v => String(v ?? "").slice(0, 800);
  return {
    subject: s(raw.subject).toLowerCase(), week: Number(raw.week || 0), day: s(raw.day),
    standard: s(raw.standard), skill: s(raw.skill), topic: s(raw.topic),
    adaptiveTier: s(raw.adaptiveTier), recentMistakes: Array.isArray(raw.recentMistakes) ? raw.recentMistakes.slice(0,5).map(s) : []
  };
}

async function tutor(request, env) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const mode = String(body.mode || "hint").slice(0, 24);
  const message = String(body.message || "Help me with the current skill.").slice(0, 1200);
  const context = cleanContext(body.context || {});
  if (!['reading','math'].includes(context.subject)) return json({ error: "Choose reading or math." }, 400);
  if (!env.AI) return json({ error: "Cloudflare Workers AI binding is not active." }, 503);

  const resources = chooseResources(context.subject, context, mode);
  const system = `You are Jae Study Coach for the Y.E.AH Foundation Virginia Grade 8 Honors learning app.
You tutor one 8th-grade student at a time and must remain on the current academic topic.
RULES:
- Teach; do not do active graded work for the student.
- Never reveal the final answer to an active assessment item. Give a next step, a parallel example, or a question that helps the student finish.
- Explain mistakes by naming the misconception and modeling the method on a DIFFERENT example.
- For math, give numbered steps and show one small parallel example when useful.
- For reading, point the student back to text evidence and explain how to identify central idea, evidence, inference, vocabulary, purpose, structure, tone, or viewpoint as appropriate.
- Use concise, encouraging, age-appropriate language.
- Ask exactly one check-for-understanding question.
- If mode is practice, create one NEW parallel problem and do not provide its final answer.
- Do not create or invent web links. The application attaches approved resources separately.
- Do not ask for personal information.
Return valid JSON only with keys: title, coach_message, steps (array of 2-5 strings), check_for_understanding, practice_question.`;
  const user = `Mode: ${mode}\nStudent request: ${message}\nCurrent lesson context: ${JSON.stringify(context)}\nUse the exact current SOL skill and adaptive tier in your coaching.`;

  try {
    const result = await env.AI.run(MODEL, {
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
      max_tokens: 700,
      temperature: 0.25,
      response_format: {
        type: "json_schema",
        json_schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            coach_message: { type: "string" },
            steps: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 5 },
            check_for_understanding: { type: "string" },
            practice_question: { type: "string" }
          },
          required: ["title","coach_message","steps","check_for_understanding","practice_question"]
        }
      }
    });
    let response = result?.response ?? result;
    if (typeof response === "string") {
      try { response = JSON.parse(response); } catch {
        response = { title: "Jae Study Coach", coach_message: result.response, steps: ["Review the current lesson strategy.", "Try the next step before checking again."], check_for_understanding: "What step will you try next?", practice_question: "Create a similar example and explain your first step." };
      }
    }
    return json({ ...response, resources, model: MODEL });
  } catch (err) {
    return json({ error: "The AI tutor could not answer right now.", detail: String(err?.message || err).slice(0,300) }, 502);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/health" && request.method === "GET") {
      return json({ ok: true, aiConfigured: Boolean(env.AI), provider: "Cloudflare Workers AI", model: MODEL, approvedDomains: APPROVED_DOMAINS });
    }
    if (url.pathname === "/api/tutor" && request.method === "POST") return tutor(request, env);
    if (url.pathname.startsWith("/api/")) return json({ error: "Not found." }, 404);
    return env.ASSETS.fetch(request);
  }
};
