'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const clientPath = path.join(root, 'client.js');
const code = fs.readFileSync(clientPath, 'utf8');

function between(start, end) {
  const from = code.indexOf(start);
  const to = code.indexOf(end, from);
  assert.ok(from >= 0 && to > from, `markers not found: ${start}`);
  return code.slice(from + start.length, to);
}

const engineCode = between('// ===== MIANJING ENGINE START =====', '// ===== MIANJING ENGINE END =====');
const engineContext = vm.createContext({
  console,
  TextDecoder,
  Uint8Array,
  DataView,
  Blob,
  Response,
  DecompressionStream,
});
const ENGINE = vm.runInContext(engineCode + '\n;ENGINE;', engineContext);

const i18nCode = between('// ===== MIANJING I18N START =====', '// ===== MIANJING I18N END =====');
const i18nContext = vm.createContext({});
const I18N = vm.runInContext('(() => {' + i18nCode + '\nreturn { ZH, EN }; })()', i18nContext);
const { ZH, EN } = I18N;

const SAMPLE_RESUME = [
  '林夏',
  '求职意向：医疗器械技术支持工程师',
  '',
  '教育背景',
  '某医科大学 · 生物医学工程 · 本科 · 2027 届',
  '',
  '项目经历',
  '智能输液监护原型系统：负责传感器数据采集与阈值报警模块，完成 120 组模拟测试，误报率从 12% 降到 3%。',
  '校园二手交易平台：参与后端接口与数据库设计，独立完成订单模块。',
  '',
  '实习经历',
  '某医疗设备公司 · 技术支持实习：协助工程师完成 18 家医院的设备巡检，整理 60 份故障记录，平均响应时间缩短 25%。',
  '',
  '技能清单',
  'Python、Excel、SQL、CAD、数据分析、医疗器械法规、故障排查',
].join('\n');

const test = (name, fn) => {
  try {
    fn();
    console.log('ok   ' + name);
  } catch (error) {
    console.error('FAIL ' + name);
    throw error;
  }
};

test('segments and weights match the product plan', () => {
  assert.equal(ENGINE.SEGMENTS.length, 5);
  assert.equal(ENGINE.SEGMENTS.reduce((sum, s) => sum + s.weight, 0), 60);
  assert.equal(ENGINE.SEGMENTS.map((s) => s.id).join(','), 'intro,project,depth,setback,hobby');
  assert.equal(ENGINE.SEGMENTS.reduce((sum, s) => sum + s.structure.length, 0), 20);
});

test('answer analysis detects numbers, terms, actions, fillers and vague text', () => {
  const concrete = ENGINE.analyzeAnswer(
    '我在智能客服项目里负责 Python 数据清洗，用量化对比把响应时间从 8 秒降到 3 秒，最终上线了 2 个模块。',
    [],
  );
  assert.ok(concrete.numbers >= 2);
  assert.ok(concrete.terms.includes('Python'));
  assert.ok(concrete.actions.length >= 2);
  assert.ok(concrete.depthQuality > 0.5);
  assert.equal(concrete.vague, false);

  const vague = ENGINE.analyzeAnswer('我认真负责，积极努力，团队协作能力比较强。', []);
  assert.ok(vague.cliches >= 2);
  assert.equal(vague.vague, true);

  const filler = ENGINE.analyzeAnswer('嗯，那个，然后就是说，我觉得可以。', []);
  assert.ok(filler.fillers >= 2);
});

test('resume parsing fills editable structured fields', () => {
  const parsed = ENGINE.parseResumeText(SAMPLE_RESUME);
  assert.equal(parsed.name, '林夏');
  assert.equal(parsed.targetRole, '医疗器械技术支持工程师');
  assert.match(parsed.education, /某医科大学/);
  assert.match(parsed.projects, /智能输液监护原型系统/);
  assert.match(parsed.internships, /医疗设备公司/);
  assert.match(parsed.skills, /Python/);
  assert.equal(ENGINE.hasResume(parsed), true);
  assert.equal(parsed.rawText, SAMPLE_RESUME.trim());
});

