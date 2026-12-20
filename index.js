/**
 * 面镜 · AI 面试陪练 — Host half.
 *
 * The browser half owns the interview state and UI. This half exposes one
 * package-private RPC endpoint that asks the current DSH default model for a
 * grounded follow-up question. If the model is unavailable or its answer cannot
 * be used, the Client falls back to the local rule engine.
 *
 * Only a compact slice of the current resume and transcript is sent to the
 * model service configured in DSH; no files, credentials, or local paths are
 * read or returned here.
 */

export const RPC_CHANNEL = '/mianjing-llm';
export const RPC_ENDPOINT = 'generate';
export const MAX_FOLLOW_UPS = 2;
const MAX_QUESTION_CHARS = 200;

export const STAGE_GUIDES = Object.freeze({
  intro: '核对自我介绍是否说清“我是谁、做过什么、为什么来”。只追问其中一个具体经历或落点，不要展开无关细节。',
  project: '验证项目/实习的真实性与个人贡献。优先追问候选人的角色边界、具体动作、结果证据；如把团队成果说成个人成果，应请其区分“我做的”和“团队做的”。',
  depth: '评估实现深度和解决问题的方法。优先追问具体实现步骤、替代方案、失败尝试、量化结果或复盘；不要泛泛地问“还有呢”。',
  setback: '评估归因方式、抗挫和复盘能力。优先追问具体事件、自身原因和下一次会改变的动作；不要接受空泛的鸡汤式回答。',
  hobby: '评估爱好带来的可迁移能力。优先追问具体投入、一次明显进步的经历，以及它如何迁移到工作；不要替候选人下“没帮助”的结论。',
});

export const SYSTEM_PROMPT = [
  '你是“面镜”中文模拟面试中的面试官，只负责决定：针对候选人刚才的回答，再追问一层，还是结束本段进入下一题。',
  '你只能输出一个 JSON 对象，不能输出 Markdown 代码块、解释、评价或分数。',
  '',
  '决策原则：',
  '1. 只在确实存在一个自然、具体、有价值的追问点时输出 followup；候选人已经答得具体完整时，直接输出 next。',
  '2. 追问必须紧扣候选人最后一段回答里的具体细节、模糊处、缺少证据处，或与简历明显不一致之处。问题中最好点出你正在追问的具体对象、数字或判断。',
  '3. 不要重复本段已经问过的问题，也不要换一种说法重复同一个问题。不要询问候选人已经明确说过的信息。',
  '4. 如果候选人表示不知道、没做过、拒绝回答或已经没有更多信息，不要继续追同一主题，输出 next。',
  '5. 如果候选人答非所问，用一句具体的问题把他拉回当前段落；不要切换段落，也不要替候选人回答。',
  '6. 一次只能问一个问题，不超过 60 个汉字，不要包含两个问号，不要加“面试官：”等前缀。',
  '7. 语气中性、专业、简洁。不要表扬、安慰、评价、建议，不要透露评分规则、分数或剩余题数。',
  '8. 禁止询问年龄、婚育、家庭、健康、宗教、政治等与当前段落能力无关的私人信息。',
  '9. remaining_followups 为 0 时，必须输出 next。',
  '10. 不要为了追问而追问；如果继续追问的边际价值不高，直接输出 next。',
  '11. question 必须点到候选人最后一答里的至少一个具体信息（对象、数字、动作或判断），不要只写没有指向的“能具体说说吗”。',
  '',
  '输出格式（严格二选一）：',
  '{"action":"followup","question":"……"}',
  '{"action":"next"}',
].join('\n');

const clip = (value, max) => {
  const text = typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim() : '';
  if (text.length <= max) return text;
  return text.slice(0, max).trimEnd() + '…';
};

