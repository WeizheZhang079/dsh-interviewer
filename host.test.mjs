import assert from 'node:assert/strict';
import {
  apply, buildUserPrompt, inject, parseDecision, RPC_CHANNEL, RPC_ENDPOINT,
} from '../index.js';

const payload = {
  version: 1,
  stage: {
    id: 'project',
    index: 1,
    title: '项目 / 实习',
    baseQuestion: '根据你的简历和刚才的自我介绍，说说你的项目或实习经历，你具体承担了什么？',
    followUpsAsked: 0,
    previousQuestions: ['根据你的简历和刚才的自我介绍，说说你的项目或实习经历，你具体承担了什么？'],
  },
  resume: {
    name: '林夏',
    targetRole: '医疗器械技术支持工程师',
    education: '某医科大学 · 生物医学工程 · 本科 · 2027 届',
    projects: '智能输液监护原型系统：负责传感器数据采集与阈值报警模块，完成 120 组模拟测试，误报率从 12% 降到 3%。',
    internships: '某医疗设备公司 · 技术支持实习：协助工程师完成 18 家医院的设备巡检。',
    skills: 'Python、Excel、SQL、CAD、数据分析、医疗器械法规、故障排查',
    rawText: '这段原文不应在结构化字段完整时发送。',
  },
  transcript: [{
    type: 'base',
    question: '根据你的简历和刚才的自我介绍，说说你的项目或实习经历，你具体承担了什么？',
    answer: '我在智能输液监护项目里负责传感器数据采集模块，做了模拟测试。',
  }],
  earlierStages: [{ id: 'intro', title: '自我介绍', answer: '我叫林夏，是生物医学工程本科应届生。' }],
};

const test = (name, fn) => {
  try {
    fn();
    console.log('ok   ' + name);
  } catch (error) {
    console.error('FAIL ' + name);
    throw error;
  }
};

test('Host plugin injects connection and registers the RPC channel', () => {
  assert.equal(inject.join(','), 'connection');
  let captured;
  const ctx = {
    connection: { rpc: { handle(channel, handler) { captured = { channel, handler }; return async () => {}; } } },
    get() { return undefined; },
  };
  apply(ctx);
  assert.equal(captured.channel, RPC_CHANNEL);
  assert.equal(typeof captured.handler, 'function');
});

test('decision parser accepts one grounded follow-up and rejects unsafe variants', () => {
  assert.deepEqual(
    parseDecision('{"action":"followup","question":"你说做了模拟测试，具体做了多少组？"}', 2, []),
    { action: 'followup', question: '你说做了模拟测试，具体做了多少组？' },
  );
  // Remaining layers exhausted.
  assert.deepEqual(parseDecision('{"action":"followup","question":"还有吗？"}', 0, []), { action: 'next' });
  // Two questions in one utterance.
  assert.deepEqual(parseDecision('{"action":"followup","question":"多少组？结果如何？"}', 2, []), { action: 'next' });
  // Repeating an asked question.
  assert.deepEqual(
    parseDecision('{"action":"followup","question":"你具体承担了什么？"}', 2, ['你具体承担了什么？']),
    { action: 'next' },
  );
  // Fenced JSON and an explicit next.
  assert.equal(parseDecision('```json\n{"action":"next"}\n```', 2, []).action, 'next');
  assert.equal(parseDecision('not json', 2, []).action, 'next');
});

test('prompt includes resume, stage, prior questions, transcript and remaining layers', () => {
  const prompt = buildUserPrompt(payload);
  assert.match(prompt, /林夏/);
  assert.match(prompt, /智能输液监护原型系统/);
  assert.match(prompt, /项目 \/ 实习（project）/);
  assert.match(prompt, /remaining_followups=2/);
  assert.match(prompt, /已问过的问题/);
  assert.match(prompt, /传感器数据采集模块，做了模拟测试/);
  assert.match(prompt, /前面段落的简要回顾/);
  assert.doesNotMatch(prompt, /这段原文不应在结构化字段完整时发送/);
});