test('short answers trigger the depth follow-up first', () => {
  const attempt = ENGINE.createAttempt(ENGINE.parseResumeText(SAMPLE_RESUME), 1000);
  const next = ENGINE.recordAnswer(attempt, '我负责过一个校园项目。', { now: 5000, pauses: 0 });
  assert.equal(next.stageIndex, 0);
  assert.equal(next.current.type, 'followup');
  assert.equal(next.current.trigger, 'short');
  assert.equal(next.current.questionKey, 'q.short');
  assert.equal(next.stages[0].followUpsAsked, 1);
  assert.equal(next.stages[0].answers[0].durationMs, 4000);
});

test('role, quantification and jargon rules are reachable', () => {
  const resume = ENGINE.parseResumeText(SAMPLE_RESUME);
  const stageOf = (answer, used) => ({
    id: 'project',
    followUpsAsked: 0,
    usedTriggers: used,
    answers: [{ type: 'base', answer, questionKey: 'q.project', questionVars: {} }],
  });
  const longText = '在项目中我负责数据清洗和模型评估，主要使用 Python 和 SQL 完成分析，并编写了自动化测试脚本。'
    + '每天我先核对 30 条异常样本，再和 2 位同事复盘指标，最终用 3 周时间把处理时间从 5 小时降到 2 小时，并整理了完整的测试记录。';

  const role = ENGINE.pickFollowUp(stageOf(longText, ['short']), resume);
  assert.equal(role && role.questionKey, 'q.role');

  const noNumbers = '我在项目中负责数据清洗与模型评估，主要使用 Python 和 SQL 完成分析，并优化了处理流程。'
    + '我独立完成所有部分，也推动了上线。这个过程让我学会先拆解指标，再逐项定位原因，最后把有效的方法写成文档分享给团队里的其他同事。';
  const quantify = ENGINE.pickFollowUp(stageOf(noNumbers, ['short', 'role', 'inconsistency']), resume);
  assert.equal(quantify && quantify.questionKey, 'q.quantify');

  const jargon = ENGINE.pickFollowUp(
    stageOf(longText, ['short', 'role', 'quantify', 'inconsistency', 'difficulty']),
    resume,
  );
  assert.equal(jargon && jargon.questionKey, 'q.jargon');
  assert.equal(jargon.vars.term, '自动化测试');
  assert.ok(jargon.vars.term !== 'Python' && jargon.vars.term !== 'SQL');
});

test('follow-ups are capped at two layers per stage', () => {
  let attempt = ENGINE.createAttempt({}, 1000);
  for (let i = 0; i < 5 && attempt.stageIndex === 0; i += 1) {
    attempt = ENGINE.recordAnswer(attempt, '我负责。', { now: 2000 + i * 1000, pauses: 0 });
  }
  assert.equal(attempt.stages[0].followUpsAsked, 2);
  assert.equal(attempt.stageIndex, 1);
  assert.equal(attempt.current.questionKey, 'q.projectNoResume');
});

test('resume inconsistency trigger fires when the resume claims ownership', () => {
  const resume = ENGINE.cleanResume({
    projects: '智能客服项目：独立负责需求分析、系统设计、开发和上线，是项目负责人。',
    skills: 'Python SQL',
  });
  let attempt = ENGINE.createAttempt(resume, 1000);
  const answer = '这个项目是我们团队一起做的，我们负责需求分析和上线，我们完成了系统设计和开发，我们配合得很好，最后项目也顺利完成了，我们都很满意，我们觉得这个结果还不错，我们后续还会继续优化。';
  attempt = ENGINE.recordAnswer(attempt, answer, { now: 5000, pauses: 0 });
  assert.ok(['q.role', 'q.inconsistency'].includes(attempt.current.questionKey));
  const stage = attempt.stages[0];
  const follow = ENGINE.pickFollowUp({
    ...stage, id: 'project', usedTriggers: ['short', 'role'], followUpsAsked: 0,
  }, resume);
  assert.equal(follow && follow.trigger, 'inconsistency');
});

