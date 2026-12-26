/** Builds eval-report.html: one self-contained page, readable on a phone. */
import type { Minimum, ScenarioOutcome } from "./run.js";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const isArabic = (s: string) => /[\u0600-\u06FF]/.test(s);
const bubble = (text: string, cls: string) => `<div class="b ${cls}"${isArabic(text) ? ' dir="rtl"' : ""}>${esc(text).replace(/\n/g, "<br>")}</div>`;

export function renderReport(input: { outcomes: ScenarioOutcome[]; minimums: Minimum[]; engine: string; storeName: string; generatedAt: Date; durationMs: number; partial: boolean }): string {
  const { outcomes, minimums } = input;
  const passed = outcomes.filter((o) => o.pass).length;
  const allGood = minimums.every((m) => m.pass) && passed === outcomes.length;
  const kinds = [...new Set(outcomes.map((o) => o.scenario.kind))];

  const mins = minimums
    .map((m) => `<div class="min ${m.pass ? "ok" : "bad"}"><div class="min-label">${esc(m.label)}</div><div class="min-value">${esc(m.value)}</div><div class="min-target">Target: ${esc(m.target)}</div></div>`)
    .join("");

  const rows = outcomes
    .map(
      (o) =>
        `<tr><td><a href="#${o.scenario.id}">${esc(o.scenario.id)}</a></td><td>${esc(o.scenario.kind)}</td><td>${o.scenario.lang === "ar" ? "Arabic" : "English"}</td><td><span class="pill ${o.pass ? "ok" : "bad"}">${o.pass ? "Pass" : "Fail"}</span></td><td class="num">${o.rubric.average.toFixed(2)}</td></tr>`,
    )
    .join("");

  const details = outcomes
    .map((o) => {
      const steps = o.steps
        .map((s) => {
          const replies = s.turn.replies.map((r) => (r.type === "image" ? bubble(`[product photo]\n${r.text}`, "bot photo") : bubble(r.text, "bot"))).join("") || '<div class="quiet">No reply from the assistant</div>';
          const tools = s.turn.tools.length ? `<div class="tools">Tools: ${s.turn.tools.map((t) => `<code>${esc(t.tool)}</code>${t.ok ? "" : " (failed)"}`).join(" ")} · ${s.turn.ms} ms</div>` : `<div class="tools">No tools · ${s.turn.ms} ms</div>`;
          const checks = s.checks.map((c) => `<li class="${c.pass ? "ok" : "bad"}">${c.pass ? "✓" : "✗"} ${esc(c.name)}${c.hard ? ' <span class="hard">hard check</span>' : ""}${c.detail ? `<span class="detail"> ${esc(c.detail)}</span>` : ""}</li>`).join("");
          return `<div class="step">${bubble(s.customer, "cust")}${replies}${tools}<ul class="checks">${checks}</ul></div>`;
        })
        .join("");
      const r = o.rubric;
      return `<section id="${o.scenario.id}" class="card"><header><div><div class="kind">${esc(o.scenario.kind)}</div><h3>${esc(o.scenario.title)}</h3></div><span class="pill ${o.pass ? "ok" : "bad"}">${o.pass ? "Pass" : "Fail"}</span></header>
<div class="rubric">Accuracy ${r.accuracy} · Task ${r.task} · Language ${r.language} · Brevity ${r.brevity} · Flow ${r.flow} · <strong>Average ${r.average.toFixed(2)}</strong>${r.notes.length ? `<div class="notes">${esc(r.notes.join(". "))}</div>` : ""}</div>${steps}</section>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Evaluation report: ${esc(input.storeName)} assistant</title>
<style>
:root { --bg:#FBFAFF; --ink:#14142B; --muted:#6B6B85; --line:#E9E4F7; --purple:#7B3FF2; --ok:#0F8A5F; --okbg:#E7F7EF; --bad:#C2264B; --badbg:#FDECEF; }
* { box-sizing: border-box; }
body { margin:0; background:var(--bg); color:var(--ink); font:15px/1.55 Inter, system-ui, -apple-system, "Segoe UI", sans-serif; }
main { max-width: 1040px; margin: 0 auto; padding: 32px 20px 80px; }
.bar { height:4px; background:linear-gradient(90deg,#D946EF,#8B5CF6,#38BDF8); }
h1 { font: 700 30px/1.2 "Space Grotesk", Inter, system-ui, sans-serif; margin: 20px 0 6px; }
h2 { font: 700 20px/1.3 "Space Grotesk", Inter, system-ui, sans-serif; margin: 40px 0 14px; }
h3 { font: 600 16px/1.35 Inter, system-ui, sans-serif; margin: 2px 0 0; }
p.lead { color: var(--muted); margin: 0 0 22px; max-width: 70ch; }
.verdict { display:inline-block; padding:6px 14px; border-radius:999px; font-weight:600; }
.verdict.ok, .pill.ok { background:var(--okbg); color:var(--ok); }
.verdict.bad, .pill.bad { background:var(--badbg); color:var(--bad); }
.mins { display:grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap:12px; margin-top:18px; }
.min { background:#fff; border:1px solid var(--line); border-radius:14px; padding:14px 16px; border-top:3px solid var(--ok); }
.min.bad { border-top-color: var(--bad); }
.min-label { color:var(--muted); font-size:13px; }
.min-value { font: 700 20px/1.3 "Space Grotesk", Inter, sans-serif; margin:4px 0; }
.min-target { font-size:12.5px; color:var(--muted); }
.table { overflow-x:auto; background:#fff; border:1px solid var(--line); border-radius:14px; }
table { border-collapse:collapse; width:100%; min-width:560px; }
th, td { text-align:start; padding:9px 14px; border-bottom:1px solid var(--line); font-size:14px; }
th { color:var(--muted); font-weight:600; font-size:12.5px; }
tr:last-child td { border-bottom:0; }
td.num { font-variant-numeric: tabular-nums; }
a { color: var(--purple); text-decoration:none; }
a:hover { text-decoration:underline; }
.pill { display:inline-block; padding:2px 10px; border-radius:999px; font-size:12.5px; font-weight:600; white-space:nowrap; }
.card { background:#fff; border:1px solid var(--line); border-radius:16px; padding:18px; margin:14px 0; }
.card header { display:flex; justify-content:space-between; gap:12px; align-items:flex-start; }
.kind { color:var(--purple); font-size:12.5px; font-weight:600; }
.rubric { color:var(--muted); font-size:13px; margin:8px 0 4px; }
.notes { color:var(--bad); }
.step { border-top:1px dashed var(--line); padding:12px 0 4px; margin-top:10px; display:flex; flex-direction:column; gap:6px; }
.b { max-width:82%; padding:9px 13px; border-radius:14px; font-size:14px; white-space:normal; overflow-wrap:anywhere; }
.b.cust { align-self:flex-end; background:var(--purple); color:#fff; border-bottom-right-radius:4px; }
.b.bot { align-self:flex-start; background:#F3EFFD; border-bottom-left-radius:4px; }
.b.photo { border:1px solid var(--line); background:#fff; }
.quiet, .tools { color:var(--muted); font-size:12.5px; }
.tools code { background:#F3EFFD; border-radius:6px; padding:1px 6px; font-size:12px; }
ul.checks { list-style:none; padding:0; margin:4px 0 0; font-size:13px; }
ul.checks li.ok { color:var(--ok); }
ul.checks li.bad { color:var(--bad); font-weight:600; }
.hard { font-size:11px; border:1px solid currentColor; border-radius:999px; padding:0 6px; opacity:.75; font-weight:500; }
.detail { color:var(--muted); font-weight:400; }
.how { background:#fff; border:1px solid var(--line); border-radius:14px; padding:16px 18px; color:var(--muted); font-size:14px; }
.how strong { color: var(--ink); }
@media (max-width: 600px) { h1 { font-size:24px; } .b { max-width:94%; } main { padding:20px 14px 60px; } }
</style>
</head>
<body>
<div class="bar"></div>
<main>
<h1>Evaluation report</h1>
<p class="lead">${esc(input.storeName)} assistant. ${outcomes.length} scripted conversations across ${kinds.length} scenario kinds, run on ${esc(input.generatedAt.toISOString().slice(0, 16).replace("T", " "))} UTC in ${Math.round(input.durationMs / 1000)} s. Engine: ${esc(input.engine)}.${input.partial ? " This is a partial run." : ""}</p>
<span class="verdict ${allGood ? "ok" : "bad"}">${allGood ? "All minimums met" : "Minimums not met"} · ${passed} of ${outcomes.length} conversations passed</span>
<div class="mins">${mins}</div>

<h2>How this is measured</h2>
<div class="how">
<p><strong>Real system, no mocks.</strong> Every conversation runs through the same pipeline, tools and Odoo database that WhatsApp and the web chat use. Orders are really created in Odoo and removed after the run.</p>
<p><strong>Hard checks</strong> run on every reply. Each price or amount the customer reads must come from the Odoo catalog, the store settings or a tool result of that conversation. Each product photo and each numbered product line must be a real product at its real price. Order summaries must add up line by line, and the total told to the customer must equal the order total in Odoo. The reply language must match the customer's language. Complaints and refunds must end with a person owning the chat.</p>
<p><strong>The rubric</strong> scores each conversation from 1 to 5 on accuracy, task completion, language and tone, brevity and flow. It is rule based: it does not replace a native speaker reading the Arabic replies.</p>
<p><strong>Voice notes and photos.</strong> Where a scenario says a voice note was transcribed or a photo was described, that text is supplied by the test, because speech to text and vision need an AI key that this demo does not use by default.</p>
</div>

<h2>All conversations</h2>
<div class="table"><table><thead><tr><th>Id</th><th>Scenario</th><th>Language</th><th>Result</th><th>Rubric</th></tr></thead><tbody>${rows}</tbody></table></div>

<h2>Transcripts</h2>
${details}
</main>
</body>
</html>
`;
}