test('RPC handler calls the default model and returns a follow-up decision', async () => {
  let capturedHandler;
  let preparedConfig;
  let streamOptions;
  let prepareCalls = 0;
  const services = {
    agentDefaultModel: {
      currentSelection: () => ({ provider: 'deepseek-account', model: 'deepseek-flash', reasoningEffort: 'high' }),
    },
    llm: {
      async prepareCall(config, signal, configure) {
        prepareCalls += 1;
        const controls = configure({}, { reasoning: { efforts: [{ id: 'low' }, { id: 'high' }] } });
        preparedConfig = { ...config, ...controls };
        return {
          config: preparedConfig,
          stream(options) {
            streamOptions = options;
            return (async function* stream() {
              yield { type: 'text-delta', index: 0, text: '{"action":"followup","question":"' };
              yield { type: 'text-delta', index: 0, text: '你说负责数据采集，具体怎么验证采集准确度？"}' };
              yield { type: 'finish', reason: { kind: 'stop' } };
            })();
          },
        };
      },
    },
  };
  const ctx = {
    connection: { rpc: { handle(channel, handler) { capturedHandler = handler; return async () => {}; } } },
    get(name) { return services[name]; },
    logger: { warn() {} },
  };
  apply(ctx);
  const signal = new AbortController().signal;
  const result = await capturedHandler(RPC_ENDPOINT, payload, signal, {});
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, {
    action: 'followup',
    question: '你说负责数据采集，具体怎么验证采集准确度？',
  });
  assert.equal(prepareCalls, 1);
  assert.equal(preparedConfig.provider, 'deepseek-account');
  assert.equal(preparedConfig.model, 'deepseek-flash');
  assert.equal(preparedConfig.reasoningEffort, 'low');
  assert.equal(streamOptions.system, streamOptions.system.trim());
  assert.ok(streamOptions.messages[0].content[0].text.includes('林夏'));
  assert.equal(streamOptions.signal, signal);

  // With two layers already used, the handler must not call the model at all.
  prepareCalls = 0;
  const exhausted = { ...payload, stage: { ...payload.stage, followUpsAsked: 2 } };
  const nextResult = await capturedHandler(RPC_ENDPOINT, exhausted, signal, {});
  assert.deepEqual(nextResult, { ok: true, value: { action: 'next' } });
  assert.equal(prepareCalls, 0);

  // Non-follow-up model output becomes next.
  streamOptions = undefined;
  services.llm.prepareCall = async (config, _signal, configure) => {
    const controls = configure({}, {});
    return {
      config: { ...config, ...controls },
      stream() {
        return (async function* stream() {
          yield { type: 'text-delta', index: 0, text: '{"action":"next"}' };
          yield { type: 'finish', reason: { kind: 'stop' } };
        })();
      },
    };
  };
  const nextFromModel = await capturedHandler(RPC_ENDPOINT, payload, signal, {});
  assert.deepEqual(nextFromModel, { ok: true, value: { action: 'next' } });
});

test('RPC handler reports structured failures for the Client fallback', async () => {
  let capturedHandler;
  const services = {};
  const ctx = {
    connection: { rpc: { handle(channel, handler) { capturedHandler = handler; return async () => {}; } } },
    get(name) { return services[name]; },
    logger: { warn() {} },
  };
  apply(ctx);
  const signal = new AbortController().signal;
  const missing = await capturedHandler(RPC_ENDPOINT, payload, signal, {});
  assert.equal(missing.ok, false);
  assert.equal(missing.error.code, 'llm-unavailable');
  assert.equal(typeof missing.error.details, 'object');

  services.agentDefaultModel = { currentSelection: () => undefined };
  services.llm = { async prepareCall() { throw new Error('should not be called'); }, stream() {} };
  const noModel = await capturedHandler(RPC_ENDPOINT, payload, signal, {});
  assert.equal(noModel.ok, false);
  assert.equal(noModel.error.code, 'model-unavailable');

  const unknown = await capturedHandler('unknown', payload, signal, {});
  assert.equal(unknown.ok, false);
  assert.equal(unknown.error.code, 'not-found');
  const bad = await capturedHandler(RPC_ENDPOINT, null, signal, {});
  assert.equal(bad.ok, false);
  assert.equal(bad.error.code, 'bad-request');
});

test('model failures become a structured error rather than an exception', async () => {
  let capturedHandler;
  const ctx = {
    connection: { rpc: { handle(channel, handler) { capturedHandler = handler; return async () => {}; } } },
    get(name) {
      if (name === 'agentDefaultModel') return { currentSelection: () => ({ provider: 'p', model: 'm' }) };
      if (name === 'llm') {
        return {
          async prepareCall() {
            return {
              config: { provider: 'p', model: 'm', maxTokens: 420 },
              stream() {
                return (async function* stream() {
                  yield { type: 'finish', reason: { kind: 'error', failure: { code: 'RATE_LIMIT', message: 'slow down' } } };
                })();
              },
            };
          },
          stream() {},
        };
      }
      return undefined;
    },
    logger: { warn() {} },
  };
  apply(ctx);
  const result = await capturedHandler(RPC_ENDPOINT, payload, new AbortController().signal, {});
  assert.equal(result.ok, false);
  assert.equal(result.error.code, 'llm-failed');
});