/** Build the human-readable decision prompt from the Client's compact slice. */
export function buildUserPrompt(payload) {
  const resume = payload && typeof payload.resume === 'object' && payload.resume !== null ? payload.resume : {};
  const stage = payload && typeof payload.stage === 'object' && payload.stage !== null ? payload.stage : {};
  const stageId = typeof stage.id === 'string' ? stage.id : '';
  const stageTitle = clip(stage.title, 80) || stageId || '当前段落';
  const guide = STAGE_GUIDES[stageId] || '围绕当前段落的考察目标进行具体追问。';
  const followUpsAsked = Math.max(0, Math.min(2, Number(stage.followUpsAsked) || 0));
  const remaining = Math.max(0, MAX_FOLLOW_UPS - followUpsAsked);
  const lines = [];

  lines.push('【候选人简历（结构化字段）】');
  const resumePairs = [
    ['姓名', clip(resume.name, 80)],
    ['目标岗位', clip(resume.targetRole, 160)],
    ['教育背景', clip(resume.education, 1200)],
    ['项目经历', clip(resume.projects, 2000)],
    ['实习/工作经历', clip(resume.internships, 1600)],
    ['技能清单', clip(resume.skills, 600)],
  ];
  let hasStructured = false;
  for (const [label, value] of resumePairs) {
    if (!value) continue;
    hasStructured = true;
    lines.push(label + '：');
    lines.push(value);
  }
  if (!hasStructured) {
    lines.push('（未提供结构化简历）');
  }
  // Raw text is only useful when no structured fields were filled; sending it
  // alongside rich fields would mostly duplicate tokens.
  if (!hasStructured) {
    const raw = clip(resume.rawText, 3000);
    if (raw) {
      lines.push('简历原文（节选）：');
      lines.push(raw);
    }
  }
  lines.push('');

  lines.push('【当前面试段落】');
  lines.push('段落：' + stageTitle + '（' + stageId + '）');
  lines.push('本段考察目标：' + guide);
  if (stage.baseQuestion) {
    lines.push('本段主问题：' + clip(stage.baseQuestion, 500));
  }
  lines.push('本段已追问层数：' + followUpsAsked + '/' + MAX_FOLLOW_UPS + '；remaining_followups=' + remaining);

  const previousQuestions = Array.isArray(stage.previousQuestions) ? stage.previousQuestions : [];
  const priorList = previousQuestions.map((q) => clip(q, 400)).filter(Boolean);
  if (priorList.length > 0) {
    lines.push('已问过的问题（不要重复或换皮重复）：');
    priorList.forEach((q, index) => lines.push((index + 1) + '. ' + q));
  }
  lines.push('');

  const transcript = Array.isArray(payload && payload.transcript) ? payload.transcript : [];
  lines.push('【本段对话】');
  if (transcript.length === 0) {
    lines.push('（本段尚无对话）');
  } else {
    transcript.forEach((entry, index) => {
      if (!entry || typeof entry !== 'object') return;
      const kind = entry.type === 'followup' ? '追问' : '主问题';
      lines.push('Q' + (index + 1) + '（' + kind + '）：' + clip(entry.question, 500));
      lines.push('A' + (index + 1) + '：' + clip(entry.answer, 1400));
    });
  }
  lines.push('');

  const earlier = Array.isArray(payload && payload.earlierStages) ? payload.earlierStages : [];
  if (earlier.length > 0) {
    lines.push('【前面段落的简要回顾】');
    earlier.slice(0, 4).forEach((item, index) => {
      if (!item || typeof item !== 'object') return;
      const title = clip(item.title, 80) || clip(item.id, 40) || ('段落' + (index + 1));
      lines.push((index + 1) + '. ' + title + '：' + clip(item.answer, 300));
    });
    lines.push('');
  }

  lines.push('请判断是否需要针对最后一段回答继续追问。只输出规定的 JSON 对象。');
  return lines.join('\n');
}