test('a complete interview produces a coherent report', () => {
  const resume = ENGINE.parseResumeText(SAMPLE_RESUME);
  let attempt = ENGINE.createAttempt(resume, 1000);
  let now = 2000;
  let guard = 0;
  while (!attempt.finished && guard < 40) {
    const answer = attempt.current.type === 'followup'
      ? '我具体负责传感器数据采集模块，先用 Python 做了 120 组模拟测试，发现误报主要来自阈值设置，于是把阈值从 12% 调到 3%，最终 2 周内完成联调并上线，我们团队一起复盘并记录了 3 条改进项。'
      : '我叫林夏，是生物医学工程本科应届生，做过智能输液监护原型系统和校园二手交易平台两个项目，在医疗设备公司做过技术支持实习，应聘医疗器械技术支持工程师。';
    attempt = ENGINE.recordAnswer(attempt, answer, { now, pauses: guard % 3 === 0 ? 1 : 0 });
    now += 70000;
    guard += 1;
  }
  assert.equal(attempt.finished, true);
  assert.ok(attempt.stages.every((stage) => stage.answers.length >= 1));
  const report = ENGINE.buildReport(attempt);
  assert.ok(Number.isFinite(report.total));
  assert.ok(report.total >= 0 && report.total <= 100);
  assert.equal(report.contentMax, 60);
  assert.equal(report.tier, ENGINE.tierFor(report.total));
  assert.ok(report.weaknesses.length >= 2 && report.weaknesses.length <= 3);
  assert.equal(report.weaknesses.filter((w) => w.kind === 'stage').length, 2);
  if (report.weaknesses.length === 3) {
    assert.ok(report.weaknesses.some((w) => w.kind === 'performance'));
  }
  assert.ok(report.nextQuestions.length >= 2 && report.nextQuestions.length <= 3);
  assert.ok(report.dims.structure >= 0 && report.dims.structure <= 100);
  assert.ok(report.dims.expression >= 0 && report.dims.expression <= 100);
  assert.ok(report.performance.questionCount >= 5);
  // All total values must stay integers and the content formula must close.
  assert.equal(Math.round((report.contentRaw / report.contentMax) * 100), report.total);
});

test('good answers score higher than poor answers', () => {
  const resume = ENGINE.parseResumeText(SAMPLE_RESUME);
  const run = (answer) => {
    let attempt = ENGINE.createAttempt(resume, 1000);
    let now = 2000;
    let guard = 0;
    while (!attempt.finished && guard < 40) {
      attempt = ENGINE.recordAnswer(attempt, answer, { now, pauses: 0 });
      now += 60000;
      guard += 1;
    }
    return ENGINE.buildReport(attempt).total;
  };
  const poor = run('我认真负责，积极努力，团队协作。');
  const good = run(
    '我叫林夏，是生物医学工程本科应届生，做过智能输液监护原型系统，负责传感器数据采集与阈值报警模块。'
    + '我用 Python 完成了 120 组模拟测试，发现误报主要来自阈值设置，于是把误报率从 12% 降到 3%，最终在 2 周内完成联调并上线。'
    + '这段经历让我意识到，技术支持不是背答案，而是用数据和流程定位问题。',
  );
  assert.ok(good > poor + 15, `expected good (${good}) to beat poor (${poor}) by 15+`);
  assert.ok(poor <= 70, `poor answers should not be inflated (got ${poor})`);
});

test('resume consistency stays neutral without a resume', () => {
  const result = ENGINE.consistencyFor('project', '我负责了一个项目。', ENGINE.emptyResume());
  assert.equal(result.score, 7);
  assert.equal(result.code, 'no-resume');
});

test('English-only answers are flagged as outside the Chinese scoring rules', () => {
  const english = 'I led the backend project, redesigned the order module, and improved response latency by 30 percent over three weeks.';
  const analyzed = ENGINE.analyzeAnswer(english, []);
  assert.equal(analyzed.nonChinese, true);
  const stage = {
    id: 'project',
    answers: [{ type: 'base', questionKey: 'q.project', questionVars: {}, answer: english }],
  };
  const result = ENGINE.analyzeStage(stage, ENGINE.emptyResume());
  assert.ok(result.flags[0].includes('nonChinese'));
  assert.equal(ENGINE.analyzeAnswer('我负责后端项目，把响应时间降低了 30%，最终按时上线。', []).nonChinese, false);
});