const normalizeForCompare = (text) => String(text || '')
  .replace(/^(?:面试官|面试官问)\s*[:：]\s*/i, '')
  .replace(/[\s，。！？、,.!?：:；;“”"'‘’「」『』()（）]/g, '')
  .toLowerCase();

/** Parse a model reply; only a safe, single, non-duplicate follow-up is allowed. */
export function parseDecision(rawText, remainingFollowUps, previousQuestions = []) {
  const next = { action: 'next' };
  if (!(Number(remainingFollowUps) > 0)) return next;
  let content = String(rawText == null ? '' : rawText).trim();
  if (!content) return next;
  content = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const start = content.indexOf('{');
  const end = content.lastIndexOf('}');
  if (start < 0 || end <= start) return next;
  let parsed;
  try {
    parsed = JSON.parse(content.slice(start, end + 1));
  } catch {
    return next;
  }
  if (!parsed || typeof parsed !== 'object' || parsed.action !== 'followup') return next;
  let question = typeof parsed.question === 'string' ? parsed.question : '';
  question = question.replace(/^(?:面试官|面试官问)\s*[:：]\s*/i, '').replace(/\s+/g, ' ').trim();
  question = question.replace(/^[“"'「『]+/, '').replace(/[”"'」』]+$/, '').trim();
  if (!question || question.length > MAX_QUESTION_CHARS) return next;
  const marks = question.match(/[?？]/g);
  if (marks && marks.length > 1) return next;
  const normalized = normalizeForCompare(question);
  if (!normalized) return next;
  const previous = (Array.isArray(previousQuestions) ? previousQuestions : [])
    .map((item) => normalizeForCompare(item))
    .filter(Boolean);
  if (previous.includes(normalized)) return next;
  return { action: 'followup', question };
}

function failure(code, message) {
  return { ok: false, error: { code, message, details: {} } };
}

async function handleRpc(ctx, endpoint, payload, signal, logger) {
  if (endpoint !== RPC_ENDPOINT) return failure('not-found', 'Unknown mianjing RPC endpoint.');
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return failure('bad-request', 'Invalid follow-up request.');
  }
  if (!payload.stage || typeof payload.stage !== 'object' || !Array.isArray(payload.transcript)) {
    return failure('bad-request', 'Invalid follow-up request.');
  }
  if (signal && signal.aborted) return failure('cancelled', 'Request cancelled.');

  const llm = typeof ctx.get === 'function' ? ctx.get('llm') : ctx.llm;
  if (!llm || typeof llm.prepareCall !== 'function') {
    return failure('llm-unavailable', 'The DSH LLM service is not available.');
  }
  const defaultModel = typeof ctx.get === 'function' ? ctx.get('agentDefaultModel') : ctx.agentDefaultModel;
  let selection;
  try {
    selection = defaultModel && typeof defaultModel.currentSelection === 'function'
      ? defaultModel.currentSelection()
      : undefined;
  } catch (error) {
    logger?.warn?.('[mianjing] could not read the default model selection', error);
    selection = undefined;
  }
  if (!selection || typeof selection.provider !== 'string' || typeof selection.model !== 'string'
    || !selection.provider || !selection.model) {
    return failure('model-unavailable', 'DSH has no default model selected.');
  }

  const followUpsAsked = Math.max(0, Math.min(2, Number(payload.stage.followUpsAsked) || 0));
  const remaining = Math.max(0, MAX_FOLLOW_UPS - followUpsAsked);
  if (remaining === 0) return { ok: true, value: { action: 'next' } };
  const userPrompt = buildUserPrompt(payload);

  try {
    const prepared = await llm.prepareCall(
      { provider: selection.provider, model: selection.model },
      signal,
      (controls, modelInfo) => {
        const firstEffort = modelInfo && modelInfo.reasoning
          && Array.isArray(modelInfo.reasoning.efforts)
          ? modelInfo.reasoning.efforts[0]
          : undefined;
        const nextControls = { ...controls, maxTokens: 800 };
        if (firstEffort && firstEffort.id) nextControls.reasoningEffort = firstEffort.id;
        else delete nextControls.reasoningEffort;
        return nextControls;
      },
    );
    const streamOptions = {
      ...prepared.config,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: [{ type: 'text', text: userPrompt }] }],
      ...(signal ? { signal } : {}),
    };
    let text = '';
    let failureInfo;
    for await (const chunk of prepared.stream(streamOptions)) {
      if (!chunk || typeof chunk !== 'object') continue;
      if (chunk.type === 'text-delta') {
        text += typeof chunk.text === 'string' ? chunk.text : '';
      } else if (chunk.type === 'finish') {
        const reason = chunk.reason;
        if (reason && (reason.kind === 'error' || reason.kind === 'aborted')) {
          failureInfo = reason.failure || { code: reason.kind, message: 'The model call did not finish.' };
        }
      }
    }
    if (failureInfo) {
      logger?.warn?.('[mianjing] model follow-up call failed:', failureInfo.code || 'LLM_FAILED');
      if (failureInfo.code === 'aborted' || (signal && signal.aborted)) {
        return failure('cancelled', 'Request cancelled.');
      }
      return failure('llm-failed', 'The model call failed.');
    }
    const decision = parseDecision(text, remaining, payload.stage.previousQuestions || []);
    return { ok: true, value: decision };
  } catch (error) {
    if (signal && signal.aborted) return failure('cancelled', 'Request cancelled.');
    logger?.warn?.('[mianjing] follow-up generation failed:', error);
    return failure('llm-failed', 'The model call failed.');
  }
}

export const inject = ['connection'];

export function apply(ctx) {
  const logger = typeof ctx.logger === 'function' ? ctx.logger('mianjing') : ctx.logger;
  ctx.connection.rpc.handle(
    RPC_CHANNEL,
    (endpoint, payload, signal) => handleRpc(ctx, endpoint, payload, signal, logger),
  );
  logger?.info?.('[mianjing] follow-up RPC ready on ' + RPC_CHANNEL);
}