test('resumed question time adds accumulated time to the submitted duration', () => {
  const attempt = ENGINE.createAttempt({}, 1000);
  attempt.current.accumulatedMs = 5000;
  attempt.current.questionStartedAt = 10000;
  const next = ENGINE.recordAnswer(attempt, '我认真做了这个项目。', { now: 12000, pauses: 0 });
  assert.equal(next.stages[0].answers[0].durationMs, 7000);
});

test('appendAnswer + finishStep accepts model follow-ups and keeps the cap at two layers', () => {
  const attempt = ENGINE.createAttempt({}, 1000);
  const withAnswer = ENGINE.appendAnswer(attempt, '我认真做了这个项目。', { now: 5000, pauses: 0 });
  assert.equal(withAnswer.stageIndex, 0);
  assert.equal(withAnswer.stages[0].answers.length, 1);
  assert.equal(withAnswer.current.type, 'base');
  const first = ENGINE.finishStep(withAnswer, {
    mode: 'followup',
    questionText: '你提到做了这个项目，具体负责哪一部分？',
    trigger: 'llm',
  }, 6000);
  assert.equal(first.stages[0].followUpsAsked, 1);
  assert.equal(first.current.type, 'followup');
  assert.equal(first.current.questionText, '你提到做了这个项目，具体负责哪一部分？');

  const secondAnswer = ENGINE.appendAnswer(first, '我负责数据清洗。', { now: 7000, pauses: 0 });
  assert.equal(secondAnswer.stages[0].answers[1].questionText, '你提到做了这个项目，具体负责哪一部分？');
  const second = ENGINE.finishStep(secondAnswer, {
    mode: 'followup', questionText: '你清洗了多少条数据？', trigger: 'llm',
  }, 8000);
  assert.equal(second.stages[0].followUpsAsked, 2);

  const thirdAnswer = ENGINE.appendAnswer(second, '大约 2 万条。', { now: 9000, pauses: 0 });
  const afterCap = ENGINE.finishStep(thirdAnswer, {
    mode: 'followup', questionText: '还有吗？', trigger: 'llm',
  }, 10000);
  assert.equal(afterCap.stageIndex, 1);
  assert.equal(afterCap.current.questionKey, 'q.projectNoResume');
});

test('ruleAdvance stays available as the synchronous fallback', () => {
  const attempt = ENGINE.createAttempt({}, 1000);
  const withAnswer = ENGINE.appendAnswer(attempt, '我负责。', { now: 5000, pauses: 0 });
  const next = ENGINE.ruleAdvance(withAnswer, 6000);
  assert.equal(next.current.type, 'followup');
  assert.equal(next.current.questionKey, 'q.short');
});

test('tier boundaries follow the plan', () => {
  assert.equal(ENGINE.tierFor(100), 'strong');
  assert.equal(ENGINE.tierFor(85), 'strong');
  assert.equal(ENGINE.tierFor(84), 'qualified');
  assert.equal(ENGINE.tierFor(70), 'qualified');
  assert.equal(ENGINE.tierFor(69), 'edge');
  assert.equal(ENGINE.tierFor(55), 'edge');
  assert.equal(ENGINE.tierFor(54), 'fail');
  assert.equal(ENGINE.tierFor(0), 'fail');
});

test('all literal T() keys exist in both locales', () => {
  const keys = new Set();
  const re = /T\('([A-Za-z0-9_.-]+)'\s*[,)]/g;
  let match;
  while ((match = re.exec(code)) !== null) keys.add(match[1]);
  assert.ok(keys.size > 80, 'expected a substantial dictionary');
  for (const key of keys) {
    assert.ok(Object.prototype.hasOwnProperty.call(ZH, key), `missing zh key: ${key}`);
    assert.ok(Object.prototype.hasOwnProperty.call(EN, key), `missing en key: ${key}`);
  }
});

test('dynamic key families exist in both locales', () => {
  const families = [];
  for (let n = 1; n <= 3; n += 1) {
    families.push(`home.principle${n}.title`, `home.principle${n}.body`, `home.visual.step${n}`);
    families.push(`about.p${n}.title`, `about.p${n}.body`);
  }
  for (const n of [1, 2, 3, 4]) {
    families.push(`about.red.${n}`, `about.tier.${['strong', 'qualified', 'edge', 'fail'][n - 1]}`);
  }
  for (const tier of ['strong', 'qualified', 'edge', 'fail']) {
    families.push(`tier.${tier}`, `tier.${tier}.meaning`);
  }
  for (const segment of ENGINE.SEGMENTS) {
    families.push(`segment.${segment.id}`, `q.next.${segment.id}`);
  }
  for (const dim of ['structure', 'detail', 'tolerance', 'consistency', 'filler', 'pause']) {
    families.push(`dim.${dim}`, `advice.${dim}`);
  }
  for (const flag of ['short', 'pause', 'vague', 'offTopic', 'unquantified']) {
    families.push(`report.flags.${flag}`);
  }
  families.push('report.flags.nonChinese', 'q.projectNoResume');
  for (const key of families) {
    assert.ok(Object.prototype.hasOwnProperty.call(ZH, key), `missing zh key: ${key}`);
    assert.ok(Object.prototype.hasOwnProperty.call(EN, key), `missing en key: ${key}`);
  }
});

test('module loader wrapper exposes a working apply(ctx)', () => {
  let captured = null;
  const reactStub = {
    createElement: () => null,
    useCallback: (fn) => fn,
    useEffect: () => undefined,
    useMemo: (fn) => fn(),
    useRef: (value) => ({ current: value }),
    useState: (value) => [value, () => undefined],
  };
  const sandbox = {
    window: { __ModuleLoader__: { load(definition) { captured = definition; } } },
    console,
    document: {},
    localStorage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
    setTimeout,
    clearTimeout,
  };
  vm.runInNewContext(code, sandbox);
  assert.ok(captured, 'module loader was not called');
  assert.equal(captured.id, '@local/mianjing-interview-coach');
  const plugin = captured.factory((name) => {
    assert.equal(name, 'react');
    return reactStub;
  });
  assert.equal(plugin.inject.join(','), 'slots,locale,connection');
  assert.equal(typeof plugin.apply, 'function');

  const rows = [];
  const effects = [];
  const ctx = {
    effect(fn, label) {
      effects.push(label);
      fn();
    },
    locale: {
      register(ns, dicts) {
        assert.equal(ns, 'mianjing-interview-coach');
        assert.ok(dicts.zh && dicts.en);
        return () => undefined;
      },
      bind() {
        return (key) => ZH[key] || key;
      },
    },
    slots: {
      inject(name, fn) {
        fn();
        return () => undefined;
      },
      register(options, component) {
        rows.push({ options, component });
        return () => undefined;
      },
    },
  };
  plugin.apply(ctx);
  const main = rows.find((row) => row.options.name === 'main');
  const sidebar = rows.find((row) => row.options.name === 'sidebar.panellist');
  assert.ok(main && sidebar, 'main and sidebar slots must both be registered');
  assert.equal(main.options.key, 'mianjing');
  assert.equal(sidebar.options.id, 'mianjing');
  assert.equal(typeof sidebar.options.label, 'function');
  assert.equal(sidebar.options.label(), '面镜');
  assert.equal(typeof main.component, 'function');
  assert.equal(typeof sidebar.component, 'function');
  assert.equal(effects.length, 3);
});

// Run async tests sequentially after the sync suite.
(async () => {
  try {
    const docxPath = path.join(__dirname, 'fixtures', 'sample.docx');
    const buffer = fs.readFileSync(docxPath);
    const ab = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
    const text = await ENGINE.extractDocxText(ab);
    assert.match(text, /面镜/);
    assert.match(text, /AI 面试陪练/);
    console.log('ok   docx text extraction handles a real Word document');
  } catch (error) {
    console.error('FAIL docx text extraction');
    console.error(error);
    process.exitCode = 1;
  }
})();
