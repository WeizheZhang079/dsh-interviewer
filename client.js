window.__ModuleLoader__.load({
  id: '@local/mianjing-interview-coach',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useCallback, useEffect, useMemo, useRef, useState } = React;

    const NS = 'mianjing-interview-coach';
    const PANEL_ID = 'mianjing';
    const LLM_RPC_CHANNEL = '/mianjing-llm';
    const LLM_RPC_ENDPOINT = 'generate';
    const KEYS = {
      attempts: 'mianjing.v1.attempts',
      draft: 'mianjing.v1.draft',
      resume: 'mianjing.v1.resume',
    };

    // ===== MIANJING ENGINE START =====
    const ENGINE = (() => {
      const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
      const round1 = (n) => Math.round(n * 10) / 10;
      const avg = (list) => (list.length === 0 ? 0 : list.reduce((s, n) => s + n, 0) / list.length);
      const countChars = (text) => String(text == null ? '' : text).replace(/\s+/g, '').length;

      const NUM_RE = /\d+(?:\.\d+)?%?/g;
      const HAS_NUMBER = /\d/;
      const FILLER_RE = /嗯+|呃+|那个(?=[，,。.\s])|然后就是|怎么说呢|就是说/g;
      const CLICHE_RE = /认真负责|认真|积极|努力|提升自己|学习能力|沟通能力|团队协作|抗压|吃苦耐劳|热爱|比较擅长|还不错|勤奋|踏实|有责任心|乐于助人|性格开朗|善于沟通/g;
      const ACTION_RE = /负责|主导|搭建|设计|实现|排查|优化|推进|落地|整理|分析|测试|上线|交付|协调|重构|编写|制定|执行|复盘|跟踪|验证|部署|调研|访谈|策划|推动|完成|处理|解决|修复|培训|讲解|汇报|归纳|拆解|核算|录入|校对|清洗|建模|训练|评估|巡检|对接/g;
      const OUTCOME_RE = /结果|最终|提升|降低|减少|增长|达到|完成|上线|交付|通过|节省|缩短|获得|拿到|产出|落地/g;
      const OUTCOME_TEST = /结果|最终|提升|降低|减少|增长|达到|完成|上线|交付|通过|节省|缩短|获得|拿到|产出|落地/;

      const TERM_LIST = [
        'Excel', 'PPT', 'Word', 'Python', 'SQL', 'Tableau', 'SPSS', 'MATLAB', 'Linux', 'Git',
        'Docker', 'Kubernetes', 'React', 'Vue', 'Node', 'Java', 'C++', 'CAD', 'SolidWorks', 'AutoCAD',
        'API', 'REST', 'MySQL', 'Redis', 'HTML', 'CSS', 'JavaScript', 'TypeScript', 'AB测试', 'A/B测试',
        '埋点', '漏斗', '转化率', '留存', '用户画像', '需求文档', '原型图', '竞品分析', '数据分析', '机器学习',
        '深度学习', '大模型', '微调', 'RAG', '提示词', '供应链', '医疗器械', '注册证', '临床', 'GMP',
        'ISO13485', '质量管理', '工艺', '售后', '技术支持', '设备巡检', '故障排查', '医学影像', '生物医学工程',
        '统计分析', '假设检验', '回归分析', '可视化', '自动化测试', '回归测试', '数据清洗', '特征工程', '模型训练',
        '模型评估', '用户调研', '问卷', 'SOP', '项目复盘', '跨部门', '需求分析', '风险管理', 'FMEA', '法规',
        '说明书', '客户投诉', '根因分析', '5Why', 'PDCA', '精益', '六西格玛', '传感器', '单片机', '嵌入式',
        '射频', '电路', '固件', '算法', '接口', '数据库', '原型', '验收', '临床评价', '注册申报', '不良事件',
      ];
      const JARGON_SKIP = new Set([
        'excel', 'ppt', 'word', 'python', 'sql', 'cad', 'java', 'c++', 'linux', 'git', 'api', 'html', 'css',
        'javascript', 'typescript', 'mysql', 'redis', 'docker', 'react', 'vue', 'node', 'matlab', 'spss',
        'tableau', 'solidworks', 'autocad', 'kubernetes', 'rest',
      ]);
      const ATTEMPT_RAW_LIMIT = 20000;
      const STOP_WORDS = new Set([
        'the', 'a', 'an', 'and', 'to', 'of', 'in', 'on', 'for', 'with', 'my', 'i', 'we', 'it', 'is',
        'was', 'are', 'were', 'be', 'as', 'at', 'by', 'from', 'this', 'that', 'have', 'had', 'will',
        'would', 'can', 'could', 'not', 'but', 'or', 'so', 'if', 'then', 'than', 'they', 'our', 'you',
        'your', 'he', 'she', 'his', 'her', 'its', 'their', 'me', 'him', 'them', 'who', 'what', 'when',
        'where', 'why', 'how', 'all', 'any', 'each', 'more', 'most', 'some', 'such', 'no', 'nor',
        'only', 'own', 'same', 'too', 'very', 'just', 'also', 'into', 'over', 'after', 'before',
        'under', 'again', 'further', 'once', 'here', 'there', 'out', 'up', 'down', 'off', 'about',
      ]);
      const RESUME_GENERIC = new Set([
        '项目', '经历', '实习', '工作', '负责', '参与', '协助', '完成', '主要', '内容', '描述', '经验',
        '期间', '公司', '团队', '进行', '以及', '相关', '个人', '简历', '教育', '背景', '技能', '自我评价',
        '荣誉', '获奖', '实践', '研究', '课题', '校园', '主导', '独立', '优化', '设计', '实现', '开发',
        '测试', '搭建', '管理', '维护', '使用', '数据', '系统', '平台', '项目经历', '项目经验', '实习经历',
        '工作经历', '专业技能', '教育背景', '教育经历',
      ]);
      const SECTION_HEADINGS = [
        { key: 'education', re: /^(教育背景|教育经历|学历背景|教育)/ },
        { key: 'projects', re: /^(项目经历|项目经验|科研经历|实践经历|项目|校园经历|社会实践)/ },
        { key: 'internships', re: /^(实习经历|工作经历|实习经验|实习|工作经验)/ },
        { key: 'skills', re: /^(专业技能|技能清单|技能特长|技能|技术栈|证书|荣誉奖项|获奖情况)/ },
      ];
      const IGNORED_HEADING = /^(基本信息|个人信息|自我评价|个人评价|其他)/;

      const SEGMENTS = [
        {
          id: 'intro', weight: 15, questionKey: 'q.intro',
          structure: [
            { key: 'who', re: /我(?:叫|是)|姓名|来自|就读|专业|应届|毕业/ },
            { key: 'done', re: /做过|经历|项目|实习|负责|参与|实践|研究|课题/ },
            { key: 'why', re: /应聘|求职|意向|岗位|为什么|希望|适合|匹配|想从事|看好|加入/ },
            { key: 'control', lengthRule: true },
          ],
          relevance: /我|自己|经历|项目|实习|岗位|应聘|擅长|优势|性格|能力/,
        },
        {
          id: 'project', weight: 15, questionKey: 'q.project',
          structure: [
            { key: 'background', re: /项目|实习|团队|背景|目标|需求|期间|当时/ },
            { key: 'role', re: /我(?:主要)?(?:负责|主导|承担|做|独立|牵头)|角色|分工|分配/ },
            { key: 'action', re: /设计|搭建|实现|执行|推进|编写|排查|分析|测试|整理|对接|协调|开发|调研|访谈|完成/ },
            { key: 'result', re: /\d|结果|成果|上线|交付|完成|提升|降低|获得|通过|产出/ },
          ],
          relevance: /项目|实习|负责|团队|角色|工作|我|协作|承担|成果/,
        },
        {
          id: 'depth', weight: 15, questionKey: 'q.depth',
          structure: [
            { key: 'problem', re: /问题|困难|卡住|难点|挑战|瓶颈|障碍/ },
            { key: 'attempt', re: /尝试|试过|排查|方案|方法|对比|定位|拆解|先|然后|通过/ },
            { key: 'result', re: /\d|解决|修复|上线|完成|提升|改善|降低|通过|恢复/ },
            { key: 'reflection', re: /原因|复盘|学到|如果|下次|反思|总结|发现|意识到|其实/ },
          ],
          relevance: /实现|困难|解决|方案|方法|步骤|卡住|尝试|排查|技术|具体|优化|原因/,
        },
        {
          id: 'setback', weight: 10, questionKey: 'q.setback',
          structure: [
            { key: 'fact', re: /没|失败|不理想|落选|未|遗憾|结果|没拿到|被拒/ },
            { key: 'attribution', re: /因为|原因|由于|自身|问题|准备|判断|方法|外部|环境|没想到|忽略|低估/ },
            { key: 'reflection', re: /反思|复盘|学到|意识到|发现|明白|教训|看清|接受|承认/ },
            { key: 'change', re: /下次|后来|之后|改变|如果再来|现在|改进|行动|调整|会先|多做/ },
          ],
          relevance: /失败|没|结果|原因|复盘|反思|学到|如果|努力|遗憾|归因|教训/,
        },
        {
          id: 'hobby', weight: 5, questionKey: 'q.hobby',
          structure: [
            { key: 'hobby', re: /爱好|喜欢|平时|习惯|热爱|兴趣|常/ },
            { key: 'investment', re: /\d|每周|每天|坚持|练|投入|时间|参加|比赛|作品|持续|年/ },
            { key: 'ability', re: /能力|训练|锻炼|提升|学会|培养|收获|专注|耐心|表达/ },
            { key: 'transfer', re: /工作|帮助|迁移|应用|岗位|职业|沟通|协作|抗压|执行|细节|团队/ },
          ],
          relevance: /爱好|喜欢|习惯|能力|工作|帮助|坚持|训练|提升|影响|改变|迁移/,
        },
      ];

      const TRIGGER_KEYS = {
        short: 'q.short',
        role: 'q.role',
        quantify: 'q.quantify',
        difficulty: 'q.difficulty',
        jargon: 'q.jargon',
        vague: 'q.vague',
        vagueRepeat: 'q.vagueRepeat',
        inconsistency: 'q.inconsistency',
      };

      function emptyResume() {
        return { name: '', targetRole: '', education: '', projects: '', internships: '', skills: '', rawText: '' };
      }

      function cleanResume(resume) {
        const out = emptyResume();
        const src = resume && typeof resume === 'object' ? resume : {};
        for (const key of Object.keys(out)) {
          out[key] = src[key] == null ? '' : String(src[key]).trim();
        }
        return out;
      }

      function hasResume(resume) {
        const r = resume || {};
        return Object.keys(emptyResume()).some((key) => String(r[key] || '').trim().length > 0);
      }

      function resumeExtras(resume) {
        const skills = resume && resume.skills ? String(resume.skills) : '';
        return skills
          .split(/[\s,，、;；/|]+/)
          .map((s) => s.trim())
          .filter((s) => s.length >= 2 && s.length <= 24);
      }

      function resumeSource(resume) {
        const r = resume || {};
        return [r.projects, r.internships].filter(Boolean).join('\n') || String(r.rawText || '');
      }

      function resumeKeywords(resume) {
        const source = resumeSource(resume);
        const found = new Set();
        const parts = source
          .split(/[\s,，、;；。.!?！？:：/|()（）【】\[\]<>《》\-—]+/)
          .map((s) => s.trim())
          .filter(Boolean);
        for (const part of parts) {
          if (part.length >= 2 && part.length <= 24 && !RESUME_GENERIC.has(part)) found.add(part);
        }
        const nameRe = /([\u4e00-\u9fa5A-Za-z0-9]{2,14}?)(?:项目|系统|平台|课题|竞赛)/g;
        let m;
        while ((m = nameRe.exec(source)) !== null) {
          if (m[1] && !RESUME_GENERIC.has(m[1])) {
            found.add(m[1]);
            found.add(m[0]);
          }
        }
        return [...found].sort((a, b) => b.length - a.length);
      }

      function resumeProjectSnippet(resume) {
        const source = String((resume && (resume.projects || resume.internships)) || '').trim();
        if (!source) return '';
        const line = source.split(/\n|[;；]/).map((s) => s.trim()).find(Boolean) || '';
        return line.length > 30 ? line.slice(0, 30) + '…' : line;
      }

      function findTerms(text, extraTerms) {
        const source = String(text || '');
        const lower = source.toLowerCase();
        const seen = new Set();
        const found = [];
        const add = (term) => {
          const clean = String(term || '').trim();
          if (clean.length < 2) return;
          const key = clean.toLowerCase();
          if (seen.has(key)) return;
          seen.add(key);
          found.push(clean);
        };
        for (const term of TERM_LIST) {
          if (lower.includes(term.toLowerCase())) add(term);
        }
        for (const term of extraTerms || []) {
          if (lower.includes(String(term).toLowerCase())) add(term);
        }
        const latin = source.match(/[A-Za-z][A-Za-z0-9+#./-]{1,}/g) || [];
        for (const rawWord of latin) {
          const word = rawWord.replace(/[.,/]+$/, '');
          if (word.length >= 2 && !STOP_WORDS.has(word.toLowerCase())) add(word);
        }
        return found;
      }

      function uniqMatches(text, re) {
        const seen = new Set();
        const out = [];
        const matches = String(text || '').match(re) || [];
        for (const item of matches) {
          if (seen.has(item)) continue;
          seen.add(item);
          out.push(item);
        }
        return out;
      }

      function countMatches(text, re) {
        const matches = String(text || '').match(re);
        return matches ? matches.length : 0;
      }

      function analyzeAnswer(text, extraTerms) {
        const raw = String(text == null ? '' : text);
        const chars = countChars(raw);
        const numbers = countMatches(raw, NUM_RE);
        const terms = findTerms(raw, extraTerms);
        const actions = uniqMatches(raw, ACTION_RE);
        const outcomes = uniqMatches(raw, OUTCOME_RE);
        const fillers = countMatches(raw, FILLER_RE);
        const cliches = uniqMatches(raw, CLICHE_RE).length;
        const density = chars > 0 ? ((numbers + terms.length + actions.length) / chars) * 100 : 0;
        const depthQuality = clamp(
          0.35 * clamp(chars / 180, 0, 1)
          + 0.45 * clamp((numbers + terms.length + actions.length) / 7, 0, 1)
          + 0.2 * (HAS_NUMBER.test(raw) || OUTCOME_TEST.test(raw) ? 1 : 0),
          0, 1,
        );
        const cjkCount = countMatches(raw, /[\u4e00-\u9fff]/g);
        const latinCount = countMatches(raw, /[A-Za-z]/g);
        const nonChinese = chars >= 20 && cjkCount <= latinCount * 0.35;
        return {
          raw, chars, numbers, terms, actions, outcomes, fillers, cliches, density, depthQuality,
          cjkCount, latinCount, nonChinese,
          vague: cliches >= 2 || (chars > 0 && depthQuality < 0.18),
        };
      }

      function consistencyFor(stageId, text, resume) {
        if (!hasResume(resume)) {
          return { score: 7, code: 'no-resume', overlap: [], roleMismatch: false };
        }
        if (stageId !== 'project') {
          return { score: 8, code: 'default', overlap: [], roleMismatch: false };
        }
        const source = resumeSource(resume);
        const keywords = resumeKeywords(resume);
        const lower = String(text || '').toLowerCase();
        const overlap = keywords.filter((k) => lower.includes(k.toLowerCase())).slice(0, 3);
        let score = 8;
        let code = 'default';
        if (keywords.length > 0) {
          if (overlap.length > 0) {
            score += 2;
            code = 'overlap';
          } else {
            score -= 2;
            code = 'no-overlap';
          }
        }
        const owner = /(独立|主导|牵头|主要负责人|项目负责人|owner)/i.test(source);
        const we = countMatches(text, /我们/g);
        const me = countMatches(text, /我(?!们)/g);
        const roleMismatch = owner && we >= 2 && we > me;
        if (roleMismatch) {
          score -= 3;
          code = 'role-mismatch';
        }
        return { score: clamp(score, 0, 10), code, overlap, roleMismatch };
      }

      function answerFlags(def, answer, extraTerms) {
        const flags = [];
        const a = analyzeAnswer(answer.answer, extraTerms);
        if (a.chars > 0 && a.chars < 60) flags.push('short');
        if ((Number(answer.pauses) || 0) > 0) flags.push('pause');
        if (a.vague) flags.push('vague');
        if (a.nonChinese) flags.push('nonChinese');
        if (a.chars >= 20 && def.relevance && !def.relevance.test(answer.answer)) flags.push('offTopic');
        if ((def.id === 'project' || def.id === 'depth') && a.chars >= 80 && a.numbers === 0) flags.push('unquantified');
        return flags;
      }

      function analyzeStage(stage, resume) {
        const def = SEGMENTS.find((s) => s.id === stage.id) || SEGMENTS[1];
        const answers = Array.isArray(stage.answers) ? stage.answers : [];
        const extra = resumeExtras(resume);
        const allText = answers.map((a) => a.answer).join('\n');
        const base = answers[0];
        const baseText = base ? base.answer : '';
        const baseA = analyzeAnswer(baseText, extra);
        const structureElements = {};
        let structureCount = 0;
        for (const el of def.structure) {
          let ok;
          if (el.lengthRule) {
            const n = countChars(baseText);
            ok = n >= 40 && n <= 300;
          } else {
            ok = el.re.test(baseText);
          }
          structureElements[el.key] = ok;
          if (ok) structureCount += 1;
        }
        const structure = structureCount * 5;
        // Structure and detail judge the first, unprompted answer. Follow-up
        // performance is scored separately so a strong follow-up cannot erase
        // a shallow first answer.
        const detail = clamp(baseA.density / 10, 0, 1) * 15;
        const followups = answers.slice(1).map((a) => analyzeAnswer(a.answer, extra));
        let tolerance;
        if (followups.length === 0) {
          tolerance = (0.5 * clamp(baseA.depthQuality, 0, 1) + 0.5 * 0.75) * 15;
        } else {
          const avgQ = avg(followups.map((a) => a.depthQuality));
          const retention = avgQ / Math.max(baseA.depthQuality, 0.25);
          tolerance = (0.5 * clamp(avgQ, 0, 1) + 0.5 * clamp(retention, 0, 1)) * 15;
        }
        const cons = consistencyFor(stage.id, allText, resume);
        const total = structure + detail + tolerance + cons.score;
        const ratio = total / 60;
        const weight = def.weight;
        const earned = ratio * weight;
        const flags = answers.map((answer) => answerFlags(def, answer, extra));
        return {
          id: def.id,
          weight,
          structure,
          detail,
          tolerance,
          consistency: cons.score,
          consistencyCode: cons.code,
          ratio,
          earned,
          lost: weight - earned,
          structureElements,
          followupsCount: followups.length,
          flags,
          answersCount: answers.length,
        };
      }

      function pickFollowUp(stage, resume) {
        if (!stage || !Array.isArray(stage.answers) || stage.answers.length === 0) return null;
        if ((Number(stage.followUpsAsked) || 0) >= 2) return null;
        const used = new Set(stage.usedTriggers || []);
        const answers = stage.answers;
        const last = answers[answers.length - 1];
        const extra = resumeExtras(resume);
        const lastA = analyzeAnswer(last.answer, extra);
        const combined = answers.map((a) => a.answer).join('\n');
        const cons = consistencyFor(stage.id, combined, resume);
        const prev = answers.length >= 2 ? answers[answers.length - 2] : null;
        const prevA = prev ? analyzeAnswer(prev.answer, extra) : null;
        const twoVague = !!(lastA.vague && prevA && prevA.vague);
        const push = (trigger, questionKey, vars) => ({ trigger, questionKey, vars: vars || {} });

        if (!used.has('short') && lastA.chars < 80) {
          return push('short', TRIGGER_KEYS.short);
        }
        if (!used.has('inconsistency') && stage.id === 'project' && cons.roleMismatch) {
          return push('inconsistency', TRIGGER_KEYS.inconsistency, { evidence: '独立负责 / 主导', claim: '我们' });
        }
        if (!used.has('role')
          && /负责|参与|协助/.test(combined)
          && !/我(?:独立|单独|一个人|全程)(?:负责|完成|做|承担)|独立负责|我主导/.test(combined)) {
          return push('role', TRIGGER_KEYS.role);
        }
        if (!used.has('quantify')
          && /提升|优化|改善|降低|提高|增长|节省|缩短/.test(combined)
          && !HAS_NUMBER.test(combined)) {
          return push('quantify', TRIGGER_KEYS.quantify);
        }
        if (!used.has('difficulty')
          && /困难|挑战|问题|卡住|失败|瓶颈|难点/.test(combined)
          && !/尝试|试过|排查|方案|方法|对比/.test(combined)) {
          return push('difficulty', TRIGGER_KEYS.difficulty);
        }
        const jargonTerm = lastA.terms.find((term) => !JARGON_SKIP.has(String(term).toLowerCase()));
        if (!used.has('jargon')
          && jargonTerm
          && !/比如|例如|也就是|指的是|相当于|简单说|举个例子/.test(combined)) {
          return push('jargon', TRIGGER_KEYS.jargon, { term: jargonTerm });
        }
        if (!used.has('vague') && (twoVague || lastA.vague)) {
          return push('vague', twoVague ? TRIGGER_KEYS.vagueRepeat : TRIGGER_KEYS.vague);
        }
        return null;
      }

      function createAttempt(resume, now) {
        const ts = now || Date.now();
        const cleaned = cleanResume(resume);
        if (cleaned.rawText.length > ATTEMPT_RAW_LIMIT) {
          cleaned.rawText = cleaned.rawText.slice(0, ATTEMPT_RAW_LIMIT);
        }
        const noResume = !hasResume(cleaned);
        const stages = SEGMENTS.map((seg) => ({
          id: seg.id,
          questionKey: seg.id === 'project' && noResume ? 'q.projectNoResume' : seg.questionKey,
          weight: seg.weight,
          answers: [],
          usedTriggers: [],
          followUpsAsked: 0,
        }));
        return {
          id: 'mj-' + ts.toString(36) + '-' + Math.random().toString(36).slice(2, 8),
          mode: 'text-v0.1',
          createdAt: new Date(ts).toISOString(),
          startedAt: ts,
          completedAt: null,
          finished: false,
          resume: cleaned,
          stages,
          stageIndex: 0,
          current: {
            type: 'base',
            questionKey: stages[0].questionKey,
            vars: {},
            trigger: null,
            questionStartedAt: ts,
            accumulatedMs: 0,
            draftAnswer: '',
            draftPauses: 0,
          },
        };
      }

      /**
       * Append one answer to the current question without deciding what comes
       * next. The Client uses this before an async model call so the submitted
       * answer, its question and its timing stay together in one draft.
       */
      function appendAnswer(attempt, text, meta) {
        const next = JSON.parse(JSON.stringify(attempt));
        const stage = next.stages[next.stageIndex];
        const current = next.current;
        const now = meta && typeof meta.now === 'number' ? meta.now : Date.now();
        const record = {
          type: current.type || 'base',
          trigger: current.trigger || null,
          questionKey: current.questionKey || '',
          questionText: typeof current.questionText === 'string' ? current.questionText : undefined,
          questionVars: current.vars || {},
          answer: String(text == null ? '' : text).trim(),
          durationMs: Math.max(0, now - (Number(current.questionStartedAt) || now))
            + Math.max(0, Number(current.accumulatedMs) || 0),
          pauses: Math.max(0, Number(meta && meta.pauses) || 0),
          submittedAt: now,
        };
        stage.answers.push(record);
        // The old question stays current until a decision arrives; clearing its
        // draft prevents an old answer from being restored for a new question.
        next.current = { ...current, draftAnswer: '', draftPauses: 0 };
        return next;
      }

      /**
       * Finish the answered step with an explicit decision:
       *   { mode: 'followup', questionText?, questionKey?, vars?, trigger? }
       *   { mode: 'next' }
       * A follow-up is accepted only when the stage still has layers left.
       */
      function finishStep(attempt, decision, now) {
        const next = JSON.parse(JSON.stringify(attempt));
        const stage = next.stages[next.stageIndex];
        const timestamp = now || Date.now();
        const follow = decision && decision.mode === 'followup' ? decision : null;
        const hasFollowText = !!(follow && (
          (typeof follow.questionText === 'string' && follow.questionText.trim())
          || (typeof follow.questionKey === 'string' && follow.questionKey)
        ));
        if (follow && hasFollowText && (Number(stage.followUpsAsked) || 0) < 2) {
          if (follow.trigger && !stage.usedTriggers.includes(follow.trigger)) {
            stage.usedTriggers.push(follow.trigger);
          }
          stage.followUpsAsked = (Number(stage.followUpsAsked) || 0) + 1;
          next.current = {
            type: 'followup',
            questionKey: follow.questionKey || '',
            questionText: typeof follow.questionText === 'string' ? follow.questionText.trim() : undefined,
            vars: follow.vars || {},
            trigger: follow.trigger || 'llm',
            questionStartedAt: timestamp,
            accumulatedMs: 0,
            draftAnswer: '',
            draftPauses: 0,
          };
        } else if (next.stageIndex + 1 < next.stages.length) {
          next.stageIndex += 1;
          next.current = {
            type: 'base',
            questionKey: next.stages[next.stageIndex].questionKey,
            vars: {},
            trigger: null,
            questionStartedAt: timestamp,
            accumulatedMs: 0,
            draftAnswer: '',
            draftPauses: 0,
          };
        } else {
          next.current = null;
          next.finished = true;
          next.completedAt = timestamp;
        }
        return next;
      }

      /** Deterministic fallback: use the local trigger rules for the last answer. */
      function ruleAdvance(attempt, now) {
        const stage = attempt.stages[attempt.stageIndex];
        const follow = pickFollowUp(stage, attempt.resume);
        if (follow) {
          return finishStep(attempt, {
            mode: 'followup',
            questionKey: follow.questionKey,
            vars: follow.vars || {},
            trigger: follow.trigger,
          }, now);
        }
        return finishStep(attempt, { mode: 'next' }, now);
      }

      /** Synchronous answer-and-advance path used by tests and local fallback. */
      function recordAnswer(attempt, text, meta) {
        const now = meta && typeof meta.now === 'number' ? meta.now : Date.now();
        const withAnswer = appendAnswer(attempt, text, { ...meta, now });
        return ruleAdvance(withAnswer, now);
      }

      function computePerformance(attempt) {
        const all = attempt.stages.flatMap((s) => s.answers || []);
        const extra = resumeExtras(attempt.resume);
        const analyses = all.map((a) => analyzeAnswer(a.answer, extra));
        const totalChars = analyses.reduce((s, a) => s + a.chars, 0);
        const fillerCount = analyses.reduce((s, a) => s + a.fillers, 0);
        const pausesTotal = all.reduce((s, a) => s + (Number(a.pauses) || 0), 0);
        const questionCount = all.length;
        const fillerPer100 = totalChars > 0 ? (fillerCount / totalChars) * 100 : 0;
        const fillerScore = totalChars === 0 ? 0 : clamp(10 - Math.max(0, fillerPer100 - 0.5) * 2.5, 0, 10);
        const avgPauses = questionCount > 0 ? pausesTotal / questionCount : 0;
        const pauseScore = clamp(10 - avgPauses * 1.5, 0, 10);
        const score = ((fillerScore + pauseScore) / 20) * 40;
        const weakest = fillerScore <= pauseScore ? 'filler' : 'pause';
        return {
          fillerScore, pauseScore, score, fillerCount, fillerPer100,
          pausesTotal, avgPauses, totalChars, questionCount, weakest,
          missing: ['eyeContact', 'pace', 'videoQuality'],
        };
      }

      function tierFor(total) {
        if (total >= 85) return 'strong';
        if (total >= 70) return 'qualified';
        if (total >= 55) return 'edge';
        return 'fail';
      }

      function primaryDimOf(stage) {
        const ratios = {
          structure: stage.structure / 20,
          detail: stage.detail / 15,
          tolerance: stage.tolerance / 15,
          consistency: stage.consistency / 10,
        };
        let primary = 'structure';
        let min = Infinity;
        for (const key of Object.keys(ratios)) {
          if (ratios[key] < min) {
            min = ratios[key];
            primary = key;
          }
        }
        return primary;
      }

      function buildReport(attempt) {
        const stageResults = attempt.stages.map((stage) => analyzeStage(stage, attempt.resume));
        const contentRaw = stageResults.reduce((s, r) => s + r.earned, 0);
        const contentMax = stageResults.reduce((s, r) => s + r.weight, 0) || 60;
        const total = Math.round((contentRaw / contentMax) * 100);
        const performance = computePerformance(attempt);
        const tier = tierFor(total);
        const dims = {
          structure: avg(stageResults.map((r) => (r.structure / 20) * 100)),
          detail: avg(stageResults.map((r) => (r.detail / 15) * 100)),
          tolerance: avg(stageResults.map((r) => (r.tolerance / 15) * 100)),
          consistency: avg(stageResults.map((r) => (r.consistency / 10) * 100)),
          expression: (performance.score / 40) * 100,
        };
        const byLost = stageResults.slice().sort((a, b) => b.lost - a.lost);
        const contentWeaknesses = byLost.slice(0, 2).map((r) => {
          const primaryDim = primaryDimOf(r);
          return {
            kind: 'stage',
            id: r.id,
            lost: r.lost,
            primaryDim,
            adviceKey: 'advice.' + primaryDim,
            weight: r.weight,
            earned: r.earned,
            dims: {
              structure: r.structure,
              detail: r.detail,
              tolerance: r.tolerance,
              consistency: r.consistency,
            },
          };
        });
        const performanceWeakness = {
          kind: 'performance',
          id: performance.weakest,
          lost: 40 - performance.score,
          primaryDim: performance.weakest,
          adviceKey: 'advice.' + performance.weakest,
          dims: { filler: performance.fillerScore, pause: performance.pauseScore },
          score: performance.score,
        };
        // v0.1 scores content only, so the expression observation is listed
        // last, never outranks a scored content weakness, and is omitted when
        // there was no filler or input pause to observe.
        const weaknesses = [...contentWeaknesses];
        const hasObservation = performance.fillerCount > 0
          || performance.pausesTotal > 0
          || performance.score < 39.999;
        if (hasObservation) weaknesses.push(performanceWeakness);
        const primaryAdviceKey = contentWeaknesses.length > 0 && contentWeaknesses[0].lost >= 0.05
          ? contentWeaknesses[0].adviceKey
          : 'report.primaryFallback';

        const orderedStageIds = [];
        for (const w of weaknesses) {
          if (w.kind === 'stage' && !orderedStageIds.includes(w.id)) orderedStageIds.push(w.id);
        }
        for (const r of byLost) {
          if (!orderedStageIds.includes(r.id)) orderedStageIds.push(r.id);
        }
        const projectSnippet = resumeProjectSnippet(attempt.resume);
        const nextQuestions = [];
        const addNext = (key, vars) => {
          if (nextQuestions.some((n) => n.key === key)) return;
          nextQuestions.push({ key, vars: vars || {} });
        };
        for (const id of orderedStageIds.slice(0, 3)) {
          if (id === 'project') {
            if (projectSnippet) addNext('q.next.project', { project: projectSnippet });
            else addNext('q.next.projectGeneric');
          } else {
            addNext('q.next.' + id);
          }
        }
        if (projectSnippet) addNext('q.next.project', { project: projectSnippet });
        for (const r of byLost) {
          if (nextQuestions.length >= 3) break;
          if (r.id === 'project') {
            if (projectSnippet) addNext('q.next.project', { project: projectSnippet });
          } else {
            addNext('q.next.' + r.id);
          }
        }

        return {
          total,
          contentRaw,
          contentMax,
          performance,
          tier,
          stages: stageResults,
          dims,
          weaknesses,
          primaryAdviceKey,
          nextQuestions: nextQuestions.slice(0, 3),
        };
      }

      function parseResumeText(raw) {
        const text = String(raw == null ? '' : raw).replace(/\r\n?/g, '\n');
        const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
        const out = emptyResume();
        out.rawText = text.trim();
        const nameMatch = text.match(/(?:姓名|名字)\s*[:：]?\s*([^\s，,。|]{2,12})/);
        if (nameMatch) out.name = nameMatch[1].trim();
        const roleMatch = text.match(/(?:求职意向|应聘岗位|目标岗位|意向岗位|期望岗位)\s*[:：]?\s*([^\n]{2,30})/);
        if (roleMatch) out.targetRole = roleMatch[1].trim();

        const buckets = { education: [], projects: [], internships: [], skills: [] };
        let current = null;
        for (const line of lines) {
          let matched = null;
          for (const heading of SECTION_HEADINGS) {
            if (heading.re.test(line)) {
              matched = heading;
              break;
            }
          }
          if (matched) {
            current = matched.key;
            const rest = line.replace(matched.re, '').replace(/^[:：\s]+/, '').trim();
            if (rest) buckets[current].push(rest);
            continue;
          }
          if (IGNORED_HEADING.test(line)) {
            current = null;
            continue;
          }
          if (current) buckets[current].push(line);
        }
        out.education = buckets.education.join('\n').trim();
        out.projects = buckets.projects.join('\n').trim();
        out.internships = buckets.internships.join('\n').trim();
        out.skills = buckets.skills.join('\n').trim();

        if (!out.education) {
          out.education = lines.filter((l) => /大学|学院|学校|本科|硕士|博士|专业|GPA/.test(l)).slice(0, 4).join('\n');
        }
        if (!out.projects) {
          out.projects = lines.filter((l) => /项目|系统|平台|课题|竞赛/.test(l) && !/项目经历|项目经验/.test(l)).slice(0, 6).join('\n');
        }
        if (!out.internships) {
          out.internships = lines.filter((l) => /实习|公司|有限公司|岗位/.test(l)).slice(0, 5).join('\n');
        }
        if (!out.skills) {
          out.skills = lines.filter((l) => /技能|熟练|掌握|工具|软件|Excel|Python|SQL|CAD|英语|证书/i.test(l)).slice(0, 4).join('\n');
        }
        if (!out.name) {
          const first = lines.find((l) => !SECTION_HEADINGS.some((heading) => heading.re.test(l)) && !IGNORED_HEADING.test(l));
          const m = first ? first.match(/^([\u4e00-\u9fa5·]{2,4})(?:\s|$|[，,|])/) : null;
          if (m) out.name = m[1];
        }
        return cleanResume(out);
      }

      function decodeXml(text) {
        return String(text || '')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&apos;/g, "'")
          .replace(/&amp;/g, '&');
      }

      async function extractDocxText(arrayBuffer) {
        const bytes = new Uint8Array(arrayBuffer);
        const view = new DataView(arrayBuffer);
        if (bytes.length < 22) throw new Error('docx-empty');
        let eocd = -1;
        const stop = Math.max(0, bytes.length - 65557);
        for (let i = bytes.length - 22; i >= stop; i -= 1) {
          if (view.getUint32(i, true) === 0x06054b50) {
            eocd = i;
            break;
          }
        }
        if (eocd < 0) throw new Error('docx-not-zip');
        const count = view.getUint16(eocd + 10, true);
        let offset = view.getUint32(eocd + 16, true);
        let target = null;
        for (let n = 0; n < count; n += 1) {
          if (view.getUint32(offset, true) !== 0x02014b50) throw new Error('docx-bad-directory');
          const method = view.getUint16(offset + 10, true);
          const compressedSize = view.getUint32(offset + 20, true);
          const nameLen = view.getUint16(offset + 28, true);
          const extraLen = view.getUint16(offset + 30, true);
          const commentLen = view.getUint16(offset + 32, true);
          const localOffset = view.getUint32(offset + 42, true);
          const name = new TextDecoder('utf-8').decode(bytes.subarray(offset + 46, offset + 46 + nameLen));
          if (name === 'word/document.xml') {
            const localNameLen = view.getUint16(localOffset + 26, true);
            const localExtraLen = view.getUint16(localOffset + 28, true);
            const dataStart = localOffset + 30 + localNameLen + localExtraLen;
            const data = bytes.subarray(dataStart, dataStart + compressedSize);
            if (method === 0) {
              target = data;
            } else if (method === 8) {
              const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
              target = new Uint8Array(await new Response(stream).arrayBuffer());
            } else {
              throw new Error('docx-bad-compression');
            }
            break;
          }
          offset += 46 + nameLen + extraLen + commentLen;
        }
        if (!target) throw new Error('docx-no-document');
        const xml = new TextDecoder('utf-8').decode(target);
        const paragraphs = [];
        const pRe = /<w:p(?: [^>]*)?>([\s\S]*?)<\/w:p>/g;
        let p;
        while ((p = pRe.exec(xml)) !== null) {
          const texts = [];
          const tRe = /<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g;
          let t;
          while ((t = tRe.exec(p[1])) !== null) texts.push(decodeXml(t[1]));
          const line = texts.join('').trim();
          if (line) paragraphs.push(line);
        }
        return paragraphs.join('\n');
      }

      function isAttempt(value) {
        return !!(value && typeof value === 'object'
          && typeof value.id === 'string'
          && Array.isArray(value.stages)
          && value.stages.length === SEGMENTS.length
          && value.stages.every((stage) => stage && typeof stage.id === 'string' && Array.isArray(stage.answers))
          && value.resume && typeof value.resume === 'object');
      }

      return {
        SEGMENTS, TRIGGER_KEYS, emptyResume, cleanResume, hasResume, resumeExtras, resumeKeywords,
        resumeProjectSnippet, findTerms, analyzeAnswer, consistencyFor, analyzeStage, pickFollowUp,
        createAttempt, appendAnswer, finishStep, ruleAdvance, recordAnswer,
        computePerformance, tierFor, primaryDimOf, buildReport,
        parseResumeText, extractDocxText, isAttempt, countChars, clamp, round1, avg,
      };
    })();
    // ===== MIANJING ENGINE END =====

    const {
      emptyResume, cleanResume, parseResumeText, extractDocxText, isAttempt,
      createAttempt, appendAnswer, finishStep, ruleAdvance, recordAnswer, buildReport, hasResume, countChars,
    } = ENGINE;

    const SAMPLE_RESUME_TEXT = [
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

    // Keep all copy in one place so both the Host locale service and the
    // rendered labels follow the active DSH language.
    // ===== MIANJING I18N START =====
    const ZH = {
      'brand.title': '面镜',
      'brand.subtitle': 'AI 面试陪练',
      'brand.tagline': '把「AI 面为什么挂」变成「这次挂在哪、下次怎么改」。',
      'nav.practice': '练习',
      'nav.history': '记录',
      'nav.about': '说明',
      'common.back': '返回',
      'common.backHome': '返回首页',
      'common.cancel': '取消',
      'common.delete': '删除',
      'common.confirm': '确认',
      'mode.text': 'v0.1 文本模式',
      'home.eyebrow': 'AI 面试陪练 · 文本模拟面试',
      'home.titleA': '把「AI 面为什么挂」变成',
      'home.titleB': '「这次挂在哪、下次怎么改」。',
      'home.lead': '上传或粘贴简历，完成一场五段式文字模拟面试。AI 面试官会根据你的回答继续追问；结束后只给你三条短板和一条马上能改的建议。',
      'home.start': '开始一次练习',
      'home.continue': '继续上次练习',
      'home.restart': '重新开始',
      'home.aboutLink': '评分怎么算？',
      'home.continueNote': '上次停在「{stage}」，已答 {count} 题。',
      'home.visual.step1': '简历结构化',
      'home.visual.step2': '五段式追问',
      'home.visual.step3': '诊断报告',
      'home.visual.caption': '这一场，到底挂在哪？',
      'home.principles.title': '三件只在这里做的事',
      'home.principle1.title': '追问是灵魂',
      'home.principle1.body': 'AI 面试官会结合简历与当前回答，选择真正值得深挖的一层继续追问，每段最多两层；模型不可用时回退规则追问。',
      'home.principle2.title': '评分双轨',
      'home.principle2.body': '内容层回答“说了什么”，表达观察回答“怎么说的”。当前 v0.1 只计入内容层，缺失指标不记 0 分。',
      'home.principle3.title': '只改一件事',
      'home.principle3.body': '报告不罗列所有问题，只给两条内容短板（有信号时再附一条表达观察）和一条下次就能执行的建议。',
      'home.stats.count': '已完成练习',
      'home.stats.last': '最近得分',
      'home.stats.best': '最好成绩',
      'home.recent.title': '最近的练习',
      'home.recent.all': '全部记录',
      'home.recent.empty': '还没有练习记录。准备好后，从上面的按钮开始。',
      'home.privacy': '练习记录只保存在这台设备的浏览器里；生成追问时会把简历相关片段和本段对话发送给你在 DSH 中配置的模型服务，不会上传原始文件。',
      'home.noCamera': 'v0.1 不采集摄像头或麦克风。',
      'setup.step': '第 1 步 / 共 3 步',
      'setup.title': '准备你的面试材料',
      'setup.subtitle': '上传或粘贴简历，核对解析出的结构化字段。解析失败也不会阻断流程，可以直接手动填写或留空开始。',
      'setup.upload.title': '上传或粘贴简历',
      'setup.upload.hint': '选择文件或把文字粘贴到下面。结构化字段越准，追问越具体。',
      'setup.upload.file': '选择简历文件',
      'setup.upload.accept': '支持 TXT / MD / DOCX；PDF 暂不支持本地解析，可复制文字粘贴。',
      'setup.upload.placeholder': '把简历文字粘贴到这里…',
      'setup.upload.parse': '解析为结构化信息',
      'setup.upload.example': '填入示例',
      'setup.upload.clear': '清空',
      'setup.upload.parsing': '正在解析…',
      'setup.upload.parsed': '已读取 {chars} 字，填入 {fields} 个字段。请核对右侧内容。',
      'setup.upload.empty': '没有读到文字。请直接粘贴简历内容，或在右侧手动填写。',
      'setup.upload.tooLarge': '文件超过 2MB，请精简后再试。',
      'setup.upload.docxError.docx-empty': 'DOCX 文件为空或已损坏。',
      'setup.upload.docxError.docx-not-zip': '不是有效的 DOCX 压缩包。',
      'setup.upload.docxError.docx-bad-directory': 'DOCX 目录结构异常。',
      'setup.upload.docxError.docx-bad-compression': 'DOCX 使用了不支持的压缩方式。',
      'setup.upload.docxError.docx-no-document': 'DOCX 中没有找到正文。',
      'setup.upload.pdf': 'PDF 本地解析在 v0.1 暂不可用。请复制 PDF 里的文字粘贴到输入框；解析失败不会阻断流程。',
      'setup.upload.docx': '已读取 DOCX 文档。',
      'setup.upload.failed': '文件读取失败：{error}',
      'setup.fields.title': '结构化信息',
      'setup.fields.hint': '每一项都可以手动修改。没有简历时也可以留空，直接开始。',
      'setup.fields.name': '姓名',
      'setup.fields.role': '目标岗位',
      'setup.fields.education': '教育背景',
      'setup.fields.projects': '项目经历',
      'setup.fields.internships': '实习 / 工作经历',
      'setup.fields.skills': '技能清单',
      'setup.fields.placeholder.name': '例如：林夏',
      'setup.fields.placeholder.role': '例如：医疗器械技术支持工程师',
      'setup.fields.placeholder.education': '学校、专业、学历、毕业时间',
      'setup.fields.placeholder.projects': '项目名称、你负责的部分、时间、结果',
      'setup.fields.placeholder.internships': '公司、岗位、你具体做了什么',
      'setup.fields.placeholder.skills': '工具、技术、证书、语言等',
      'setup.start': '开始模拟面试',
      'setup.startNoResume': '没有填写简历也能开始，但追问会少一些简历线索。',
      'setup.exampleNotice': '已填入一份虚构示例简历，可直接修改或开始。',
      'setup.note': '题目与评分规则针对中文面试；追问由 DSH 默认模型生成，失败时回退到规则追问。',
      'setup.confirmReplace': '解析会覆盖当前已填写的结构化字段。要继续吗？',
      'setup.confirmExample': '填入示例会覆盖当前内容。要继续吗？',
      'setup.confirmClear': '清空后无法恢复。确定清空吗？',
      'setup.confirmReplaceAction': '覆盖并解析',
      'setup.confirmExampleAction': '覆盖并填入',
      'setup.confirmClearAction': '确认清空',
      'setup.confirmRestart': '开始后将替换上一次未完成的练习。要继续吗？',
      'setup.confirmRestartAction': '替换并开始',
      'setup.privacy': '不采集摄像头或麦克风；练习记录只保存在本机浏览器；生成追问会把简历片段与本段对话发送给 DSH 配置的模型服务。',
      'interview.title': '模拟面试',
      'interview.interviewer': 'AI 面试官',
      'interview.languageNote': '中文问答 · AI 追问',
      'interview.status.waiting': '等待你的回答',
      'interview.status.typing': '正在听你说',
      'interview.status.thinking': '正在思考下一问',
      'interview.topic': '当前话题 · {stage}',
      'interview.followup': '追问',
      'interview.sessionTimer': '本场用时',
      'interview.questionTimer': '本题计时',
      'interview.exit': '保存并退出',
      'interview.exitDone': '进度已保存，可从首页继续。',
      'interview.answerLabel': '你的回答',
      'interview.answerPlaceholder': '像真实面试一样，完整说出你的回答…（Ctrl + Enter 提交）',
      'interview.submit': '提交回答',
      'interview.thinking': '思考中…',
      'interview.thinkingHint': '面试官正在结合你的回答思考下一问，请稍等。',
      'interview.llmFallback': 'AI 追问暂不可用，已按规则继续。',
      'interview.chars': '{n} 字',
      'interview.questionNo': '第 {n} 问',
      'interview.submitHint': '提交后进入下一问。面试过程中不显示分数或剩余题数。',
      'interview.emptyError': '请先写下你的回答。',
      'interview.answered': '已答 {n} 题',
      'q.intro': '请做一段自我介绍。',
      'q.project': '根据你的简历和刚才的自我介绍，说说你的项目或实习经历，你具体承担了什么？',
      'q.projectNoResume': '说说你的项目或实习经历，你具体承担了什么？',
      'q.depth': '这部分具体是怎么实现的？遇到过什么困难，又是怎么克服的？',
      'q.setback': '有没有很努力但没有取得理想结果的经历？你是怎么看的？',
      'q.hobby': '平时有什么爱好？它带给你什么，对工作有什么帮助？',
      'q.short': '能再具体说说吗？比如当时具体发生了什么。',
      'q.role': '这一步具体是你执行的，还是团队一起做的？',
      'q.quantify': '从多少提升到多少？用什么方式测的？',
      'q.difficulty': '具体卡在哪一步？试过哪些没起作用的办法？',
      'q.jargon': '「{term}」具体指什么？能用一个例子解释吗？',
      'q.vague': '能举一个具体例子吗？你当时做了哪几个动作？',
      'q.vagueRepeat': '我们换个角度：举一个最近的具体例子。',
      'q.inconsistency': '简历上写的是「{evidence}」，你刚才说的是「{claim}」，哪个更准确？',
      'q.next.intro': '如果能用一句话说服我，为什么这个岗位应该选你？',
      'q.next.project': '简历里提到的「{project}」，如果只讲你自己独立完成的部分，你会怎么讲？',
      'q.next.projectGeneric': '如果只讲你自己独立完成的那一部分，你会怎么讲？',
      'q.next.depth': '你刚才提到的方案，如果重来一次，你会先改哪一步？为什么？',
      'q.next.setback': '那次结果不理想，如果明天再遇到同样的情况，你会做哪一件不同的事？',
      'q.next.hobby': '这个爱好里，哪一次让你明显感到自己进步了？你是怎么练的？',
      'report.step': '第 3 步 / 共 3 步',
      'report.title': '诊断报告',
      'report.mode': 'v0.1 文本模式 · AI 追问（失败时规则兜底） · 未采集音视频，表现层不计分',
      'report.scoreLabel': '本场总分',
      'report.scoreUnit': '分',
      'report.contentFormula': '内容层 {raw} / {max}，按 100 分制折算',
      'report.deltaFirst': '第一次练习，先和自己比。',
      'report.deltaUp': '较上次 {delta} 分',
      'report.deltaDown': '较上次 {delta} 分',
      'report.deltaFlat': '与上次持平',
      'report.primaryLabel': '下次先改这一件事',
      'report.primaryFallback': '保持现在的结构，把每条回答再补一个可验证的结果。',
      'report.weak.title': '短板环节',
      'report.weak.subtitle': '最多三条：内容层失分最多的两段，加上表达观察（有填充词或输入停顿时）。',
      'report.weak.lost': '失分 {n}',
      'report.weak.keep': '保持',
      'report.weak.performanceScore': '观察得分 {score}/40',
      'report.weak.performanceTitle': '表达观察（不计分）',
      'report.weak.contentDims': '结构 {structure}/20 · 细节 {detail}/15 · 追问 {tolerance}/15 · 一致性 {consistency}/10',
      'report.weak.performanceDims': '填充词 {filler}/10 · 输入停顿 {pause}/10',
      'report.weak.performanceTag': '表达观察 · 不计分',
      'report.weak.performanceNote': '仅统计文字可测项：填充词与输入停顿（两次输入间隔超过 3 秒）；眼神、语速、画面质量待 v0.5 接入。',
      'report.weak.adviceLabel': '怎么改',
      'report.radar.title': '四维雷达图',
      'report.radar.note': '表达观察不计入 v0.1 总分；它是后续表现层评分的文字代理指标（填充词与输入停顿）。',
      'report.radar.structure': '内容结构',
      'report.radar.detail': '细节密度',
      'report.radar.tolerance': '追问承受度',
      'report.radar.expression': '表达观察',
      'report.breakdown.title': '分数构成',
      'report.breakdown.structure': '结构完整性',
      'report.breakdown.detail': '细节密度',
      'report.breakdown.tolerance': '追问承受度',
      'report.breakdown.expression': '表达观察（不计分）',
      'report.breakdown.consistency': '简历一致性均值',
      'report.breakdown.note': '结构、细节、追问、一致性合成内容层 60 分，再折算为 100 分制总分。',
      'report.replay.title': '逐题回放',
      'report.replay.note': 'v0.1 为文本模式，记录文字与作答耗时，暂无录像可跳转。',
      'report.replay.base': '主问题',
      'report.replay.followup': '追问',
      'report.replay.duration': '作答耗时 {time}',
      'report.replay.pauses': '输入停顿 {n} 次',
      'report.replay.chars': '{n} 字',
      'report.replay.stageScore': '{earned} / {weight} 分',
      'report.replay.followups': '追问 {n} 层',
      'report.replay.empty': '没有记录到回答。',
      'report.flags.short': '回答偏短',
      'report.flags.pause': '输入停顿超过 3 秒',
      'report.flags.vague': '空泛',
      'report.flags.offTopic': '偏题风险',
      'report.flags.unquantified': '缺少数值证据',
      'report.flags.nonChinese': '非中文回答（评分规则针对中文）',
      'report.next.title': '下一场可以优先准备',
      'report.next.note': '按本场短板与简历规则生成，供下次练习前准备；不是预测。',
      'report.actions.again': '再练一次',
      'report.actions.exportMd': '导出 Markdown',
      'report.actions.exportHtml': '导出可打印 HTML',
      'report.actions.home': '返回首页',
      'report.saved': '报告已保存到本机记录。',
      'report.notSaved': '本次报告未能写入本机存储，请先导出保留。',
      'report.noResume': '本次未提供简历，简历一致性按中性分处理。',
      'report.footer': '分数是纵向进步指标，不是通过率预测。同一个 70 分，在不同公司含义不同。',
      'report.performance.filler': '填充词',
      'report.performance.pause': '输入停顿',
      'report.performance.fillerValue': '{n} 处 · 每百字 {per100} 处',
      'report.performance.pauseValue': '{n} 次 · 平均每题 {avg} 次',
      'report.conclusionNoGap': '本场 {score} 分，处在「{tier}」。本轮未发现明显内容短板；保持现在的结构，下一场再补一个更具体的结果。',
      'tier.strong': '稳',
      'tier.qualified': '合格',
      'tier.edge': '边缘',
      'tier.fail': '不合格',
      'tier.strong.meaning': '本轮内容证据充分，追问下还能补充具体动作与结果；可以作为继续投递的参考，但它只是纵向进步指标。',
      'tier.qualified.meaning': '能完整回答，但细节或追问深度还有缺口；先把最短板补一轮，再决定是否投递。',
      'tier.edge.meaning': '结构和细节都有明显缺口；先按报告补内容，再回到面试里验证一次。',
      'tier.fail.meaning': '内容层证据不足；先把首答和追问补完整，再评估自己的进步。',
      'report.conclusion': '本场 {score} 分，处在「{tier}」。最该先补的是「{stage}」，{dim}只有 {scorePart}。',
      'dim.structure': '结构完整性',
      'dim.detail': '细节密度',
      'dim.tolerance': '追问承受度',
      'dim.consistency': '简历一致性',
      'dim.filler': '填充词',
      'dim.pause': '输入停顿',
      'advice.structure': '下次回答先用「结论—背景—行动—结果」四句话搭骨架，再补充细节。',
      'advice.detail': '下次每个结论后面都补一个具体数字、一个具体动作或一个可验证的结果。',
      'advice.tolerance': '被追问时不要重复原话：补充新的动作、数字或结果，再收束。',
      'advice.consistency': '对照简历，把「我做的」和「团队做的」分开说清楚，避免全程用“我们”。',
      'advice.filler': '下次练习刻意把「嗯、那个、就是」换成一秒停顿，再继续说。',
      'advice.pause': '下次作答前先用 10 秒列 2–3 个关键词，再一口气写完，减少超过 3 秒的输入停顿。',
      'segment.intro': '自我介绍',
      'segment.project': '项目 / 实习',
      'segment.depth': '实现与困难',
      'segment.setback': '挫折归因',
      'segment.hobby': '爱好迁移',
      'history.title': '练习记录',
      'history.subtitle': '只保存在这台设备的浏览器里，不上传。删除后不可恢复。',
      'history.empty.title': '还没有记录',
      'history.empty.body': '完成一次完整练习后，报告会出现在这里。',
      'history.start': '开始一次练习',
      'history.attempt': '第 {n} 次',
      'history.role': '目标：{role}',
      'history.noRole': '未填写目标岗位',
      'history.open': '查看报告',
      'history.delete': '删除',
      'history.confirmDelete': '确认删除？',
      'history.cancel': '取消',
      'history.clearAll': '清空全部记录',
      'history.clearConfirm': '再点一次确认清空',
      'history.score': '{score} 分',
      'history.delta': '较上次 {delta} 分',
      'about.title': '评分与使用说明',
      'about.lead': '面镜给的不是“你不行”，而是“这一场挂在哪、下次怎么改”。下面说明当前版本怎么打分、哪些还不计分、数据放在哪里。',
      'about.principle.title': '三条设计原则',
      'about.p1.title': '追问是灵魂',
      'about.p1.body': '主流程是五段式，但真正决定分数的是被追问到第二层时还能不能站住。追问由 DSH 当前默认模型根据本段对话生成；模型不可用时回退规则追问。',
      'about.p2.title': '评分必须双轨',
      'about.p2.body': '内容层看“说了什么”，表现层看“怎么说”。v0.1 先把内容层跑通；v0.5 再接入摄像头、录音与回放。',
      'about.p3.title': '一次只改一件事',
      'about.p3.body': '报告只保留最多三条短板与一条首要建议。用户一次只能改一件事，列表太长反而不会行动。',
      'about.score.title': '当前版本怎么算分',
      'about.score.body': 'v0.1 总分 = 内容层得分 ÷ 60 × 100，四舍五入取整。内容层按五段分配：自我介绍 15、项目 / 实习 15、实现与困难 15、挫折归因 10、爱好迁移 5。',
      'about.score.dims': '每段内部按四个维度打分：结构完整性 20、细节密度 15、追问承受度 15、简历一致性 10，再合成该段得分。',
      'about.score.performance': '表达观察只统计文字可测的填充词与输入停顿（两次输入间隔超过 3 秒），作为辅助参考，不计入 v0.1 总分。眼神接触、语速、画面质量在 v0.5 接入。',
      'about.score.ties': '缺失项不记 0 分：没有简历时，一致性按中性分处理；没有追问时，追问承受度按有限证据处理。',
      'about.tier.title': '分档含义',
      'about.tier.strong': '85–100 · 稳：本轮内容证据充分，可以作为继续投递的参考；它不是通过率判断。',
      'about.tier.qualified': '70–84 · 合格：能完整回答但细节或追问深度有缺口；先补最短板，再决定是否投递。',
      'about.tier.edge': '55–69 · 边缘：结构和细节有明显缺口；先补内容，再回到面试里验证。',
      'about.tier.fail': '0–54 · 不合格：内容层证据不足；先补首答和追问，再评估进步。',
      'about.red.title': '边界与隐私',
      'about.red.1': '不做实时提词，不提供标准答案题库，不承诺通过率。',
      'about.red.2': '不自动采集摄像头或麦克风；只在你选择文件后于本机读取，不上传原始文件。生成追问时会将简历片段与本段对话发送给 DSH 默认模型服务。',
      'about.red.3': '练习记录只保存在浏览器 localStorage；清除浏览器数据会丢失记录。',
      'about.red.4': '分数是纵向进步指标，不是通过率预测；岗位基准线放到后续版本。',
      'about.version.title': '版本说明',
      'about.version.body': '当前为 v0.1 文本模式：简历解析（TXT / MD / DOCX 可用，PDF 需手动粘贴）、五段式文字问答、由 DSH 默认模型生成的追问（失败时回退规则追问）、诊断报告与本地历史。摄像头、录音录像、表现层评分与回放属于 v0.5。',
      'toast.saved': '已保存到本机。',
      'toast.storageError': '本地存储不可用，本次记录可能无法保留。',
      'report.export.mdTitle': '面镜 · 诊断报告',
      'report.export.generated': '生成时间：{time}',
      'report.export.target': '目标岗位：{role}',
      'report.export.unknownRole': '未填写',
      'report.export.score': '总分',
      'report.export.weak': '短板环节',
      'report.export.radar': '四维雷达图',
      'report.export.replay': '逐题回放',
      'report.export.next': '下一场可以优先准备',
      'report.export.printHint': '在浏览器中打开后按 Ctrl / Cmd + P，可保存为 PDF。',
    };

    const EN = {
      ...ZH,
      'brand.title': 'Mianjing',
      'brand.subtitle': 'AI interview coach',
      'brand.tagline': 'Turn “why did the AI interview fail?” into “where did this one fail, and what to change next?”',
      'nav.practice': 'Practice',
      'nav.history': 'History',
      'nav.about': 'About',
      'common.back': 'Back',
      'common.backHome': 'Back to home',
      'common.cancel': 'Cancel',
      'common.delete': 'Delete',
      'common.confirm': 'Confirm',
      'mode.text': 'v0.1 text mode',
      'home.eyebrow': 'AI INTERVIEW COACH · TEXT MOCK INTERVIEW',
      'home.titleA': 'Turn “why did the AI interview fail?” into',
      'home.titleB': '“where did this one fail, and what to change next?”',
      'home.lead': 'Add or paste a resume, then run a five-stage Chinese-language text mock interview. The AI interviewer follows up on what you said. The report gives at most three weaknesses and one change you can make next time.',
      'home.start': 'Start a practice session',
      'home.continue': 'Continue last session',
      'home.restart': 'Start over',
      'home.aboutLink': 'How is the score calculated?',
      'home.continueNote': 'Last paused at “{stage}” after {count} answers.',
      'home.visual.step1': 'Structured resume',
      'home.visual.step2': 'Five-stage follow-ups',
      'home.visual.step3': 'Diagnostic report',
      'home.visual.caption': 'Where did this interview fail?',
      'home.principles.title': 'Three things that happen only here',
      'home.principle1.title': 'Follow-ups are the core',
      'home.principle1.body': 'The AI interviewer reads your resume and current answer, then probes the one detail worth going deeper on, at most twice per stage. If the model is unavailable, rule-based follow-ups take over.',
      'home.principle2.title': 'Two scoring tracks',
      'home.principle2.body': 'The content track judges what you said; the expression observation looks at how you said it. v0.1 counts content only, and missing evidence is never scored as zero.',
      'home.principle3.title': 'Change one thing',
      'home.principle3.body': 'The report lists two content weaknesses, an expression observation when there was a signal, and one action you can take next time. It does not dump every problem on you.',
      'home.stats.count': 'Completed sessions',
      'home.stats.last': 'Latest score',
      'home.stats.best': 'Best score',
      'home.recent.title': 'Recent sessions',
      'home.recent.all': 'All history',
      'home.recent.empty': 'No sessions yet. When you are ready, start from the button above.',
      'home.privacy': 'Practice history stays in this browser. To generate follow-ups, resume excerpts and the current stage transcript are sent to the model service configured in DSH; raw files are never uploaded.',
      'home.noCamera': 'v0.1 does not use your camera or microphone.',
      'setup.step': 'Step 1 of 3',
      'setup.title': 'Prepare your interview material',
      'setup.subtitle': 'Add or paste a resume and check the structured fields. A failed parse never blocks you: edit the fields yourself or start without a resume.',
      'setup.upload.title': 'Add or paste a resume',
      'setup.upload.hint': 'Choose a file or paste text below. Better structured fields lead to more specific follow-ups.',
      'setup.upload.file': 'Choose resume file',
      'setup.upload.accept': 'TXT / MD / DOCX are supported. PDF is not parsed locally; copy its text and paste it here.',
      'setup.upload.placeholder': 'Paste your resume text here…',
      'setup.upload.parse': 'Parse into structured fields',
      'setup.upload.example': 'Fill sample',
      'setup.upload.clear': 'Clear',
      'setup.upload.parsing': 'Parsing…',
      'setup.upload.parsed': 'Read {chars} characters and filled {fields} fields. Check the fields on the right.',
      'setup.upload.empty': 'No text was found. Paste the resume content here or fill the fields on the right.',
      'setup.upload.tooLarge': 'The file is larger than 2MB. Trim it and try again.',
      'setup.upload.docxError.docx-empty': 'The DOCX file is empty or damaged.',
      'setup.upload.docxError.docx-not-zip': 'This is not a valid DOCX archive.',
      'setup.upload.docxError.docx-bad-directory': 'The DOCX directory structure is invalid.',
      'setup.upload.docxError.docx-bad-compression': 'The DOCX uses an unsupported compression method.',
      'setup.upload.docxError.docx-no-document': 'The DOCX has no document body.',
      'setup.upload.pdf': 'Local PDF parsing is not available in v0.1. Copy the text from the PDF and paste it here; a failed parse never blocks the flow.',
      'setup.upload.docx': 'DOCX document read.',
      'setup.upload.failed': 'Could not read the file: {error}',
      'setup.fields.title': 'Structured information',
      'setup.fields.hint': 'Every field is editable. You can also leave them empty and start without a resume.',
      'setup.fields.name': 'Name',
      'setup.fields.role': 'Target role',
      'setup.fields.education': 'Education',
      'setup.fields.projects': 'Projects',
      'setup.fields.internships': 'Internships / work',
      'setup.fields.skills': 'Skills',
      'setup.fields.placeholder.name': 'e.g. Lin Xia',
      'setup.fields.placeholder.role': 'e.g. Medical device support engineer',
      'setup.fields.placeholder.education': 'School, major, degree, graduation year',
      'setup.fields.placeholder.projects': 'Project, your part, dates, results',
      'setup.fields.placeholder.internships': 'Company, role, what you actually did',
      'setup.fields.placeholder.skills': 'Tools, technologies, certificates, languages',
      'setup.start': 'Start mock interview',
      'setup.startNoResume': 'You can start without a resume, but follow-ups will have fewer resume clues.',
      'setup.exampleNotice': 'A fictional sample resume was filled in. Edit it or start.',
      'setup.note': 'Questions and scoring target Chinese-language interviews; questions stay in Chinese when the interface is in English. Follow-ups use the DSH default model and fall back to rules when it is unavailable.',
      'setup.confirmReplace': 'Parsing will replace the structured fields you already filled in. Continue?',
      'setup.confirmExample': 'Filling the sample will replace the current content. Continue?',
      'setup.confirmClear': 'Clearing cannot be undone. Continue?',
      'setup.confirmReplaceAction': 'Replace and parse',
      'setup.confirmExampleAction': 'Replace with sample',
      'setup.confirmClearAction': 'Clear',
      'setup.confirmRestart': 'Starting will replace your unfinished practice session. Continue?',
      'setup.confirmRestartAction': 'Replace and start',
      'setup.privacy': 'No camera or microphone access. Practice history stays in this browser; generating follow-ups sends resume excerpts and the current stage transcript to the model configured in DSH.',
      'interview.title': 'Mock interview',
      'interview.interviewer': 'AI interviewer',
      'interview.languageNote': 'Chinese Q&A · AI follow-ups',
      'interview.status.waiting': 'Waiting for your answer',
      'interview.status.typing': 'Listening',
      'interview.status.thinking': 'Thinking about the next question',
      'interview.topic': 'Current topic · {stage}',
      'interview.followup': 'Follow-up',
      'interview.sessionTimer': 'Session time',
      'interview.questionTimer': 'Question time',
      'interview.exit': 'Save and exit',
      'interview.exitDone': 'Progress saved. Continue from the home page.',
      'interview.answerLabel': 'Your answer',
      'interview.answerPlaceholder': 'Answer fully, as in a real interview… (Ctrl + Enter to submit)',
      'interview.submit': 'Submit answer',
      'interview.thinking': 'Thinking…',
      'interview.thinkingHint': 'The interviewer is reading your answer and deciding the next question.',
      'interview.llmFallback': 'AI follow-ups are unavailable; continuing with rule-based follow-ups.',
      'interview.chars': '{n} chars',
      'interview.questionNo': 'Question {n}',
      'interview.submitHint': 'After you submit, the next question appears. Scores and remaining question counts stay hidden during the interview.',
      'interview.emptyError': 'Write an answer first.',
      'interview.answered': '{n} answered',
      'q.intro': 'Please introduce yourself.',
      'q.project': 'Based on your resume and introduction, tell me about a project or internship. What exactly did you own?',
      'q.depth': 'How did you implement that part? What difficulty did you hit, and how did you overcome it?',
      'q.setback': 'Tell me about a time you worked hard but did not get the result you wanted. How do you view it now?',
      'q.hobby': 'What do you do outside work or study? What has it given you, and how does it help your work?',
      'q.short': 'Can you make that more concrete? What exactly happened at the time?',
      'q.role': 'Was that step done by you personally, or by the team together?',
      'q.quantify': 'From what number to what number? How did you measure it?',
      'q.difficulty': 'Where exactly did you get stuck? What approaches did you try that did not work?',
      'q.jargon': 'What exactly does “{term}” mean? Can you explain it with an example?',
      'q.vague': 'Can you give one specific example? What actions did you take at the time?',
      'q.vagueRepeat': 'Let us try another angle: give me one recent, concrete example.',
      'q.inconsistency': 'Your resume says “{evidence}”, but you just said “{claim}”. Which is more accurate?',
      'q.next.intro': 'If you had one sentence to convince me, why should this role pick you?',
      'q.next.project': 'For “{project}” on your resume, how would you describe only the part you completed independently?',
      'q.next.projectGeneric': 'How would you describe only the part you completed independently?',
      'q.next.depth': 'If you could redo the solution you mentioned, which step would you change first, and why?',
      'q.next.setback': 'If the same situation happened again tomorrow, what one thing would you do differently?',
      'q.next.hobby': 'In that hobby, when did you clearly notice yourself improving, and how did you practice?',
      'report.step': 'Step 3 of 3',
      'report.title': 'Diagnostic report',
      'report.mode': 'v0.1 text mode · AI follow-ups (rule fallback) · no audio or video, expression is not scored',
      'report.scoreLabel': 'Total score',
      'report.scoreUnit': 'pts',
      'report.contentFormula': 'Content {raw} / {max}, normalized to a 100-point scale',
      'report.deltaFirst': 'First session: compare with yourself.',
      'report.deltaUp': '{delta} pts from last time',
      'report.deltaDown': '{delta} pts from last time',
      'report.deltaFlat': 'Same as last time',
      'report.primaryLabel': 'Change this first next time',
      'report.primaryFallback': 'Keep the current structure and add one verifiable result to each answer.',
      'report.weak.title': 'Weakest areas',
      'report.weak.subtitle': 'At most three: the two content stages that lost the most, plus an expression observation when fillers or input pauses were present.',
      'report.weak.lost': '−{n} pts',
      'report.weak.keep': 'Keep',
      'report.weak.performanceScore': 'Observation {score}/40',
      'report.weak.performanceTitle': 'Expression observation (not scored)',
      'report.weak.contentDims': 'Structure {structure}/20 · Detail {detail}/15 · Follow-ups {tolerance}/15 · Consistency {consistency}/10',
      'report.weak.performanceDims': 'Fillers {filler}/10 · Input pauses {pause}/10',
      'report.weak.performanceTag': 'Expression observation · not scored',
      'report.weak.performanceNote': 'Text-only signals are counted: fillers and input pauses (gaps over 3 seconds between keystrokes). Eye contact, pace, and video quality arrive in v0.5.',
      'report.weak.adviceLabel': 'What to change',
      'report.radar.title': 'Four-dimension radar',
      'report.radar.note': 'Expression is not part of the v0.1 total; it is a text proxy for the later presentation track (fillers and input pauses).',
      'report.radar.structure': 'Structure',
      'report.radar.detail': 'Detail',
      'report.radar.tolerance': 'Follow-ups',
      'report.radar.expression': 'Expression',
      'report.breakdown.title': 'Score breakdown',
      'report.breakdown.structure': 'Structural completeness',
      'report.breakdown.detail': 'Detail density',
      'report.breakdown.tolerance': 'Follow-up resilience',
      'report.breakdown.expression': 'Expression observation (not scored)',
      'report.breakdown.consistency': 'Average resume consistency',
      'report.breakdown.note': 'Structure, detail, follow-ups, and consistency form the 60-point content track, which is normalized to the 100-point total.',
      'report.replay.title': 'Question-by-question replay',
      'report.replay.note': 'v0.1 is text-only, so the record stores answers and timing. No video is available to jump to.',
      'report.replay.base': 'Main question',
      'report.replay.followup': 'Follow-up',
      'report.replay.duration': 'Time {time}',
      'report.replay.pauses': '{n} input pauses',
      'report.replay.chars': '{n} chars',
      'report.replay.stageScore': '{earned} / {weight} pts',
      'report.replay.followups': '{n} follow-ups',
      'report.replay.empty': 'No answer recorded.',
      'report.flags.short': 'Short answer',
      'report.flags.pause': 'Input pause over 3 seconds',
      'report.flags.vague': 'Vague',
      'report.flags.offTopic': 'Off-topic risk',
      'report.flags.unquantified': 'No numeric evidence',
      'report.flags.nonChinese': 'Non-Chinese answer (scoring targets Chinese)',
      'report.next.title': 'Worth preparing for next time',
      'report.next.note': 'Generated by rules from this session’s weak areas and your resume, for the next practice; not a prediction.',
      'report.actions.again': 'Practice again',
      'report.actions.exportMd': 'Export Markdown',
      'report.actions.exportHtml': 'Export printable HTML',
      'report.actions.home': 'Back to home',
      'report.saved': 'Report saved to local history.',
      'report.notSaved': 'This report could not be saved locally. Export it to keep a copy.',
      'report.noResume': 'No resume was provided; resume consistency uses a neutral score.',
      'report.footer': 'Scores are a progress indicator, not a pass-rate prediction. The same 70 means different things at different companies.',
      'report.performance.filler': 'Fillers',
      'report.performance.pause': 'Input pauses',
      'report.performance.fillerValue': '{n} total · {per100} per 100 chars',
      'report.performance.pauseValue': '{n} total · {avg} per question',
      'report.conclusionNoGap': '{score} pts, “{tier}”. No clear content gap this round; keep the current structure and add one more concrete result next time.',
      'tier.strong': 'Strong',
      'tier.qualified': 'Qualified',
      'tier.edge': 'Borderline',
      'tier.fail': 'Not ready',
      'tier.strong.meaning': 'Strong content evidence this round, with specific actions and results added under follow-ups. Use it as a reference for applying, not as a pass-rate judgment.',
      'tier.qualified.meaning': 'Complete answers, but detail or follow-up depth still has gaps. Close the weakest gap once before deciding whether to apply.',
      'tier.edge.meaning': 'Clear gaps in structure and detail. Fix the content with this report, then verify it in another interview.',
      'tier.fail.meaning': 'Insufficient content evidence. Complete the first answers and follow-ups, then re-check your progress.',
      'report.conclusion': '{score} pts, “{tier}”. The first gap to close is “{stage}”: {dim} is only {scorePart}.',
      'dim.structure': 'structural completeness',
      'dim.detail': 'detail density',
      'dim.tolerance': 'follow-up resilience',
      'dim.consistency': 'resume consistency',
      'dim.filler': 'filler words',
      'dim.pause': 'input pauses',
      'advice.structure': 'Next time, build the answer with four sentences — conclusion, background, action, result — then add detail.',
      'advice.detail': 'Next time, attach a number, a specific action, or a verifiable result to every claim.',
      'advice.tolerance': 'When probed, do not repeat yourself. Add a new action, number, or result, then close the loop.',
      'advice.consistency': 'Check your resume and clearly separate what you did from what the team did instead of saying “we” throughout.',
      'advice.filler': 'In the next practice, replace “um, that, like” with a one-second pause and then continue.',
      'advice.pause': 'Before answering, spend 10 seconds writing two or three keywords and then write the whole answer in one go to cut input pauses over three seconds.',
      'segment.intro': 'Self-introduction',
      'segment.project': 'Project / internship',
      'segment.depth': 'Implementation and difficulty',
      'segment.setback': 'Setback attribution',
      'segment.hobby': 'Hobby transfer',
      'history.title': 'Practice history',
      'history.subtitle': 'Stored only in this browser on this device. Nothing is uploaded. Deletion is permanent.',
      'history.empty.title': 'No history yet',
      'history.empty.body': 'Finish one full practice session and its report will appear here.',
      'history.start': 'Start a practice session',
      'history.attempt': 'Session {n}',
      'history.role': 'Target: {role}',
      'history.noRole': 'No target role',
      'history.open': 'View report',
      'history.delete': 'Delete',
      'history.confirmDelete': 'Delete this report?',
      'history.cancel': 'Cancel',
      'history.clearAll': 'Clear all history',
      'history.clearConfirm': 'Click again to clear everything',
      'history.score': '{score} pts',
      'history.delta': '{delta} pts vs last time',
      'about.title': 'Scoring and usage',
      'about.lead': 'Mianjing does not tell you “you are not good enough”. It shows where this interview failed and what to change next. Here is how the current version scores, what is not scored yet, and where data lives.',
      'about.principle.title': 'Three design principles',
      'about.p1.title': 'Follow-ups are the core',
      'about.p1.body': 'The main flow has five stages, but the score is decided by whether you still hold up on the second follow-up. The current DSH default model generates follow-ups from this stage’s conversation; if it is unavailable, rule-based follow-ups take over.',
      'about.p2.title': 'Two scoring tracks',
      'about.p2.body': 'The content track judges what you said; the presentation track judges how you said it. v0.1 gets content working first; v0.5 adds camera, recording, and replay.',
      'about.p3.title': 'Change one thing at a time',
      'about.p3.body': 'The report keeps at most three weaknesses and one primary action. A list that is too long does not lead to action.',
      'about.score.title': 'How the current score works',
      'about.score.body': 'v0.1 total = content score ÷ 60 × 100, rounded. The content track is split across five stages: self-introduction 15, project / internship 15, implementation and difficulty 15, setback attribution 10, hobby transfer 5.',
      'about.score.dims': 'Each stage is scored on four dimensions: structural completeness 20, detail density 15, follow-up resilience 15, resume consistency 10. They combine into the stage score.',
      'about.score.performance': 'The expression observation counts only text-visible fillers and input pauses (gaps over 3 seconds between keystrokes). It is a reference and is not part of the v0.1 total. Eye contact, pace, and video quality arrive in v0.5.',
      'about.score.ties': 'Missing evidence is never zero: without a resume, consistency uses a neutral score; without follow-ups, resilience is based on limited evidence.',
      'about.tier.title': 'Score bands',
      'about.tier.strong': '85–100 · Strong: strong content evidence this round; a reference for applying, not a pass-rate judgment.',
      'about.tier.qualified': '70–84 · Qualified: complete answers, but detail or follow-up depth still has gaps; close the weakest gap before deciding whether to apply.',
      'about.tier.edge': '55–69 · Borderline: clear gaps in structure and detail; fix content, then verify in another interview.',
      'about.tier.fail': '0–54 · Not ready: insufficient content evidence; complete first answers and follow-ups, then re-check progress.',
      'about.red.title': 'Boundaries and privacy',
      'about.red.1': 'No real-time prompting, no standard-answer bank, and no pass-rate promises.',
      'about.red.2': 'No automatic camera or microphone capture. A file is read locally only after you choose it, and the raw file is never uploaded. To generate follow-ups, resume excerpts and the current stage transcript are sent to the DSH default model service.',
      'about.red.3': 'Practice history stays in browser localStorage. Clearing browser data removes it.',
      'about.red.4': 'Scores are a progress indicator, not a pass-rate prediction. Role benchmarks arrive in a later version.',
      'about.version.title': 'Version notes',
      'about.version.body': 'v0.1 text mode: resume parsing (TXT / MD / DOCX work; paste PDF text manually), five-stage text Q&A, follow-ups generated by the DSH default model (rule fallback), diagnostic report, and local history. Camera, recording, presentation scoring, and replay belong to v0.5.',
      'toast.saved': 'Saved on this device.',
      'toast.storageError': 'Local storage is unavailable; this record may not be kept.',
      'report.export.mdTitle': 'Mianjing · Diagnostic report',
      'report.export.generated': 'Generated: {time}',
      'report.export.target': 'Target role: {role}',
      'report.export.unknownRole': 'Not provided',
      'report.export.score': 'Total score',
      'report.export.weak': 'Weakest areas',
      'report.export.radar': 'Four-dimension radar',
      'report.export.replay': 'Question-by-question replay',
      'report.export.next': 'Worth preparing for next time',
      'report.export.printHint': 'Open this file in a browser and press Ctrl / Cmd + P to save it as PDF.',
    };

    // The mock interview itself is a Chinese-language interview. Keep the
    // Chinese questions even when the surrounding interface is English, so an
    // English shell never invites answers that the Chinese scoring rules cannot
    // read. UI labels and explanations remain localized.
    for (const key of Object.keys(ZH)) {
      if (key.startsWith('q.')) EN[key] = ZH[key];
    }

    // ===== MIANJING I18N END =====

    const fillTemplate = (template, vars) => {
      let out = String(template == null ? '' : template);
      if (!vars) return out;
      for (const key of Object.keys(vars)) {
        out = out.split('{' + key + '}').join(String(vars[key]));
      }
      return out;
    };

    const CSS = `
.mjj-root {
  --mj-bg: var(--dsw-alias-bg-base, #ffffff);
  --mj-panel: var(--dsw-alias-bg-layer-1, #f7f8fa);
  --mj-panel-2: var(--dsw-alias-bg-layer-2, #f1f3f6);
  --mj-border: var(--dsw-alias-border-l1, rgba(15, 23, 42, 0.1));
  --mj-border-strong: var(--dsw-alias-border-l2, rgba(15, 23, 42, 0.18));
  --mj-text: var(--dsw-alias-label-primary, #111827);
  --mj-text-2: var(--dsw-alias-label-secondary, #4b5563);
  --mj-brand: var(--dsw-alias-brand-primary, #4d6bfe);
  --mj-on-brand: var(--dsw-alias-label-primary-foreground, var(--mj-bg, #ffffff));
  --mj-success: var(--dsw-alias-state-success-primary, #16a34a);
  --mj-warn: var(--dsw-alias-state-warn-primary, #d97706);
  --mj-danger: var(--dsw-alias-state-error-primary, #dc2626);
  box-sizing: border-box;
  position: relative;
  width: 100%;
  height: 100%;
  overflow-y: auto;
  background: var(--mj-bg);
  color: var(--mj-text);
  font-family: inherit;
  font-size: 14px;
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}
.mjj-root *,
.mjj-root *::before,
.mjj-root *::after { box-sizing: border-box; }
.mjj-root button,
.mjj-root input,
.mjj-root textarea { font-family: inherit; }
.mjj-page { width: 100%; max-width: 1120px; margin: 0 auto; padding: 26px 30px 64px; }
.mjj-page-narrow { max-width: 900px; }
.mjj-topbar { display: flex; align-items: center; gap: 14px; min-height: 40px; margin-bottom: 22px; flex-wrap: wrap; }
.mjj-brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
.mjj-brand-mark { color: var(--mj-brand); flex: none; }
.mjj-brand-name { font-size: 18px; font-weight: 600; line-height: 1.2; letter-spacing: 0.01em; }
.mjj-brand-sub { font-size: 11.5px; color: var(--mj-text-2); line-height: 1.35; }
.mjj-nav { display: flex; align-items: center; gap: 4px; margin-left: auto; padding: 3px; border: 1px solid var(--mj-border); border-radius: 999px; background: var(--mj-panel); }
.mjj-nav-btn { display: inline-flex; align-items: center; justify-content: center; min-height: 28px; padding: 0 13px; border: 0; border-radius: 999px; background: transparent; color: var(--mj-text-2); font: inherit; font-size: 12.5px; cursor: pointer; white-space: nowrap; }
.mjj-nav-btn:hover { color: var(--mj-text); }
.mjj-nav-btn.active { background: var(--mj-bg); color: var(--mj-text); font-weight: 600; box-shadow: 0 1px 4px -2px rgba(0, 0, 0, 0.25); }
.mjj-btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 36px; padding: 0 15px; border-radius: 10px; border: 1px solid transparent; background: transparent; color: var(--mj-text); font: inherit; font-size: 13px; font-weight: 500; cursor: pointer; white-space: nowrap; transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease, transform 0.15s ease, filter 0.15s ease; }
.mjj-btn:hover { background: var(--mj-panel); }
.mjj-btn:active { transform: translateY(1px); }
.mjj-btn:disabled { opacity: 0.45; cursor: not-allowed; transform: none; }
.mjj-btn.primary { background: var(--mj-brand); color: var(--mj-on-brand); box-shadow: 0 6px 18px -10px color-mix(in srgb, var(--mj-brand) 75%, transparent); }
.mjj-btn.primary:hover { background: var(--mj-brand); filter: brightness(1.05); }
.mjj-btn.secondary { border-color: var(--mj-border); background: var(--mj-bg); color: var(--mj-text); }
.mjj-btn.secondary:hover { background: var(--mj-panel); border-color: var(--mj-border-strong); }
.mjj-btn.ghost { color: var(--mj-text-2); padding: 0 10px; }
.mjj-btn.ghost:hover { color: var(--mj-text); background: var(--mj-panel); }
.mjj-btn.danger { color: var(--mj-danger); border-color: color-mix(in srgb, var(--mj-danger) 30%, transparent); background: transparent; }
.mjj-btn.danger:hover { background: color-mix(in srgb, var(--mj-danger) 8%, transparent); }
.mjj-btn.small { min-height: 30px; padding: 0 11px; font-size: 12.5px; border-radius: 8px; }
.mjj-root button:focus-visible,
.mjj-root input:focus-visible,
.mjj-root textarea:focus-visible,
.mjj-root summary:focus-visible { outline: 2px solid color-mix(in srgb, var(--mj-brand) 55%, transparent); outline-offset: 2px; }
.mjj-hero { position: relative; display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(260px, 0.65fr); gap: 30px; align-items: center; padding: 34px 34px 32px; border: 1px solid var(--mj-border); border-radius: 22px; background: var(--mj-bg); background: linear-gradient(135deg, var(--mj-bg), color-mix(in srgb, var(--mj-brand) 7%, var(--mj-bg))); overflow: hidden; }
.mjj-eyebrow { font-size: 11.5px; font-weight: 600; letter-spacing: 0.08em; color: var(--mj-brand); text-transform: uppercase; margin-bottom: 12px; }
.mjj-h1 { font-size: clamp(28px, 3.2vw, 42px); line-height: 1.24; font-weight: 700; letter-spacing: -0.02em; margin: 0 0 14px; }
.mjj-h1 .accent { color: var(--mj-brand); }
.mjj-lead { max-width: 620px; color: var(--mj-text-2); font-size: 14.5px; line-height: 1.8; margin: 0 0 22px; }
.mjj-actions { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.mjj-hintline { margin: 12px 0 0; font-size: 12.5px; color: var(--mj-text-2); line-height: 1.7; }
.mjj-hero-visual { display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 18px; border-radius: 18px; border: 1px solid var(--mj-border); background: color-mix(in srgb, var(--mj-bg) 72%, transparent); }
.mjj-visual-art { width: 146px; height: 146px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: var(--mj-panel); background: radial-gradient(circle at 35% 28%, color-mix(in srgb, var(--mj-brand) 22%, transparent), transparent 62%), var(--mj-panel); border: 1px solid var(--mj-border); box-shadow: inset 0 0 0 10px color-mix(in srgb, var(--mj-brand) 6%, transparent); }
.mjj-visual-caption { font-size: 13px; color: var(--mj-text-2); font-weight: 500; }
.mjj-visual-steps { display: flex; flex-direction: column; gap: 6px; width: 100%; }
.mjj-visual-step { display: flex; align-items: center; gap: 9px; font-size: 12.5px; color: var(--mj-text-2); padding: 6px 9px; border-radius: 9px; background: var(--mj-panel); }
.mjj-visual-step b { color: var(--mj-brand); font-variant-numeric: tabular-nums; font-weight: 600; }
.mjj-section { margin-top: 30px; }
.mjj-section-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.mjj-section-head .mjj-muted { margin-left: auto; }
.mjj-h2 { font-size: 17px; font-weight: 600; margin: 0; letter-spacing: -0.01em; }
.mjj-muted { color: var(--mj-text-2); font-size: 12.5px; }
.mjj-muted-small { color: var(--mj-text-2); font-size: 11.5px; }
.mjj-muted-small.up { color: var(--mj-success); }
.mjj-muted-small.down { color: var(--mj-danger); }
.mjj-grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.mjj-card { border: 1px solid var(--mj-border); border-radius: 14px; background: var(--mj-bg); padding: 16px; }
.mjj-principle-num { font-size: 11px; font-weight: 700; color: var(--mj-brand); letter-spacing: 0.08em; }
.mjj-card-title { font-size: 14px; font-weight: 600; margin: 7px 0 5px; }
.mjj-card-text { color: var(--mj-text-2); font-size: 12.5px; line-height: 1.75; margin: 0; }
.mjj-stats { display: flex; gap: 12px; margin-top: 16px; flex-wrap: wrap; }
.mjj-stat { flex: 1 1 150px; border: 1px solid var(--mj-border); border-radius: 13px; background: var(--mj-panel); padding: 12px 14px; min-width: 140px; }
.mjj-stat-label { font-size: 11.5px; color: var(--mj-text-2); margin-bottom: 4px; }
.mjj-stat-value { font-size: 22px; line-height: 1.2; font-weight: 600; font-variant-numeric: tabular-nums; }
.mjj-stat-note { font-size: 11.5px; color: var(--mj-text-2); margin-left: 6px; font-weight: 400; }
.mjj-stat-note.up { color: var(--mj-success); }
.mjj-stat-note.down { color: var(--mj-danger); }
.mjj-recent { display: flex; flex-direction: column; border: 1px solid var(--mj-border); border-radius: 14px; overflow: hidden; background: var(--mj-bg); }
.mjj-recent-row { display: flex; align-items: center; gap: 12px; width: 100%; padding: 12px 14px; border: 0; border-bottom: 1px solid var(--mj-border); background: transparent; color: inherit; text-align: left; cursor: pointer; font: inherit; }
.mjj-recent-row:last-child { border-bottom: 0; }
.mjj-recent-row:hover { background: var(--mj-panel); }
.mjj-recent-main { display: flex; flex-direction: column; min-width: 0; flex: 1 1 auto; gap: 2px; }
.mjj-recent-title { font-size: 13px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mjj-recent-meta { font-size: 11.5px; color: var(--mj-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mjj-recent-score { font-size: 20px; font-weight: 600; font-variant-numeric: tabular-nums; flex: none; }
.mjj-chip { display: inline-flex; align-items: center; gap: 5px; min-height: 22px; padding: 2px 8px; border-radius: 999px; background: var(--mj-panel); color: var(--mj-text-2); font-size: 11.5px; white-space: nowrap; }
.mjj-chip.brand { background: color-mix(in srgb, var(--mj-brand) 11%, transparent); color: var(--mj-brand); }
.mjj-chip.warn { background: color-mix(in srgb, var(--mj-warn) 14%, transparent); color: var(--mj-warn); }
.mjj-chip.danger { background: color-mix(in srgb, var(--mj-danger) 11%, transparent); color: var(--mj-danger); }
.mjj-tier { display: inline-flex; align-items: center; min-height: 24px; padding: 2px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; background: var(--mj-panel); color: var(--mj-text); white-space: nowrap; }
.mjj-tier.strong { background: color-mix(in srgb, var(--mj-success) 14%, transparent); color: var(--mj-success); }
.mjj-tier.qualified { background: color-mix(in srgb, var(--mj-brand) 13%, transparent); color: var(--mj-brand); }
.mjj-tier.edge { background: color-mix(in srgb, var(--mj-warn) 16%, transparent); color: var(--mj-warn); }
.mjj-tier.fail { background: color-mix(in srgb, var(--mj-danger) 12%, transparent); color: var(--mj-danger); }
.mjj-footer { margin-top: 36px; padding-top: 16px; border-top: 1px solid var(--mj-border); color: var(--mj-text-2); font-size: 11.5px; line-height: 1.75; }
.mjj-steps { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.mjj-step { display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; color: var(--mj-text-2); }
.mjj-step b { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 50%; background: var(--mj-panel); font-weight: 600; font-size: 11px; }
.mjj-step.active { color: var(--mj-text); font-weight: 500; }
.mjj-step.active b { background: var(--mj-brand); color: var(--mj-on-brand); }
.mjj-step + .mjj-step::before { content: ""; width: 14px; height: 1px; background: var(--mj-border); margin-right: 2px; }
.mjj-setup-grid { display: grid; grid-template-columns: minmax(0, 1.08fr) minmax(0, 1fr); gap: 16px; align-items: start; }
.mjj-panel { border: 1px solid var(--mj-border); border-radius: 16px; background: var(--mj-bg); padding: 18px; display: flex; flex-direction: column; gap: 12px; }
.mjj-panel-head { display: flex; flex-direction: column; gap: 4px; }
.mjj-panel-title { font-size: 15px; font-weight: 600; margin: 0; }
.mjj-panel-hint { font-size: 12px; color: var(--mj-text-2); line-height: 1.65; margin: 0; }
.mjj-textarea, .mjj-input { width: 100%; border: 1px solid var(--mj-border); border-radius: 10px; background: var(--mj-bg); color: var(--mj-text); padding: 10px 12px; font: inherit; font-size: 13px; line-height: 1.65; outline: none; resize: vertical; transition: border-color 0.15s ease, box-shadow 0.15s ease; }
.mjj-textarea::placeholder, .mjj-input::placeholder { color: var(--mj-text-2); opacity: 0.7; }
.mjj-textarea:focus, .mjj-input:focus { border-color: var(--mj-brand); box-shadow: 0 0 0 3px color-mix(in srgb, var(--mj-brand) 14%, transparent); }
.mjj-textarea:disabled { opacity: 0.72; cursor: default; }
.mjj-textarea { min-height: 160px; }
.mjj-textarea.answer { min-height: 190px; }
.mjj-upload-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.mjj-file { display: none; }
.mjj-notice { font-size: 12px; line-height: 1.65; border-radius: 9px; padding: 8px 10px; border: 1px solid var(--mj-border); background: var(--mj-panel); color: var(--mj-text-2); }
.mjj-notice.ok { border-color: color-mix(in srgb, var(--mj-success) 28%, transparent); background: color-mix(in srgb, var(--mj-success) 7%, transparent); color: var(--mj-text); }
.mjj-notice.warn { border-color: color-mix(in srgb, var(--mj-warn) 32%, transparent); background: color-mix(in srgb, var(--mj-warn) 8%, transparent); color: var(--mj-text); }
.mjj-notice.error { border-color: color-mix(in srgb, var(--mj-danger) 30%, transparent); background: color-mix(in srgb, var(--mj-danger) 7%, transparent); color: var(--mj-text); }
.mjj-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.mjj-field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.mjj-field.full { grid-column: 1 / -1; }
.mjj-label { font-size: 12px; font-weight: 500; color: var(--mj-text-2); }
.mjj-form-actions { display: flex; flex-direction: column; gap: 8px; margin-top: 2px; }
.mjj-form-actions .mjj-btn { width: 100%; min-height: 40px; }
.mjj-error { color: var(--mj-danger); font-size: 12px; }
.mjj-interview-shell { max-width: 880px; margin: 0 auto; padding: 24px 28px 48px; min-height: 100%; display: flex; flex-direction: column; }
.mjj-interview-top { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 20px; }
.mjj-interview-top .mjj-brand { flex: 1 1 auto; }
.mjj-meta-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
.mjj-meta-row .mjj-spacer { flex: 1 1 auto; }
.mjj-timer { display: inline-flex; align-items: baseline; gap: 6px; font-size: 11.5px; color: var(--mj-text-2); font-variant-numeric: tabular-nums; padding: 3px 9px; border: 1px solid var(--mj-border); border-radius: 999px; background: var(--mj-bg); }
.mjj-timer b { color: var(--mj-text); font-size: 12.5px; font-weight: 600; }
.mjj-question-card { border: 1px solid var(--mj-border); border-radius: 18px; background: var(--mj-bg); padding: 20px 22px 22px; box-shadow: 0 18px 40px -32px color-mix(in srgb, var(--mj-text) 40%, transparent); }
.mjj-interviewer { display: flex; align-items: center; gap: 10px; margin-bottom: 16px; }
.mjj-avatar { width: 38px; height: 38px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: color-mix(in srgb, var(--mj-brand) 12%, var(--mj-bg)); color: var(--mj-brand); border: 1px solid color-mix(in srgb, var(--mj-brand) 20%, transparent); flex: none; }
.mjj-interviewer-name { font-size: 13px; font-weight: 600; line-height: 1.35; }
.mjj-interviewer-status { font-size: 11.5px; color: var(--mj-text-2); line-height: 1.4; }
.mjj-question-text { font-size: 20px; line-height: 1.65; font-weight: 550; letter-spacing: -0.01em; margin: 4px 0 0; color: var(--mj-text); }
.mjj-question-text::before { content: ""; display: block; width: 34px; height: 3px; border-radius: 3px; background: var(--mj-brand); margin-bottom: 14px; }
.mjj-answer-card { margin-top: 14px; border: 1px solid var(--mj-border); border-radius: 16px; background: var(--mj-bg); padding: 16px 18px; display: flex; flex-direction: column; gap: 8px; }
.mjj-answer-foot { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.mjj-answer-foot .mjj-spacer { flex: 1 1 auto; }
.mjj-thinking { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 9px; background: var(--mj-panel); color: var(--mj-text-2); font-size: 12.5px; line-height: 1.6; }
.mjj-thinking-dot { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--mj-brand); animation: mjj-thinking-pulse 1.1s ease-in-out infinite; }
@keyframes mjj-thinking-pulse { 0%, 100% { opacity: 0.35; transform: scale(0.8); } 50% { opacity: 1; transform: scale(1); } }
.mjj-center { text-align: center; margin-top: 14px; }
.mjj-report-hero { display: grid; grid-template-columns: minmax(190px, 0.56fr) minmax(0, 1.44fr); gap: 18px; align-items: stretch; }
.mjj-score-block { position: relative; overflow: hidden; border: 1px solid var(--mj-border); border-radius: 18px; background: var(--mj-bg); padding: 20px; display: flex; flex-direction: column; justify-content: center; gap: 6px; }
.mjj-score-block::before { content: ""; position: absolute; inset: 0; background: radial-gradient(circle at 85% 12%, color-mix(in srgb, var(--mj-brand) 15%, transparent), transparent 52%); pointer-events: none; }
.mjj-score-label { position: relative; font-size: 12px; color: var(--mj-text-2); font-weight: 500; }
.mjj-score-number { position: relative; font-size: 68px; line-height: 1; font-weight: 700; letter-spacing: -0.04em; font-variant-numeric: tabular-nums; color: var(--mj-text); }
.mjj-score-suffix { position: relative; font-size: 13px; color: var(--mj-text-2); margin-left: 3px; font-weight: 500; letter-spacing: 0; }
.mjj-score-line { position: relative; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 3px; }
.mjj-score-formula { position: relative; font-size: 11.5px; color: var(--mj-text-2); line-height: 1.6; margin-top: 4px; }
.mjj-report-summary { border: 1px solid var(--mj-border); border-radius: 18px; background: var(--mj-bg); padding: 20px 22px; display: flex; flex-direction: column; gap: 12px; }
.mjj-conclusion { font-size: 15px; line-height: 1.75; font-weight: 550; margin: 0; }
.mjj-tier-meaning { font-size: 12.5px; color: var(--mj-text-2); margin: 0; line-height: 1.65; }
.mjj-advice { border-radius: 12px; border: 1px solid color-mix(in srgb, var(--mj-brand) 24%, transparent); background: color-mix(in srgb, var(--mj-brand) 8%, var(--mj-bg)); padding: 12px 14px; display: flex; flex-direction: column; gap: 5px; }
.mjj-advice-label { display: flex; align-items: center; gap: 6px; font-size: 11.5px; font-weight: 600; color: var(--mj-brand); letter-spacing: 0.04em; }
.mjj-advice-text { font-size: 13.5px; line-height: 1.7; margin: 0; }
.mjj-weak-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; align-items: stretch; }
.mjj-weak-card { border: 1px solid var(--mj-border); border-radius: 14px; background: var(--mj-bg); padding: 14px; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.mjj-weak-head { display: flex; align-items: flex-start; gap: 8px; }
.mjj-weak-index { flex: none; width: 22px; height: 22px; border-radius: 7px; display: flex; align-items: center; justify-content: center; background: var(--mj-panel); color: var(--mj-text-2); font-size: 11px; font-weight: 700; font-variant-numeric: tabular-nums; }
.mjj-weak-title { font-size: 13.5px; font-weight: 600; line-height: 1.5; flex: 1 1 auto; min-width: 0; }
.mjj-weak-lost { flex: none; font-size: 11.5px; color: var(--mj-danger); white-space: nowrap; font-variant-numeric: tabular-nums; }
.mjj-weak-dims { font-size: 11.5px; color: var(--mj-text-2); line-height: 1.65; }
.mjj-weak-advice { font-size: 12.5px; line-height: 1.7; color: var(--mj-text); margin: 0; padding-top: 8px; border-top: 1px solid var(--mj-border); }
.mjj-two-col { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 14px; align-items: stretch; }
.mjj-radar { width: 100%; max-width: 420px; margin: 0 auto; display: block; }
.mjj-breakdown { display: flex; flex-direction: column; gap: 10px; }
.mjj-breakdown-row { display: flex; flex-direction: column; gap: 4px; }
.mjj-breakdown-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 12.5px; }
.mjj-breakdown-top span:last-child { color: var(--mj-text-2); font-variant-numeric: tabular-nums; }
.mjj-bar { height: 6px; border-radius: 999px; background: var(--mj-panel); overflow: hidden; }
.mjj-bar-fill { height: 100%; border-radius: 999px; background: var(--mj-brand); }
.mjj-bar-fill.muted { background: var(--mj-text-2); opacity: 0.55; }
.mjj-replay { display: flex; flex-direction: column; gap: 10px; }
.mjj-replay-stage { border: 1px solid var(--mj-border); border-radius: 14px; background: var(--mj-bg); overflow: hidden; }
.mjj-replay-summary { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 12px 14px; cursor: pointer; list-style: none; user-select: none; }
.mjj-replay-summary::-webkit-details-marker { display: none; }
.mjj-replay-summary::before { content: "›"; color: var(--mj-text-2); font-size: 16px; line-height: 1; transform: rotate(0deg); transition: transform 0.15s ease; display: inline-block; }
.mjj-replay-stage[open] > .mjj-replay-summary::before { transform: rotate(90deg); }
.mjj-replay-summary:hover { background: var(--mj-panel); }
.mjj-replay-title { font-size: 13.5px; font-weight: 600; }
.mjj-replay-body { border-top: 1px solid var(--mj-border); padding: 4px 14px 14px; display: flex; flex-direction: column; gap: 12px; }
.mjj-replay-answer { border-bottom: 1px solid var(--mj-border); padding: 12px 0 4px; display: flex; flex-direction: column; gap: 6px; }
.mjj-replay-answer:last-child { border-bottom: 0; padding-bottom: 4px; }
.mjj-replay-meta { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.mjj-replay-q { font-size: 13px; line-height: 1.7; font-weight: 550; }
.mjj-replay-a { font-size: 13px; line-height: 1.8; color: var(--mj-text); margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.mjj-replay-qmark, .mjj-replay-amark { display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 18px; border-radius: 5px; font-size: 10.5px; font-weight: 700; margin-right: 5px; vertical-align: 1px; }
.mjj-replay-qmark { background: color-mix(in srgb, var(--mj-brand) 12%, transparent); color: var(--mj-brand); }
.mjj-replay-amark { background: var(--mj-panel); color: var(--mj-text-2); }
.mjj-flags { display: flex; gap: 6px; flex-wrap: wrap; }
.mjj-next-list { display: flex; flex-direction: column; gap: 8px; }
.mjj-next-item { display: flex; gap: 10px; align-items: flex-start; border: 1px solid var(--mj-border); border-radius: 12px; background: var(--mj-bg); padding: 12px 14px; font-size: 13px; line-height: 1.7; }
.mjj-next-index { flex: none; width: 22px; height: 22px; border-radius: 50%; background: var(--mj-panel); color: var(--mj-text-2); display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; font-variant-numeric: tabular-nums; margin-top: 1px; }
.mjj-export-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 18px; }
.mjj-export-row .mjj-spacer { flex: 1 1 auto; }
.mjj-history-list { display: flex; flex-direction: column; gap: 10px; }
.mjj-history-row { display: flex; align-items: center; gap: 14px; border: 1px solid var(--mj-border); border-radius: 14px; background: var(--mj-bg); padding: 14px 16px; flex-wrap: wrap; }
.mjj-history-score { flex: none; min-width: 72px; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.mjj-history-score b { font-size: 28px; line-height: 1; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
.mjj-history-main { flex: 1 1 260px; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.mjj-history-title { font-size: 13.5px; font-weight: 600; }
.mjj-history-meta { font-size: 11.5px; color: var(--mj-text-2); line-height: 1.6; }
.mjj-history-actions { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.mjj-empty { border: 1px dashed var(--mj-border-strong); border-radius: 16px; padding: 42px 20px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 8px; }
.mjj-empty-title { font-size: 15px; font-weight: 600; }
.mjj-empty-text { font-size: 12.5px; color: var(--mj-text-2); line-height: 1.7; max-width: 360px; margin: 0 0 4px; }
.mjj-about-list { display: flex; flex-direction: column; gap: 10px; margin: 0; padding: 0; list-style: none; }
.mjj-about-list li { position: relative; padding-left: 18px; font-size: 13px; line-height: 1.75; }
.mjj-about-list li::before { content: ""; position: absolute; left: 2px; top: 9px; width: 5px; height: 5px; border-radius: 50%; background: var(--mj-brand); }
.mjj-about-callout { border-radius: 14px; border: 1px solid color-mix(in srgb, var(--mj-warn) 28%, transparent); background: color-mix(in srgb, var(--mj-warn) 7%, var(--mj-bg)); padding: 14px 16px; font-size: 13px; line-height: 1.75; }
.mjj-toast { position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); z-index: 60; max-width: min(520px, 86vw); padding: 9px 15px; border-radius: 10px; border: 1px solid var(--mj-border-strong); background: var(--dsw-alias-bg-overlay, var(--mj-panel)); color: var(--mj-text); font-size: 12.5px; line-height: 1.6; box-shadow: 0 12px 28px -14px rgba(0, 0, 0, 0.45); }
.mjj-pre { white-space: pre-wrap; overflow-wrap: anywhere; }
@media (max-width: 900px) {
  .mjj-page { padding: 20px 16px 44px; }
  .mjj-interview-shell { padding: 18px 16px 40px; }
  .mjj-hero { grid-template-columns: 1fr; padding: 24px 20px; gap: 20px; }
  .mjj-hero-visual { flex-direction: row; align-items: center; justify-content: flex-start; flex-wrap: wrap; }
  .mjj-visual-art { width: 96px; height: 96px; }
  .mjj-visual-steps { flex: 1 1 160px; }
  .mjj-setup-grid, .mjj-two-col, .mjj-report-hero { grid-template-columns: 1fr; }
  .mjj-grid-3, .mjj-weak-grid { grid-template-columns: 1fr; }
  .mjj-weak-grid { gap: 10px; }
}
@media (max-width: 560px) {
  .mjj-fields { grid-template-columns: 1fr; }
  .mjj-score-number { font-size: 54px; }
  .mjj-h1 { font-size: 27px; }
  .mjj-nav { width: 100%; justify-content: space-between; margin-left: 0; }
  .mjj-topbar .mjj-steps { width: 100%; }
}
@media (prefers-reduced-motion: reduce) {
  .mjj-root * { transition: none !important; animation: none !important; }
}
`;

    function safeGet(key) {
      try {
        const raw = window.localStorage.getItem(key);
        return raw == null ? null : JSON.parse(raw);
      } catch (error) {
        return null;
      }
    }

    function safeSet(key, value) {
      try {
        window.localStorage.setItem(key, value);
        return true;
      } catch (error) {
        return false;
      }
    }

    function safeRemove(key) {
      try {
        window.localStorage.removeItem(key);
      } catch (error) {
        // localStorage can be unavailable in locked-down webviews.
      }
    }

    function loadAttempts() {
      const raw = safeGet(KEYS.attempts);
      if (!Array.isArray(raw)) return [];
      const valid = raw.filter((item) => isAttempt(item));
      return valid.map((item) => ({ ...item, finished: true }));
    }

    function loadDraft() {
      const raw = safeGet(KEYS.draft);
      if (!isAttempt(raw) || raw.finished) return null;
      if (!raw.current || typeof raw.current.questionKey !== 'string') return null;
      if (!Number.isInteger(raw.stageIndex) || !raw.stages[raw.stageIndex]) return null;
      if (!Array.isArray(raw.stages[raw.stageIndex].answers)) return null;
      return raw;
    }

    function loadSavedResume() {
      const raw = safeGet(KEYS.resume);
      if (!raw || typeof raw !== 'object') return null;
      return { ...emptyResume(), ...raw };
    }

    function formatClock(ms) {
      const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
      const m = Math.floor(total / 60);
      const s = total % 60;
      return m + ':' + String(s).padStart(2, '0');
    }

    function formatScore(value) {
      const rounded = Math.round((Number(value) || 0) * 10) / 10;
      return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
    }

    function formatDate(ts, lang) {
      const d = new Date(ts);
      if (Number.isNaN(d.getTime())) return '';
      const locale = /^zh/i.test(lang || '') ? 'zh-CN' : 'en-US';
      try {
        return new Intl.DateTimeFormat(locale, {
          month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
        }).format(d);
      } catch (error) {
        return d.toLocaleString();
      }
    }

    function deltaText(T, delta) {
      if (delta === null || delta === undefined || Number.isNaN(delta)) return null;
      if (delta > 0) return T('report.deltaUp', { delta: '+' + delta });
      if (delta < 0) return T('report.deltaDown', { delta: String(delta) });
      return T('report.deltaFlat');
    }

    /** Render a stored question: model-generated text wins over a locale key. */
    function questionTextOf(T, item) {
      if (!item || typeof item !== 'object') return '';
      if (typeof item.questionText === 'string' && item.questionText.trim()) {
        return item.questionText.trim();
      }
      if (typeof item.questionKey === 'string' && item.questionKey) {
        return T(item.questionKey, item.questionVars || {});
      }
      return '';
    }

    const clipValue = (value, max) => {
      const text = typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim() : '';
      if (text.length <= max) return text;
      return text.slice(0, max).trimEnd() + '…';
    };

    /**
     * Build the compact, prompt-ready slice the Host sends to the model.
     * Only the current stage and a short recap of earlier stages are included.
     */
    function buildFollowUpRequest(attempt, stageIndex, T) {
      const stage = attempt.stages[stageIndex];
      const answers = Array.isArray(stage.answers) ? stage.answers : [];
      const firstAnswer = answers[0];
      const baseQuestion = firstAnswer
        ? questionTextOf(T, firstAnswer)
        : (stage.questionKey ? T(stage.questionKey) : '');
      const resume = attempt.resume || {};
      const previousQuestions = answers
        .map((answer) => questionTextOf(T, answer))
        .filter(Boolean);
      return {
        version: 1,
        stage: {
          id: stage.id,
          index: stageIndex,
          title: T('segment.' + stage.id),
          baseQuestion: clipValue(baseQuestion, 500),
          followUpsAsked: Number(stage.followUpsAsked) || 0,
          previousQuestions: previousQuestions.map((q) => clipValue(q, 400)),
        },
        resume: {
          name: clipValue(resume.name, 80),
          targetRole: clipValue(resume.targetRole, 160),
          education: clipValue(resume.education, 1200),
          projects: clipValue(resume.projects, 2000),
          internships: clipValue(resume.internships, 1600),
          skills: clipValue(resume.skills, 600),
          rawText: clipValue(resume.rawText, 3000),
        },
        transcript: answers.map((answer) => ({
          type: answer.type === 'followup' ? 'followup' : 'base',
          question: clipValue(questionTextOf(T, answer), 500),
          answer: clipValue(answer.answer, 1400),
        })),
        earlierStages: attempt.stages.slice(0, stageIndex).map((item) => ({
          id: item.id,
          title: T('segment.' + item.id),
          answer: clipValue(
            (Array.isArray(item.answers) ? item.answers : []).map((answer) => answer.answer).join(' '),
            300,
          ),
        })),
      };
    }

    function downloadFile(filename, text, mime) {
      const blob = new Blob([text], { type: mime });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      window.setTimeout(() => {
        anchor.remove();
        URL.revokeObjectURL(url);
      }, 0);
    }

    function escapeHtml(value) {
      return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function BrandMark({ size = 28 }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 36 36', fill: 'none',
        'aria-hidden': true, focusable: false, className: 'mjj-brand-mark',
      },
      h('circle', { cx: 18, cy: 18.5, r: 10.5, stroke: 'currentColor', strokeWidth: 2.2 }),
      h('path', { d: 'M14 21.5v-4M18 23.5V13.5M22 21.5v-4', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' }),
      h('path', { d: 'M25 8.5l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z', fill: 'currentColor' }));
    }

    function SidebarIcon({ size = 16 }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true, focusable: false,
      },
      h('circle', { cx: 8, cy: 8, r: 5 }),
      h('path', { d: 'M6 9.5v-2M8 10.5v-5M10 9.5v-2' }));
    }

    function AvatarIcon() {
      return h('svg', {
        viewBox: '0 0 24 24', width: 22, height: 22, fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', 'aria-hidden': true,
      },
      h('circle', { cx: 12, cy: 8.5, r: 3.4 }),
      h('path', { d: 'M5.5 20c.8-3.6 3.2-5.5 6.5-5.5s5.7 1.9 6.5 5.5' }));
    }

    function Brand({ T, showSub = true }) {
      return h('div', { className: 'mjj-brand' },
        h(BrandMark, { size: 28 }),
        h('div', null,
          h('div', { className: 'mjj-brand-name' }, T('brand.title')),
          showSub ? h('div', { className: 'mjj-brand-sub' }, T('brand.subtitle')) : null));
    }

    function Steps({ T, step }) {
      return h('div', { className: 'mjj-steps', role: 'list', 'aria-label': T('setup.step') },
        [1, 2, 3].map((n) => h('span', {
          key: n, role: 'listitem', className: 'mjj-step' + (step === n ? ' active' : ''),
        },
          h('b', null, String(n)),
          T('home.visual.step' + n))));
    }

    function RadarChart({ values, labels }) {
      const cx = 200;
      const cy = 145;
      const radius = 88;
      const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
      const point = (index, ratio) => {
        const angle = angles[index];
        return [cx + Math.cos(angle) * radius * ratio, cy + Math.sin(angle) * radius * ratio];
      };
      const ring = (ratio) => angles.map((_, i) => point(i, ratio).join(',')).join(' ');
      const valuesSafe = values.map((v) => ENGINE.clamp(Number(v) || 0, 0, 100) / 100);
      const polygon = angles.map((_, i) => point(i, valuesSafe[i]).join(',')).join(' ');
      const labelPos = [
        [cx, 42, 'middle'],
        [cx + radius + 24, cy + 4, 'start'],
        [cx, 266, 'middle'],
        [cx - radius - 24, cy + 4, 'end'],
      ];
      return h('svg', {
        className: 'mjj-radar', viewBox: '0 0 400 290', role: 'img',
        'aria-label': labels.map((label, i) => label + ' ' + Math.round(values[i] || 0)).join(', '),
      },
      [0.25, 0.5, 0.75, 1].map((ratio) => h('polygon', {
        key: 'ring' + ratio,
        points: ring(ratio),
        fill: 'none',
        stroke: 'var(--dsw-alias-border-l1, #d1d5db)',
        strokeWidth: ratio === 1 ? 1.1 : 0.8,
        opacity: ratio === 1 ? 0.9 : 0.65,
      })),
      angles.map((_, i) => {
        const [x, y] = point(i, 1);
        return h('line', {
          key: 'axis' + i, x1: cx, y1: cy, x2: x, y2: y,
          stroke: 'var(--dsw-alias-border-l1, #d1d5db)', strokeWidth: 0.8, opacity: 0.7,
        });
      }),
      h('polygon', {
        points: polygon,
        fill: 'var(--dsw-alias-brand-primary, #4d6bfe)',
        fillOpacity: 0.16,
        stroke: 'var(--dsw-alias-brand-primary, #4d6bfe)',
        strokeWidth: 1.8,
        strokeLinejoin: 'round',
      }),
      angles.map((_, i) => {
        const [x, y] = point(i, valuesSafe[i]);
        return h('circle', {
          key: 'dot' + i, cx: x, cy: y, r: 3.2,
          fill: 'var(--dsw-alias-brand-primary, #4d6bfe)',
          stroke: 'var(--dsw-alias-bg-base, #ffffff)', strokeWidth: 1.5,
        });
      }),
      labels.map((label, i) => h('text', {
        key: 'label' + i,
        x: labelPos[i][0], y: labelPos[i][1], textAnchor: labelPos[i][2],
        fill: 'var(--dsw-alias-label-secondary, #4b5563)', fontSize: 12.5, fontWeight: 500,
      }, label + ' ' + Math.round(values[i] || 0))));
    }

    function HomeScreen(props) {
      const { T, attempts, reports, active, onStart, onContinue, onOpenReport, onGoHistory, onGoAbout, lang } = props;
      const entries = attempts
        .map((attempt, index) => ({ attempt, report: reports.get(attempt.id), index }))
        .filter((entry) => entry.report);
      const last = entries[0];
      const previous = entries[1];
      const delta = last && previous ? last.report.total - previous.report.total : null;
      const best = entries.reduce((max, entry) => Math.max(max, entry.report.total), 0);
      const draftAnswers = active ? active.stages.reduce((n, stage) => n + stage.answers.length, 0) : 0;
      const draftStage = active && active.stages[active.stageIndex] ? active.stages[active.stageIndex].id : null;
      const deltaNote = deltaText(T, delta);
      const deltaClass = delta > 0 ? ' up' : delta < 0 ? ' down' : '';

      return h('div', { className: 'mjj-page' },
        h('header', { className: 'mjj-topbar' },
          h(Brand, { T }),
          h('nav', { className: 'mjj-nav', 'aria-label': T('brand.title') },
            h('span', { className: 'mjj-nav-btn active', 'aria-current': 'page' }, T('nav.practice')),
            h('button', { type: 'button', className: 'mjj-nav-btn', onClick: onGoHistory }, T('nav.history')),
            h('button', { type: 'button', className: 'mjj-nav-btn', onClick: onGoAbout }, T('nav.about')))),
        h('section', { className: 'mjj-hero' },
          h('div', null,
            h('div', { className: 'mjj-eyebrow' }, T('home.eyebrow')),
            h('h1', { className: 'mjj-h1' },
              T('home.titleA'),
              h('br'),
              h('span', { className: 'accent' }, T('home.titleB'))),
            h('p', { className: 'mjj-lead' }, T('home.lead')),
            h('div', { className: 'mjj-actions' },
              active
                ? h('button', { type: 'button', className: 'mjj-btn primary', onClick: onContinue }, T('home.continue'))
                : h('button', { type: 'button', className: 'mjj-btn primary', onClick: onStart }, T('home.start')),
              active ? h('button', { type: 'button', className: 'mjj-btn secondary', onClick: onStart }, T('home.restart')) : null,
              h('button', { type: 'button', className: 'mjj-btn ghost', onClick: onGoAbout }, T('home.aboutLink'))),
            active && draftStage
              ? h('p', { className: 'mjj-hintline' }, T('home.continueNote', { stage: T('segment.' + draftStage), count: draftAnswers }))
              : h('p', { className: 'mjj-hintline' }, T('home.noCamera'))),
          h('div', { className: 'mjj-hero-visual' },
            h('div', { className: 'mjj-visual-art' }, h(BrandMark, { size: 106 })),
            h('div', { className: 'mjj-visual-caption' }, T('home.visual.caption')),
            h('div', { className: 'mjj-visual-steps' },
              [1, 2, 3].map((n) => h('div', { className: 'mjj-visual-step', key: n },
                h('b', null, '0' + n),
                T('home.visual.step' + n)))))),
        entries.length > 0
          ? h('div', { className: 'mjj-stats' },
            h('div', { className: 'mjj-stat' },
              h('div', { className: 'mjj-stat-label' }, T('home.stats.count')),
              h('div', { className: 'mjj-stat-value' }, entries.length)),
            h('div', { className: 'mjj-stat' },
              h('div', { className: 'mjj-stat-label' }, T('home.stats.last')),
              h('div', { className: 'mjj-stat-value' },
                last.report.total,
                deltaNote ? h('span', { className: 'mjj-stat-note' + deltaClass }, deltaNote) : null)),
            h('div', { className: 'mjj-stat' },
              h('div', { className: 'mjj-stat-label' }, T('home.stats.best')),
              h('div', { className: 'mjj-stat-value' }, best)))
          : null,
        h('section', { className: 'mjj-section' },
          h('div', { className: 'mjj-section-head' },
            h('h2', { className: 'mjj-h2' }, T('home.principles.title'))),
          h('div', { className: 'mjj-grid-3' },
            [1, 2, 3].map((n) => h('article', { className: 'mjj-card', key: n },
              h('div', { className: 'mjj-principle-num' }, '0' + n),
              h('h3', { className: 'mjj-card-title' }, T('home.principle' + n + '.title')),
              h('p', { className: 'mjj-card-text' }, T('home.principle' + n + '.body')))))),
        entries.length > 0
          ? h('section', { className: 'mjj-section' },
            h('div', { className: 'mjj-section-head' },
              h('h2', { className: 'mjj-h2' }, T('home.recent.title')),
              h('button', { type: 'button', className: 'mjj-btn ghost small', onClick: onGoHistory }, T('home.recent.all'))),
            h('div', { className: 'mjj-recent' },
              entries.slice(0, 3).map(({ attempt, report }) => h('button', {
                key: attempt.id, type: 'button', className: 'mjj-recent-row',
                onClick: () => onOpenReport(attempt.id),
              },
              h('div', { className: 'mjj-recent-main' },
                h('div', { className: 'mjj-recent-title' }, attempt.resume.targetRole || T('history.noRole')),
                h('div', { className: 'mjj-recent-meta' },
                  [attempt.resume.name, formatDate(attempt.completedAt || attempt.createdAt, lang)].filter(Boolean).join(' · '))),
              h('div', { className: 'mjj-recent-score' }, report.total),
              h('span', { className: 'mjj-tier ' + report.tier }, T('tier.' + report.tier))))))
          : h('section', { className: 'mjj-section' },
            h('div', { className: 'mjj-empty' },
              h('div', { className: 'mjj-empty-title' }, T('home.recent.title')),
              h('p', { className: 'mjj-empty-text' }, T('home.recent.empty')),
              active ? null : h('button', { type: 'button', className: 'mjj-btn primary', onClick: onStart }, T('home.start')))),
        h('footer', { className: 'mjj-footer' },
          T('home.privacy'),
          h('br'),
          T('home.noCamera')));
    }

    function SetupScreen(props) {
      const { T, resume, setResume, onStart, onBack, hasUnfinishedDraft } = props;
      const [notice, setNotice] = useState(null);
      const [pending, setPending] = useState(null);
      const [confirmStart, setConfirmStart] = useState(false);
      const [busy, setBusy] = useState(false);
      const fileRef = useRef(null);
      const fieldKeys = ['name', 'targetRole', 'education', 'projects', 'internships', 'skills'];
      const updateField = (key, value) => setResume((prev) => ({ ...prev, [key]: value }));
      const hasFilledFields = () => fieldKeys.some((key) => String(resume[key] || '').trim().length > 0);
      const hasAnyContent = () => hasFilledFields() || String(resume.rawText || '').trim().length > 0;

      const applyParsed = (text) => {
        const parsed = parseResumeText(text);
        const fields = fieldKeys.filter((key) => String(parsed[key] || '').trim().length > 0).length;
        setResume((prev) => ({ ...prev, ...parsed, rawText: text }));
        setPending(null);
        setNotice({
          kind: 'ok',
          text: T('setup.upload.parsed', { chars: countChars(text), fields }),
        });
      };

      const parseRaw = () => {
        const text = String(resume.rawText || '');
        if (!text.trim()) {
          setNotice({ kind: 'warn', text: T('setup.upload.empty') });
          return;
        }
        if (hasFilledFields()) {
          setPending({ type: 'parse', text });
          setNotice({ kind: 'warn', text: T('setup.confirmReplace') });
          return;
        }
        applyParsed(text);
      };

      const handleFile = async (file) => {
        if (!file) return;
        setBusy(true);
        setNotice(null);
        setPending(null);
        try {
          if (file.size > 2 * 1024 * 1024) {
            setNotice({ kind: 'error', text: T('setup.upload.tooLarge') });
            return;
          }
          const name = String(file.name || '');
          if (/\.pdf$/i.test(name)) {
            setNotice({ kind: 'warn', text: T('setup.upload.pdf') });
            return;
          }
          let text;
          if (/\.docx$/i.test(name)) {
            text = await extractDocxText(await file.arrayBuffer());
          } else {
            text = await file.text();
          }
          if (!String(text || '').trim()) {
            setNotice({ kind: 'warn', text: T('setup.upload.empty') });
            return;
          }
          if (hasFilledFields()) {
            setPending({ type: 'parse', text });
            setNotice({ kind: 'warn', text: T('setup.confirmReplace') });
            return;
          }
          applyParsed(text);
        } catch (error) {
          const message = error && error.message ? error.message : String(error);
          const localized = /^docx-/.test(message)
            ? T('setup.upload.docxError.' + message)
            : T('setup.upload.failed', { error: message });
          setNotice({ kind: 'error', text: localized });
        } finally {
          setBusy(false);
        }
      };

      const applyExample = () => {
        const parsed = parseResumeText(SAMPLE_RESUME_TEXT);
        setResume({ ...parsed, rawText: SAMPLE_RESUME_TEXT });
        setPending(null);
        setNotice({ kind: 'ok', text: T('setup.exampleNotice') });
      };

      const fillExample = () => {
        if (hasAnyContent()) {
          setPending({ type: 'example' });
          setNotice({ kind: 'warn', text: T('setup.confirmExample') });
          return;
        }
        applyExample();
      };

      const applyClear = () => {
        setResume(emptyResume());
        setPending(null);
        setNotice(null);
      };

      const clearAll = () => {
        if (hasAnyContent()) {
          setPending({ type: 'clear' });
          setNotice({ kind: 'warn', text: T('setup.confirmClear') });
          return;
        }
        applyClear();
      };

      const confirmPending = () => {
        if (!pending) return;
        if (pending.type === 'parse') applyParsed(pending.text || '');
        else if (pending.type === 'example') applyExample();
        else if (pending.type === 'clear') applyClear();
      };

      const cancelPending = () => {
        setPending(null);
        setNotice(null);
      };

      const handleStart = () => {
        if (hasUnfinishedDraft && !confirmStart) {
          setConfirmStart(true);
          setNotice({ kind: 'warn', text: T('setup.confirmRestart') });
          return;
        }
        onStart();
      };

      const pendingActionLabel = pending && pending.type === 'parse'
        ? T('setup.confirmReplaceAction')
        : pending && pending.type === 'example'
          ? T('setup.confirmExampleAction')
          : T('setup.confirmClearAction');

      const field = (key, labelKey, placeholderKey, opts) => {
        const options = opts || {};
        return h('div', { className: 'mjj-field' + (options.full ? ' full' : ''), key },
          h('label', { className: 'mjj-label', htmlFor: 'mjj-' + key }, T(labelKey)),
          options.multiline
            ? h('textarea', {
              id: 'mjj-' + key, className: 'mjj-textarea', value: resume[key] || '',
              placeholder: T(placeholderKey), rows: options.rows || 2,
              style: { minHeight: (options.minHeight || 72) + 'px' },
              onChange: (event) => updateField(key, event.target.value),
            })
            : h('input', {
              id: 'mjj-' + key, className: 'mjj-input', value: resume[key] || '',
              placeholder: T(placeholderKey),
              onChange: (event) => updateField(key, event.target.value),
            }));
      };

      return h('div', { className: 'mjj-page' },
        h('div', { className: 'mjj-topbar' },
          h('button', { type: 'button', className: 'mjj-btn ghost', onClick: onBack }, '← ' + T('common.back')),
          h(Brand, { T, showSub: false }),
          h('div', { style: { marginLeft: 'auto' } }, h(Steps, { T, step: 1 }))),
        h('div', { className: 'mjj-section' },
          h('div', { className: 'mjj-eyebrow' }, T('setup.step')),
          h('h1', { className: 'mjj-h1', style: { fontSize: 'clamp(26px, 2.8vw, 36px)', marginBottom: '8px' } }, T('setup.title')),
          h('p', { className: 'mjj-lead', style: { marginBottom: '20px' } }, T('setup.subtitle'))),
        h('div', { className: 'mjj-setup-grid' },
          h('section', { className: 'mjj-panel' },
            h('div', { className: 'mjj-panel-head' },
              h('h2', { className: 'mjj-panel-title' }, T('setup.upload.title')),
              h('p', { className: 'mjj-panel-hint' }, T('setup.upload.hint'))),
            h('textarea', {
              className: 'mjj-textarea', value: resume.rawText || '',
              placeholder: T('setup.upload.placeholder'), rows: 10, 'aria-label': T('setup.upload.title'),
              onChange: (event) => updateField('rawText', event.target.value),
            }),
            h('div', { className: 'mjj-upload-actions' },
              h('button', {
                type: 'button', className: 'mjj-btn secondary', disabled: busy,
                onClick: () => { if (fileRef.current) fileRef.current.click(); },
              }, busy ? T('setup.upload.parsing') : T('setup.upload.file')),
              h('button', { type: 'button', className: 'mjj-btn primary', disabled: busy, onClick: parseRaw }, T('setup.upload.parse')),
              h('button', { type: 'button', className: 'mjj-btn ghost', disabled: busy, onClick: fillExample }, T('setup.upload.example')),
              h('button', { type: 'button', className: 'mjj-btn ghost', disabled: busy, onClick: clearAll }, T('setup.upload.clear'))),
            h('input', {
              ref: fileRef, type: 'file', className: 'mjj-file',
              accept: '.txt,.md,.markdown,.docx,.pdf',
              onChange: (event) => {
                const file = event.target.files && event.target.files[0];
                if (file) void handleFile(file);
                event.target.value = '';
              },
            }),
            h('div', { className: 'mjj-muted-small' }, T('setup.upload.accept')),
            notice ? h('div', { className: 'mjj-notice ' + notice.kind, role: 'status', 'aria-live': 'polite' }, notice.text) : null,
            pending
              ? h('div', { className: 'mjj-upload-actions' },
                h('button', {
                  type: 'button', className: 'mjj-btn primary small',
                  disabled: busy, onClick: confirmPending,
                }, pendingActionLabel),
                h('button', {
                  type: 'button', className: 'mjj-btn ghost small',
                  disabled: busy, onClick: cancelPending,
                }, T('common.cancel')))
              : null),
          h('section', { className: 'mjj-panel' },
            h('div', { className: 'mjj-panel-head' },
              h('h2', { className: 'mjj-panel-title' }, T('setup.fields.title')),
              h('p', { className: 'mjj-panel-hint' }, T('setup.fields.hint'))),
            h('div', { className: 'mjj-fields' },
              field('name', 'setup.fields.name', 'setup.fields.placeholder.name'),
              field('targetRole', 'setup.fields.role', 'setup.fields.placeholder.role'),
              field('education', 'setup.fields.education', 'setup.fields.placeholder.education', { multiline: true, full: true, rows: 2, minHeight: 66 }),
              field('projects', 'setup.fields.projects', 'setup.fields.placeholder.projects', { multiline: true, full: true, rows: 4, minHeight: 108 }),
              field('internships', 'setup.fields.internships', 'setup.fields.placeholder.internships', { multiline: true, full: true, rows: 3, minHeight: 86 }),
              field('skills', 'setup.fields.skills', 'setup.fields.placeholder.skills', { multiline: true, full: true, rows: 2, minHeight: 66 })),
            h('div', { className: 'mjj-form-actions' },
              h('button', { type: 'button', className: 'mjj-btn primary', disabled: busy, onClick: handleStart },
                confirmStart ? T('setup.confirmRestartAction') : T('setup.start')),
              confirmStart
                ? h('button', {
                  type: 'button', className: 'mjj-btn ghost small',
                  disabled: busy, onClick: () => { setConfirmStart(false); setNotice(null); },
                }, T('common.cancel'))
                : null,
              h('div', { className: 'mjj-muted-small' }, T('setup.startNoResume')),
              h('div', { className: 'mjj-muted-small' }, T('setup.note')),
              h('div', { className: 'mjj-muted-small' }, T('setup.privacy'))))));
    }

    function InterviewScreen(props) {
      const { T, active, onActiveChange, onFinish, onExit, onDraft, onGenerate, onFallback } = props;
      const current = active.current;
      const [answer, setAnswer] = useState(() => (
        current && typeof current.draftAnswer === 'string' ? current.draftAnswer : ''
      ));
      const [pauses, setPauses] = useState(() => (
        current && Number(current.draftPauses) > 0 ? Number(current.draftPauses) : 0
      ));
      const [error, setError] = useState('');
      const [thinking, setThinking] = useState(false);
      const [now, setNow] = useState(Date.now());
      const lastInputRef = useRef(null);
      const answerRef = useRef(null);
      const previousStartRef = useRef(current ? current.questionStartedAt : 0);
      const mountedRef = useRef(true);
      const abortRef = useRef(null);
      const questionStart = current ? current.questionStartedAt : Date.now();
      const stage = active.stages[active.stageIndex];
      const stageId = stage ? stage.id : 'intro';

      useEffect(() => {
        if (previousStartRef.current === questionStart) return;
        previousStartRef.current = questionStart;
        setAnswer('');
        setPauses(0);
        setError('');
        lastInputRef.current = null;
      }, [questionStart]);

      useEffect(() => {
        if (answerRef.current) answerRef.current.focus();
      }, [questionStart]);

      useEffect(() => () => {
        mountedRef.current = false;
        if (abortRef.current) abortRef.current.abort();
      }, []);

      useEffect(() => {
        const id = window.setInterval(() => setNow(Date.now()), 500);
        return () => window.clearInterval(id);
      }, []);

      useEffect(() => {
        const id = window.setTimeout(() => {
          if (typeof onDraft === 'function') onDraft(answer, pauses);
        }, 300);
        return () => window.clearTimeout(id);
      }, [answer, pauses, onDraft]);

      if (!current || !stage) return null;

      const question = questionTextOf(T, current);
      const pausedMs = Number(active.pausedMs) || 0;
      const sessionElapsed = Math.max(0, now - active.startedAt - pausedMs);
      const questionElapsed = Math.max(0, (Number(current.accumulatedMs) || 0) + (now - questionStart));
      const answered = active.stages.reduce((n, item) => n + item.answers.length, 0);
      const questionNumber = answered + 1;

      const submit = async () => {
        if (thinking) return;
        const text = answer.trim();
        if (!text) {
          setError(T('interview.emptyError'));
          return;
        }
        const submitNow = Date.now();
        const recorded = appendAnswer(active, text, { now: submitNow, pauses });
        const stageBefore = active.stages[active.stageIndex];
        setThinking(true);
        setError('');
        const controller = new AbortController();
        abortRef.current = controller;
        let timeoutId = null;
        let decision = null;
        let usedFallback = false;
        try {
          timeoutId = window.setTimeout(() => controller.abort(), 15000);
          if (typeof onGenerate !== 'function') throw new Error('follow-up-unavailable');
          const payload = buildFollowUpRequest(recorded, recorded.stageIndex, T);
          const result = await onGenerate(payload, controller.signal);
          if (result && result.action === 'followup'
            && typeof result.question === 'string' && result.question.trim()
            && (Number(stageBefore.followUpsAsked) || 0) < 2) {
            decision = {
              mode: 'followup',
              questionKey: '',
              questionText: result.question.trim(),
              trigger: 'llm',
            };
          } else {
            decision = { mode: 'next' };
          }
        } catch (generationError) {
          if (!mountedRef.current) return;
          usedFallback = true;
        } finally {
          if (timeoutId !== null) window.clearTimeout(timeoutId);
          if (abortRef.current === controller) abortRef.current = null;
        }
        if (!mountedRef.current) return;
        let next;
        if (usedFallback || !decision) {
          next = ruleAdvance(recorded, Date.now());
          if (typeof onFallback === 'function') onFallback();
        } else {
          next = finishStep(recorded, decision, Date.now());
        }
        if (next.finished) onFinish(next);
        else onActiveChange(next);
      };

      const onChange = (event) => {
        const value = event.target.value;
        const ts = Date.now();
        if (value.trim().length > 0 && value.length > answer.length) {
          if (lastInputRef.current !== null && ts - lastInputRef.current > 3000) {
            setPauses((count) => count + 1);
          }
          lastInputRef.current = ts;
        }
        setAnswer(value);
        if (error) setError('');
      };

      const onKeyDown = (event) => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          void submit();
        }
      };

      return h('div', { className: 'mjj-interview-shell' },
        h('div', { className: 'mjj-interview-top' },
          h(Brand, { T, showSub: false }),
          h('span', { className: 'mjj-chip' }, T('mode.text')),
          h('button', {
            type: 'button', className: 'mjj-btn ghost small', disabled: thinking,
            onClick: () => onExit(answer, pauses),
          }, T('interview.exit'))),
        h('div', { className: 'mjj-meta-row' },
          h('span', { className: 'mjj-chip brand' }, T('interview.topic', { stage: T('segment.' + stageId) })),
          h('span', { className: 'mjj-chip' }, T('interview.questionNo', { n: questionNumber })),
          current.type === 'followup' ? h('span', { className: 'mjj-chip warn' }, T('interview.followup')) : null,
          h('span', { className: 'mjj-chip' }, T('interview.languageNote')),
          h('span', { className: 'mjj-spacer' }),
          h('span', { className: 'mjj-timer' }, T('interview.sessionTimer'), h('b', null, formatClock(sessionElapsed))),
          h('span', { className: 'mjj-timer' }, T('interview.questionTimer'), h('b', null, formatClock(questionElapsed)))),
        h('section', { className: 'mjj-question-card' },
          h('div', { className: 'mjj-interviewer' },
            h('div', { className: 'mjj-avatar' }, h(AvatarIcon)),
            h('div', null,
              h('div', { className: 'mjj-interviewer-name' }, T('interview.interviewer')),
              h('div', { className: 'mjj-interviewer-status' },
                thinking
                  ? T('interview.status.thinking')
                  : (answer.trim() ? T('interview.status.typing') : T('interview.status.waiting'))))),
          h('p', { className: 'mjj-question-text', 'aria-live': 'polite' }, question)),
        h('section', { className: 'mjj-answer-card' },
          h('label', { className: 'mjj-label', htmlFor: 'mjj-answer' }, T('interview.answerLabel')),
          h('textarea', {
            ref: answerRef,
            id: 'mjj-answer', className: 'mjj-textarea answer', value: answer,
            placeholder: T('interview.answerPlaceholder'),
            disabled: thinking, 'aria-busy': thinking ? 'true' : 'false',
            onChange, onKeyDown,
          }),
          thinking
            ? h('div', { className: 'mjj-thinking', role: 'status', 'aria-live': 'polite' },
              h('span', { className: 'mjj-thinking-dot', 'aria-hidden': 'true' }),
              T('interview.thinkingHint'))
            : null,
          error ? h('div', { className: 'mjj-error', role: 'alert' }, error) : null,
          h('div', { className: 'mjj-answer-foot' },
            h('span', { className: 'mjj-muted-small' }, T('interview.chars', { n: countChars(answer) })),
            h('span', { className: 'mjj-spacer' }),
            h('button', {
              type: 'button', className: 'mjj-btn primary',
              disabled: thinking || !answer.trim(), onClick: () => { void submit(); },
            }, thinking ? T('interview.thinking') : T('interview.submit')))),
        h('div', { className: 'mjj-muted mjj-center' }, T('interview.submitHint')));
    }

    function ReportScreen(props) {
      const {
        T, attempt, report, previousTotal, onAgain, onBack, onHome, onExportMd, onExportHtml, lang,
        backLabel, saved,
      } = props;
      const tierLabel = T('tier.' + report.tier);
      const topStage = report.stages.slice().sort((a, b) => b.lost - a.lost)[0];
      const topDim = ENGINE.primaryDimOf(topStage);
      const dimMax = { structure: 20, detail: 15, tolerance: 15, consistency: 10 };
      const conclusion = topStage.lost < 0.05
        ? T('report.conclusionNoGap', { score: report.total, tier: tierLabel })
        : T('report.conclusion', {
          score: report.total,
          tier: tierLabel,
          stage: T('segment.' + topStage.id),
          dim: T('dim.' + topDim),
          scorePart: formatScore(topStage[topDim]) + '/' + dimMax[topDim],
        });
      const delta = previousTotal === null || previousTotal === undefined ? null : report.total - previousTotal;
      const deltaNote = delta === null ? T('report.deltaFirst') : deltaText(T, delta);
      const deltaClass = delta > 0 ? ' up' : delta < 0 ? ' down' : '';
      const radarValues = [report.dims.structure, report.dims.detail, report.dims.tolerance, report.dims.expression];
      const radarLabels = [
        T('report.radar.structure'), T('report.radar.detail'), T('report.radar.tolerance'), T('report.radar.expression'),
      ];
      const breakdown = [
        { key: 'structure', label: T('report.breakdown.structure'), value: report.dims.structure, muted: false },
        { key: 'detail', label: T('report.breakdown.detail'), value: report.dims.detail, muted: false },
        { key: 'tolerance', label: T('report.breakdown.tolerance'), value: report.dims.tolerance, muted: false },
        { key: 'expression', label: T('report.breakdown.expression'), value: report.dims.expression, muted: true },
        { key: 'consistency', label: T('report.breakdown.consistency'), value: report.dims.consistency, muted: false },
      ];

      return h('div', { className: 'mjj-page' },
        h('div', { className: 'mjj-topbar' },
          h('button', { type: 'button', className: 'mjj-btn ghost', onClick: onBack }, '← ' + backLabel),
          h(Brand, { T, showSub: false }),
          h('div', { style: { marginLeft: 'auto' } }, h(Steps, { T, step: 3 }))),
        h('div', { className: 'mjj-section' },
          h('div', { className: 'mjj-eyebrow' }, T('report.step')),
          h('h1', { className: 'mjj-h1', style: { fontSize: 'clamp(26px, 2.8vw, 36px)', marginBottom: '8px' } }, T('report.title')),
          h('div', { className: 'mjj-muted' },
            T('report.mode'),
            ' · ',
            attempt.resume.targetRole ? T('report.export.target', { role: attempt.resume.targetRole }) : T('history.noRole'),
            ' · ',
            formatDate(attempt.completedAt || attempt.createdAt, lang))),
        h('section', { className: 'mjj-report-hero' },
          h('div', { className: 'mjj-score-block' },
            h('div', { className: 'mjj-score-label' }, T('report.scoreLabel')),
            h('div', { className: 'mjj-score-number' },
              report.total,
              h('span', { className: 'mjj-score-suffix' }, '/ 100')),
            h('div', { className: 'mjj-score-line' },
              h('span', { className: 'mjj-tier ' + report.tier }, tierLabel),
              h('span', { className: 'mjj-muted-small' + deltaClass }, deltaNote)),
            h('div', { className: 'mjj-score-formula' },
              T('report.contentFormula', { raw: formatScore(report.contentRaw), max: report.contentMax }))),
          h('div', { className: 'mjj-report-summary' },
            h('p', { className: 'mjj-conclusion' }, conclusion),
            h('p', { className: 'mjj-tier-meaning' }, T('tier.' + report.tier + '.meaning')),
            h('div', { className: 'mjj-advice' },
              h('div', { className: 'mjj-advice-label' }, T('report.primaryLabel')),
              h('p', { className: 'mjj-advice-text' }, T(report.primaryAdviceKey))),
            h('div', { className: 'mjj-chip' + (saved ? '' : ' danger') },
              T(saved ? 'report.saved' : 'report.notSaved')))),
        h('section', { className: 'mjj-section' },
          h('div', { className: 'mjj-section-head' },
            h('h2', { className: 'mjj-h2' }, T('report.weak.title')),
            h('span', { className: 'mjj-muted' }, T('report.weak.subtitle'))),
          h('div', { className: 'mjj-weak-grid' },
            report.weaknesses.map((weakness, index) => {
              const isStage = weakness.kind === 'stage';
              return h('article', {
                className: 'mjj-weak-card', key: weakness.kind + '-' + weakness.id,
              },
              h('div', { className: 'mjj-weak-head' },
                h('span', { className: 'mjj-weak-index' }, '0' + (index + 1)),
                h('div', { className: 'mjj-weak-title' },
                  isStage ? T('segment.' + weakness.id) : T('report.weak.performanceTitle')),
                h('span', { className: 'mjj-weak-lost' },
                  isStage
                    ? (weakness.lost < 0.05
                      ? T('report.weak.keep')
                      : T('report.weak.lost', { n: formatScore(weakness.lost) }))
                    : T('report.weak.performanceScore', { score: formatScore(weakness.score) }))),
              isStage
                ? h('div', { className: 'mjj-weak-dims' }, T('report.weak.contentDims', {
                  structure: formatScore(weakness.dims.structure),
                  detail: formatScore(weakness.dims.detail),
                  tolerance: formatScore(weakness.dims.tolerance),
                  consistency: formatScore(weakness.dims.consistency),
                }))
                : h(React.Fragment, null,
                  h('div', { className: 'mjj-weak-dims' }, T('report.weak.performanceDims', {
                    filler: formatScore(weakness.dims.filler),
                    pause: formatScore(weakness.dims.pause),
                  })),
                  h('div', { className: 'mjj-muted-small' }, T('report.weak.performanceTag')),
                  h('div', { className: 'mjj-muted-small' }, T('report.weak.performanceNote'))));
            })),
        ),
        h('section', { className: 'mjj-section' },
          h('div', { className: 'mjj-section-head' },
            h('h2', { className: 'mjj-h2' }, T('report.radar.title'))),
          h('div', { className: 'mjj-two-col' },
            h('div', { className: 'mjj-panel' },
              h(RadarChart, { values: radarValues, labels: radarLabels }),
              h('div', { className: 'mjj-muted-small', style: { textAlign: 'center' } }, T('report.radar.note'))),
            h('div', { className: 'mjj-panel' },
              h('h3', { className: 'mjj-panel-title' }, T('report.breakdown.title')),
              h('div', { className: 'mjj-breakdown' },
                breakdown.map((row) => h('div', { className: 'mjj-breakdown-row', key: row.key },
                  h('div', { className: 'mjj-breakdown-top' },
                    h('span', null, row.label),
                    h('span', null, Math.round(row.value) + '%')),
                  h('div', { className: 'mjj-bar' },
                    h('div', {
                      className: 'mjj-bar-fill' + (row.muted ? ' muted' : ''),
                      style: { width: ENGINE.clamp(row.value, 0, 100) + '%' },
                    }))))),
              h('div', { className: 'mjj-muted-small' }, T('report.breakdown.note'))))),
        h('section', { className: 'mjj-section' },
          h('div', { className: 'mjj-section-head' },
            h('h2', { className: 'mjj-h2' }, T('report.replay.title')),
            h('span', { className: 'mjj-muted' }, T('report.replay.note'))),
          h('div', { className: 'mjj-replay' },
            attempt.stages.map((stageAttempt, stageIndex) => {
              const stageReport = report.stages[stageIndex];
              const answers = stageAttempt.answers || [];
              return h('details', {
                className: 'mjj-replay-stage', key: stageAttempt.id,
                open: stageReport.id === topStage.id ? true : undefined,
              },
              h('summary', { className: 'mjj-replay-summary' },
                h('span', { className: 'mjj-replay-title' }, T('segment.' + stageReport.id)),
                h('span', { className: 'mjj-chip' }, T('report.replay.stageScore', {
                  earned: formatScore(stageReport.earned), weight: stageReport.weight,
                })),
                stageReport.followupsCount > 0
                  ? h('span', { className: 'mjj-chip brand' }, T('report.replay.followups', { n: stageReport.followupsCount }))
                  : null),
              h('div', { className: 'mjj-replay-body' },
                answers.length === 0
                  ? h('div', { className: 'mjj-muted' }, T('report.replay.empty'))
                  : answers.map((item, answerIndex) => {
                    const flags = (stageReport.flags && stageReport.flags[answerIndex]) || [];
                    const visibleFlags = flags.filter((flag) => flag !== 'pause');
                    return h('div', { className: 'mjj-replay-answer', key: answerIndex },
                      h('div', { className: 'mjj-replay-meta' },
                        h('span', { className: 'mjj-chip ' + (item.type === 'followup' ? 'brand' : '') },
                          item.type === 'followup' ? T('report.replay.followup') : T('report.replay.base')),
                        h('span', { className: 'mjj-muted-small' }, T('report.replay.duration', { time: formatClock(item.durationMs) })),
                        h('span', { className: 'mjj-muted-small' }, T('report.replay.pauses', { n: item.pauses || 0 })),
                        h('span', { className: 'mjj-muted-small' }, T('report.replay.chars', { n: countChars(item.answer) }))),
                      h('div', { className: 'mjj-replay-q' },
                        h('span', { className: 'mjj-replay-qmark' }, 'Q'),
                        questionTextOf(T, item)),
                      h('p', { className: 'mjj-replay-a' },
                        h('span', { className: 'mjj-replay-amark' }, 'A'),
                        item.answer),
                      visibleFlags.length > 0
                        ? h('div', { className: 'mjj-flags' },
                          visibleFlags.map((flag) => h('span', {
                            key: flag,
                            className: 'mjj-chip ' + (flag === 'vague' || flag === 'offTopic' ? 'danger' : 'warn'),
                          }, T('report.flags.' + flag))))
                        : null);
                  })));
            }))),
        h('section', { className: 'mjj-section' },
          h('div', { className: 'mjj-section-head' },
            h('h2', { className: 'mjj-h2' }, T('report.next.title')),
            h('span', { className: 'mjj-muted' }, T('report.next.note'))),
          h('div', { className: 'mjj-next-list' },
            report.nextQuestions.map((item, index) => h('div', { className: 'mjj-next-item', key: item.key + '-' + index },
              h('span', { className: 'mjj-next-index' }, '0' + (index + 1)),
              h('span', null, T(item.key, item.vars || {})))))),
        h('div', { className: 'mjj-export-row' },
          h('button', { type: 'button', className: 'mjj-btn primary', onClick: onAgain }, T('report.actions.again')),
          h('button', { type: 'button', className: 'mjj-btn secondary', onClick: onExportMd }, T('report.actions.exportMd')),
          h('button', { type: 'button', className: 'mjj-btn secondary', onClick: onExportHtml }, T('report.actions.exportHtml')),
          h('span', { className: 'mjj-spacer' }),
          h('button', { type: 'button', className: 'mjj-btn ghost', onClick: onHome }, T('report.actions.home'))),
        h('footer', { className: 'mjj-footer' },
          T('report.footer'),
          hasResume(attempt.resume) ? null : h(React.Fragment, null, h('br'), T('report.noResume'))));
    }

    function HistoryScreen(props) {
      const { T, entries, onOpen, onDelete, onClear, onBack, onStart, lang } = props;
      const [confirmId, setConfirmId] = useState(null);
      const [confirmClear, setConfirmClear] = useState(false);

      return h('div', { className: 'mjj-page' },
        h('div', { className: 'mjj-topbar' },
          h('button', { type: 'button', className: 'mjj-btn ghost', onClick: onBack }, '← ' + T('common.back')),
          h(Brand, { T, showSub: false })),
        h('div', { className: 'mjj-section-head' },
          h('div', null,
            h('h1', { className: 'mjj-h1', style: { fontSize: 'clamp(26px, 2.8vw, 36px)', marginBottom: '8px' } }, T('history.title')),
            h('p', { className: 'mjj-muted', style: { margin: 0 } }, T('history.subtitle'))),
          entries.length > 0
            ? h('button', {
              type: 'button', className: 'mjj-btn danger small',
              onClick: () => {
                if (confirmClear) {
                  setConfirmClear(false);
                  onClear();
                } else {
                  setConfirmClear(true);
                }
              },
            }, confirmClear ? T('history.clearConfirm') : T('history.clearAll'))
            : null),
        entries.length === 0
          ? h('div', { className: 'mjj-section' },
            h('div', { className: 'mjj-empty' },
              h('div', { className: 'mjj-empty-title' }, T('history.empty.title')),
              h('p', { className: 'mjj-empty-text' }, T('history.empty.body')),
              h('button', { type: 'button', className: 'mjj-btn primary', onClick: onStart }, T('history.start'))))
          : h('div', { className: 'mjj-section mjj-history-list' },
            entries.map(({ attempt, report }, index) => {
              const older = entries[index + 1];
              const delta = older ? report.total - older.report.total : null;
              const confirming = confirmId === attempt.id;
              return h('div', { className: 'mjj-history-row', key: attempt.id },
                h('div', { className: 'mjj-history-score' },
                  h('b', null, report.total),
                  h('span', { className: 'mjj-tier ' + report.tier }, T('tier.' + report.tier))),
                h('div', { className: 'mjj-history-main' },
                  h('div', { className: 'mjj-history-title' },
                    T('history.attempt', {
                      n: Number.isFinite(Number(attempt.ordinal)) && Number(attempt.ordinal) > 0
                        ? Number(attempt.ordinal)
                        : entries.length - index,
                    })),
                  h('div', { className: 'mjj-history-meta' },
                    attempt.resume.targetRole ? T('history.role', { role: attempt.resume.targetRole }) : T('history.noRole')),
                  h('div', { className: 'mjj-history-meta' },
                    [attempt.resume.name, formatDate(attempt.completedAt || attempt.createdAt, lang), deltaText(T, delta)]
                      .filter(Boolean).join(' · '))),
                h('div', { className: 'mjj-history-actions' },
                  confirming
                    ? h(React.Fragment, null,
                      h('span', { className: 'mjj-muted-small' }, T('history.confirmDelete')),
                      h('button', {
                        type: 'button', className: 'mjj-btn danger small',
                        onClick: () => { setConfirmId(null); onDelete(attempt.id); },
                      }, T('history.delete')),
                      h('button', {
                        type: 'button', className: 'mjj-btn ghost small',
                        onClick: () => setConfirmId(null),
                      }, T('history.cancel')))
                    : h(React.Fragment, null,
                      h('button', {
                        type: 'button', className: 'mjj-btn secondary small',
                        onClick: () => onOpen(attempt.id),
                      }, T('history.open')),
                      h('button', {
                        type: 'button', className: 'mjj-btn ghost small',
                        onClick: () => setConfirmId(attempt.id),
                      }, T('history.delete')))));
            })));
    }

    function AboutScreen(props) {
      const { T, onBack } = props;
      return h('div', { className: 'mjj-page mjj-page-narrow' },
        h('div', { className: 'mjj-topbar' },
          h('button', { type: 'button', className: 'mjj-btn ghost', onClick: onBack }, '← ' + T('common.back')),
          h(Brand, { T, showSub: false })),
        h('div', { className: 'mjj-section' },
          h('h1', { className: 'mjj-h1', style: { fontSize: 'clamp(26px, 2.8vw, 36px)', marginBottom: '8px' } }, T('about.title')),
          h('p', { className: 'mjj-lead' }, T('about.lead'))),
        h('section', { className: 'mjj-section' },
          h('div', { className: 'mjj-section-head' },
            h('h2', { className: 'mjj-h2' }, T('about.principle.title'))),
          h('div', { className: 'mjj-grid-3' },
            [1, 2, 3].map((n) => h('article', { className: 'mjj-card', key: n },
              h('div', { className: 'mjj-principle-num' }, '0' + n),
              h('h3', { className: 'mjj-card-title' }, T('about.p' + n + '.title')),
              h('p', { className: 'mjj-card-text' }, T('about.p' + n + '.body')))))),
        h('section', { className: 'mjj-section' },
          h('div', { className: 'mjj-panel' },
            h('h2', { className: 'mjj-panel-title' }, T('about.score.title')),
            h('p', { className: 'mjj-card-text' }, T('about.score.body')),
            h('p', { className: 'mjj-card-text' }, T('about.score.dims')),
            h('p', { className: 'mjj-card-text' }, T('about.score.performance')),
            h('p', { className: 'mjj-card-text' }, T('about.score.ties')))),
        h('section', { className: 'mjj-section' },
          h('div', { className: 'mjj-two-col' },
            h('div', { className: 'mjj-panel' },
              h('h2', { className: 'mjj-panel-title' }, T('about.tier.title')),
              h('ul', { className: 'mjj-about-list' },
                ['strong', 'qualified', 'edge', 'fail'].map((tier) => h('li', { key: tier }, T('about.tier.' + tier))))),
            h('div', { className: 'mjj-panel' },
              h('h2', { className: 'mjj-panel-title' }, T('about.red.title')),
              h('ul', { className: 'mjj-about-list' },
                [1, 2, 3, 4].map((n) => h('li', { key: n }, T('about.red.' + n))))))),
        h('section', { className: 'mjj-section' },
          h('div', { className: 'mjj-about-callout' }, T('report.footer'))),
        h('section', { className: 'mjj-section' },
          h('div', { className: 'mjj-panel' },
            h('h2', { className: 'mjj-panel-title' }, T('about.version.title')),
            h('p', { className: 'mjj-card-text' }, T('about.version.body')))),
        h('footer', { className: 'mjj-footer' }, T('home.privacy')));
    }

    function buildMarkdownReport(attempt, report, T, lang) {
      const lines = [];
      const questionOf = (item) => questionTextOf(T, item);
      const role = attempt.resume.targetRole || T('report.export.unknownRole');
      const isZh = /^zh/i.test(lang || '');
      const labelSep = isZh ? '：' : ':';
      const parenL = isZh ? '（' : ' (';
      const parenR = isZh ? '）' : ')';
      lines.push('# ' + T('report.export.mdTitle'));
      lines.push('');
      lines.push('- ' + T('report.export.generated', { time: formatDate(attempt.completedAt || attempt.createdAt, lang) }));
      lines.push('- ' + T('report.export.target', { role }));
      lines.push('');
      lines.push('## ' + T('report.export.score') + labelSep + ' ' + report.total + ' / 100 · ' + T('tier.' + report.tier));
      lines.push('');
      lines.push(T('tier.' + report.tier + '.meaning'));
      lines.push('');
      lines.push('**' + T('report.primaryLabel') + labelSep + '** ' + T(report.primaryAdviceKey));
      lines.push('');
      lines.push('## ' + T('report.export.weak'));
      lines.push('');
      report.weaknesses.forEach((weakness, index) => {
        const name = weakness.kind === 'stage' ? T('segment.' + weakness.id) : T('report.weak.performanceTitle');
        const amount = weakness.kind === 'stage'
          ? (weakness.lost < 0.05
            ? T('report.weak.keep')
            : T('report.weak.lost', { n: formatScore(weakness.lost) }))
          : T('report.weak.performanceScore', { score: formatScore(weakness.score) });
        lines.push((index + 1) + '. **' + name + '** — ' + amount);
        if (weakness.kind === 'stage') {
          lines.push('   - ' + T('report.weak.contentDims', {
            structure: formatScore(weakness.dims.structure),
            detail: formatScore(weakness.dims.detail),
            tolerance: formatScore(weakness.dims.tolerance),
            consistency: formatScore(weakness.dims.consistency),
          }));
        } else {
          lines.push('   - ' + T('report.weak.performanceDims', {
            filler: formatScore(weakness.dims.filler),
            pause: formatScore(weakness.dims.pause),
          }));
          lines.push('   - ' + T('report.weak.performanceNote'));
        }
      });
      lines.push('');
      lines.push('## ' + T('report.export.radar'));
      lines.push('');
      lines.push('- ' + T('report.radar.structure') + labelSep + ' ' + Math.round(report.dims.structure) + '%');
      lines.push('- ' + T('report.radar.detail') + labelSep + ' ' + Math.round(report.dims.detail) + '%');
      lines.push('- ' + T('report.radar.tolerance') + labelSep + ' ' + Math.round(report.dims.tolerance) + '%');
      lines.push('- ' + T('report.radar.expression') + labelSep + ' ' + Math.round(report.dims.expression) + '%'
        + parenL + T('report.weak.performanceTag') + parenR);
      lines.push('');
      lines.push('> ' + T('report.radar.note'));
      lines.push('');
      lines.push('## ' + T('report.export.replay'));
      lines.push('');
      let questionNo = 0;
      attempt.stages.forEach((stageAttempt, stageIndex) => {
        const stageReport = report.stages[stageIndex];
        lines.push('### ' + T('segment.' + stageReport.id) + ' — ' + T('report.replay.stageScore', {
          earned: formatScore(stageReport.earned), weight: stageReport.weight,
        }));
        lines.push('');
        stageAttempt.answers.forEach((item) => {
          questionNo += 1;
          lines.push('**Q' + questionNo + ' · ' + (item.type === 'followup' ? T('report.replay.followup') : T('report.replay.base')) + labelSep + '** ' + questionOf(item));
          lines.push('');
          lines.push('**A' + labelSep + '** ' + item.answer);
          lines.push('');
          lines.push('_' + T('report.replay.duration', { time: formatClock(item.durationMs) })
            + ' · ' + T('report.replay.pauses', { n: item.pauses || 0 })
            + ' · ' + T('report.replay.chars', { n: countChars(item.answer) }) + '_');
          lines.push('');
        });
      });
      lines.push('## ' + T('report.export.next'));
      lines.push('');
      report.nextQuestions.forEach((item, index) => {
        lines.push((index + 1) + '. ' + T(item.key, item.vars || {}));
      });
      lines.push('');
      lines.push('---');
      lines.push('');
      lines.push(T('report.footer'));
      return lines.join('\n');
    }

    function buildHtmlReport(attempt, report, T, lang) {
      const esc = escapeHtml;
      const role = attempt.resume.targetRole || T('report.export.unknownRole');
      const weakHtml = report.weaknesses.map((weakness, index) => {
        const name = weakness.kind === 'stage' ? T('segment.' + weakness.id) : T('report.weak.performanceTitle');
        const amount = weakness.kind === 'stage'
          ? (weakness.lost < 0.05
            ? T('report.weak.keep')
            : T('report.weak.lost', { n: formatScore(weakness.lost) }))
          : T('report.weak.performanceScore', { score: formatScore(weakness.score) });
        const dims = weakness.kind === 'stage'
          ? T('report.weak.contentDims', {
            structure: formatScore(weakness.dims.structure), detail: formatScore(weakness.dims.detail),
            tolerance: formatScore(weakness.dims.tolerance), consistency: formatScore(weakness.dims.consistency),
          })
          : T('report.weak.performanceDims', {
            filler: formatScore(weakness.dims.filler), pause: formatScore(weakness.dims.pause),
          });
        return '<li><strong>' + esc(name) + '</strong> — ' + esc(amount)
          + '<br><span class="muted">' + esc(dims) + '</span></li>';
      }).join('');
      let qNo = 0;
      const replayHtml = attempt.stages.map((stageAttempt, stageIndex) => {
        const stageReport = report.stages[stageIndex];
        const answersHtml = stageAttempt.answers.map((item) => {
          qNo += 1;
          return '<div class="qa"><div class="q"><span class="badge">Q' + qNo + ' · '
            + esc(item.type === 'followup' ? T('report.replay.followup') : T('report.replay.base')) + '</span> '
            + esc(questionTextOf(T, item)) + '</div><div class="a">' + esc(item.answer) + '</div>'
            + '<div class="meta">' + esc(T('report.replay.duration', { time: formatClock(item.durationMs) }))
            + ' · ' + esc(T('report.replay.pauses', { n: item.pauses || 0 }))
            + ' · ' + esc(T('report.replay.chars', { n: countChars(item.answer) })) + '</div></div>';
        }).join('');
        return '<section class="stage"><h3>' + esc(T('segment.' + stageReport.id)) + ' <span class="muted">('
          + esc(T('report.replay.stageScore', { earned: formatScore(stageReport.earned), weight: stageReport.weight }))
          + ')</span></h3>' + answersHtml + '</section>';
      }).join('');
      const nextHtml = report.nextQuestions.map((item) => '<li>' + esc(T(item.key, item.vars || {})) + '</li>').join('');
      const htmlTopStage = report.stages.slice().sort((a, b) => b.lost - a.lost)[0];
      const htmlTopDim = ENGINE.primaryDimOf(htmlTopStage);
      const htmlDimMax = { structure: 20, detail: 15, tolerance: 15, consistency: 10 };
      const htmlConclusion = htmlTopStage.lost < 0.05
        ? T('report.conclusionNoGap', { score: report.total, tier: T('tier.' + report.tier) })
        : T('report.conclusion', {
          score: report.total,
          tier: T('tier.' + report.tier),
          stage: T('segment.' + htmlTopStage.id),
          dim: T('dim.' + htmlTopDim),
          scorePart: formatScore(htmlTopStage[htmlTopDim]) + '/' + htmlDimMax[htmlTopDim],
        });
      return '<!doctype html><html lang="' + esc(lang || 'zh') + '"><head><meta charset="utf-8">'
        + '<meta name="viewport" content="width=device-width, initial-scale=1">'
        + '<title>' + esc(T('report.export.mdTitle')) + '</title><style>'
        + 'body{margin:0;padding:36px 20px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;line-height:1.7;color:#1f2937;background:#f6f7fb}'
        + 'main{max-width:820px;margin:0 auto;background:#fff;border-radius:16px;padding:32px 36px;box-shadow:0 10px 30px rgba(15,23,42,.08)}'
        + 'h1{font-size:26px;margin:0 0 6px}h2{font-size:18px;margin:28px 0 10px}h3{font-size:15px;margin:18px 0 8px}'
        + '.head{display:flex;flex-wrap:wrap;gap:16px;align-items:baseline;border-bottom:1px solid #e5e7eb;padding-bottom:18px;margin-bottom:8px}'
        + '.score{font-size:56px;line-height:1;font-weight:700;color:#4d6bfe}.tier{font-weight:600}.muted{color:#6b7280;font-size:13px}'
        + '.advice{margin:14px 0;padding:14px 16px;border-radius:12px;background:#f2f5ff;border:1px solid #dbe3ff}'
        + '.qa{border-top:1px solid #eef0f4;padding:14px 0}.q{font-weight:600}.a{white-space:pre-wrap;margin:6px 0}.meta{font-size:12px;color:#6b7280}'
        + '.badge{display:inline-block;padding:1px 8px;border-radius:999px;background:#eef2ff;color:#4d6bfe;font-size:12px;font-weight:600}'
        + '.stage{padding-bottom:4px}ul{padding-left:22px}li{margin:6px 0}footer{margin-top:28px;padding-top:14px;border-top:1px solid #e5e7eb;color:#6b7280;font-size:12px}'
        + '@media print{body{padding:0;background:#fff}main{box-shadow:none;border-radius:0;padding:0;max-width:none}}'
        + '</style></head><body><main>'
        + '<h1>' + esc(T('report.export.mdTitle')) + '</h1>'
        + '<div class="muted">' + esc(T('report.export.generated', { time: formatDate(attempt.completedAt || attempt.createdAt, lang) }))
        + ' · ' + esc(T('report.export.target', { role })) + '</div>'
        + '<div class="head"><div><div class="muted">' + esc(T('report.scoreLabel')) + '</div><div class="score">' + report.total + ' / 100</div></div>'
        + '<div class="tier">' + esc(T('tier.' + report.tier)) + '</div></div>'
        + '<p>' + esc(htmlConclusion) + '</p>'
        + '<p class="muted">' + esc(T('tier.' + report.tier + '.meaning')) + '</p>'
        + '<div class="advice"><strong>' + esc(T('report.primaryLabel')) + '</strong><br>' + esc(T(report.primaryAdviceKey)) + '</div>'
        + '<h2>' + esc(T('report.weak.title')) + '</h2><ol>' + weakHtml + '</ol>'
        + '<h2>' + esc(T('report.radar.title')) + '</h2><ul>'
        + '<li>' + esc(T('report.radar.structure')) + ': ' + Math.round(report.dims.structure) + '%</li>'
        + '<li>' + esc(T('report.radar.detail')) + ': ' + Math.round(report.dims.detail) + '%</li>'
        + '<li>' + esc(T('report.radar.tolerance')) + ': ' + Math.round(report.dims.tolerance) + '%</li>'
        + '<li>' + esc(T('report.radar.expression')) + ': ' + Math.round(report.dims.expression) + '%</li></ul>'
        + '<h2>' + esc(T('report.replay.title')) + '</h2>' + replayHtml
        + '<h2>' + esc(T('report.next.title')) + '</h2><ol>' + nextHtml + '</ol>'
        + '<footer>' + esc(T('report.footer')) + '<br>' + esc(T('report.export.printHint')) + '</footer>'
        + '</main></body></html>';
    }

    function App(props) {
      const locale = props.locale;
      const connection = props.connection;
      const [, setRevision] = useState(0);
      const translate = useMemo(() => (
        locale && typeof locale.bind === 'function'
          ? locale.bind(NS)
          : (key) => ZH[key] || key
      ), [locale]);
      const T = useCallback((key, vars) => {
        let value = translate(key);
        if (value === key && ZH[key]) value = ZH[key];
        return fillTemplate(value, vars);
      }, [translate]);
      const lang = locale && typeof locale.getLocale === 'function'
        ? String((locale.getLocale() || {}).active || 'zh')
        : 'zh';

      const initialDraft = useMemo(() => loadDraft(), []);
      const [screen, setScreen] = useState('home');
      const [attempts, setAttempts] = useState(() => loadAttempts());
      const [active, setActive] = useState(initialDraft);
      const [resume, setResume] = useState(() => {
        if (initialDraft && initialDraft.resume) return { ...emptyResume(), ...initialDraft.resume };
        const saved = loadSavedResume();
        return { ...emptyResume(), ...(saved || {}) };
      });
      const [currentId, setCurrentId] = useState(null);
      const [attemptsSaved, setAttemptsSaved] = useState(true);
      const [reportOrigin, setReportOrigin] = useState('home');
      const [toast, setToast] = useState(null);
      const toastTimer = useRef(null);
      const storageWarned = useRef(false);
      const rootRef = useRef(null);

      useEffect(() => {
        if (!locale || typeof locale.subscribe !== 'function') return undefined;
        return locale.subscribe(() => setRevision((value) => value + 1));
      }, [locale]);

      const notify = useCallback((message) => {
        setToast(message);
        if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
        toastTimer.current = window.setTimeout(() => {
          setToast(null);
          toastTimer.current = null;
        }, 3200);
      }, []);

      const generateFollowUp = useCallback(async (payload, signal) => {
        const rpc = connection && connection.rpc;
        if (!rpc || typeof rpc.call !== 'function') {
          throw new Error('connection-unavailable');
        }
        const result = await rpc.call(LLM_RPC_CHANNEL, LLM_RPC_ENDPOINT, payload, signal);
        if (result && result.ok === true) return result.value;
        const error = new Error(result && result.error && result.error.message
          ? result.error.message : 'follow-up-request-failed');
        if (result && result.error && result.error.code) error.code = result.error.code;
        throw error;
      }, [connection]);

      const handleLlmFallback = useCallback(() => {
        notify(T('interview.llmFallback'));
      }, [notify, T]);

      useEffect(() => () => {
        if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
      }, []);

      useEffect(() => {
        const ok = safeSet(KEYS.attempts, JSON.stringify(attempts));
        setAttemptsSaved(ok);
        if (!ok && !storageWarned.current) {
          storageWarned.current = true;
          notify(T('toast.storageError'));
        }
      }, [attempts, notify, T]);

      useEffect(() => {
        if (active && !active.finished) {
          if (!safeSet(KEYS.draft, JSON.stringify(active)) && !storageWarned.current) {
            storageWarned.current = true;
            notify(T('toast.storageError'));
          }
        } else {
          safeRemove(KEYS.draft);
        }
      }, [active, notify, T]);

      useEffect(() => {
        if (!safeSet(KEYS.resume, JSON.stringify(resume)) && !storageWarned.current) {
          storageWarned.current = true;
          notify(T('toast.storageError'));
        }
      }, [resume, notify, T]);

      useEffect(() => {
        if (!rootRef.current) return;
        rootRef.current.scrollTop = 0;
        if (screen === 'interview') return;
        const heading = rootRef.current.querySelector('h1, h2');
        if (heading) {
          heading.setAttribute('tabindex', '-1');
          heading.focus({ preventScroll: true });
        }
      }, [screen, currentId]);

      const reports = useMemo(() => {
        const map = new Map();
        for (const attempt of attempts) {
          try {
            map.set(attempt.id, buildReport(attempt));
          } catch (error) {
            if (typeof console !== 'undefined') console.error('mianjing: failed to build report', error);
          }
        }
        return map;
      }, [attempts]);

      const currentAttempt = useMemo(
        () => attempts.find((attempt) => attempt.id === currentId) || null,
        [attempts, currentId],
      );
      const currentReport = currentAttempt ? (reports.get(currentAttempt.id) || null) : null;
      const currentIndex = currentAttempt ? attempts.findIndex((attempt) => attempt.id === currentAttempt.id) : -1;
      const previousAttempt = currentIndex >= 0 ? attempts[currentIndex + 1] : null;
      const previousReport = previousAttempt ? reports.get(previousAttempt.id) : null;
      const historyEntries = attempts
        .map((attempt) => ({ attempt, report: reports.get(attempt.id) }))
        .filter((entry) => entry.report);

      useEffect(() => {
        if (screen === 'report' && currentId !== null && !currentAttempt) setScreen('home');
      }, [screen, currentId, currentAttempt]);

      const startNew = () => setScreen('setup');
      const handleStart = (resumeData) => {
        const cleaned = cleanResume(resumeData);
        const nextOrdinal = attempts.reduce((max, item) => Math.max(max, Number(item.ordinal) || 0), 0) + 1;
        const next = { ...createAttempt(cleaned, Date.now()), ordinal: nextOrdinal };
        setResume(cleaned);
        setActive(next);
        setScreen('interview');
      };
      const handleContinue = () => {
        if (!active || !active.current) return;
        const now = Date.now();
        const away = Number(active.pausedAt) > 0 ? Math.max(0, now - Number(active.pausedAt)) : 0;
        setActive({
          ...active,
          pausedAt: null,
          pausedMs: (Number(active.pausedMs) || 0) + away,
          current: {
            ...active.current,
            questionStartedAt: now,
            accumulatedMs: Number(active.current.accumulatedMs) || 0,
          },
        });
        setScreen('interview');
      };
      const handleDraft = useCallback((text, pauses) => {
        setActive((prev) => {
          if (!prev || !prev.current) return prev;
          if (prev.current.draftAnswer === text && prev.current.draftPauses === pauses) return prev;
          return {
            ...prev,
            current: { ...prev.current, draftAnswer: text, draftPauses: pauses },
          };
        });
      }, []);
      const handleExit = (text, pauses) => {
        if (!active || !active.current) {
          setScreen('home');
          return;
        }
        const now = Date.now();
        const elapsed = Math.max(0, now - (Number(active.current.questionStartedAt) || now));
        const next = {
          ...active,
          pausedAt: now,
          current: {
            ...active.current,
            questionStartedAt: now,
            accumulatedMs: (Number(active.current.accumulatedMs) || 0) + elapsed,
            draftAnswer: text,
            draftPauses: pauses,
          },
        };
        setActive(next);
        const ok = safeSet(KEYS.draft, JSON.stringify(next));
        setScreen('home');
        notify(ok ? T('interview.exitDone') : T('toast.storageError'));
      };
      const handleFinish = (next) => {
        const nextAttempts = [next, ...attempts];
        const ok = safeSet(KEYS.attempts, JSON.stringify(nextAttempts));
        setAttempts(nextAttempts);
        setAttemptsSaved(ok);
        setActive(null);
        setCurrentId(next.id);
        setReportOrigin('home');
        setScreen('report');
        notify(ok ? T('report.saved') : T('toast.storageError'));
      };
      const handleOpenReport = (id, origin) => {
        setReportOrigin(origin || 'home');
        setCurrentId(id);
        setScreen('report');
      };
      const handleReportBack = () => {
        if (reportOrigin === 'history') {
          setScreen('history');
        } else {
          setCurrentId(null);
          setScreen('home');
        }
      };
      const handleDelete = (id) => {
        setAttempts((prev) => prev.filter((attempt) => attempt.id !== id));
        if (currentId === id) setCurrentId(null);
      };
      const handleClear = () => {
        setAttempts([]);
        setCurrentId(null);
      };
      const handleAgain = () => {
        if (currentAttempt) setResume(cleanResume(currentAttempt.resume));
        setScreen('setup');
      };
      const handleExportMd = () => {
        if (!currentAttempt || !currentReport) return;
        const markdown = buildMarkdownReport(currentAttempt, currentReport, T, lang);
        const stamp = new Date(currentAttempt.completedAt || currentAttempt.createdAt).toISOString().slice(0, 10);
        downloadFile('mianjing-report-' + stamp + '.md', markdown, 'text/markdown;charset=utf-8');
      };
      const handleExportHtml = () => {
        if (!currentAttempt || !currentReport) return;
        const html = buildHtmlReport(currentAttempt, currentReport, T, lang);
        const stamp = new Date(currentAttempt.completedAt || currentAttempt.createdAt).toISOString().slice(0, 10);
        downloadFile('mianjing-report-' + stamp + '.html', html, 'text/html;charset=utf-8');
      };

      let content;
      if (screen === 'setup') {
        content = h(SetupScreen, {
          T, resume, setResume, onStart: () => handleStart(resume), onBack: () => setScreen('home'),
          hasUnfinishedDraft: !!(active && !active.finished),
        });
      } else if (screen === 'interview' && active) {
        content = h(InterviewScreen, {
          key: active.current ? active.current.questionStartedAt : 'interview',
          T, active,
          onActiveChange: (next) => setActive(next),
          onFinish: handleFinish,
          onExit: handleExit,
          onDraft: handleDraft,
          onGenerate: generateFollowUp,
          onFallback: handleLlmFallback,
        });
      } else if (screen === 'report' && currentAttempt && currentReport) {
        content = h(ReportScreen, {
          T, attempt: currentAttempt, report: currentReport,
          previousTotal: previousReport ? previousReport.total : null,
          onAgain: handleAgain,
          onBack: handleReportBack,
          backLabel: T(reportOrigin === 'history' ? 'common.back' : 'common.backHome'),
          onHome: () => {
            setCurrentId(null);
            setScreen('home');
          },
          onExportMd: handleExportMd,
          onExportHtml: handleExportHtml,
          saved: attemptsSaved,
          lang,
        });
  } else if (screen === 'history') {
        content = h(HistoryScreen, {
          T, entries: historyEntries, lang,
          onOpen: (id) => handleOpenReport(id, 'history'),
          onDelete: handleDelete,
          onClear: handleClear,
          onBack: () => setScreen('home'),
          onStart: startNew,
        });
      } else if (screen === 'about') {
        content = h(AboutScreen, { T, onBack: () => setScreen('home') });
      } else {
        content = h(HomeScreen, {
          T, attempts, reports, active, lang,
          onStart: startNew,
          onContinue: handleContinue,
          onOpenReport: (id) => handleOpenReport(id, 'home'),
          onGoHistory: () => setScreen('history'),
          onGoAbout: () => setScreen('about'),
        });
      }

      return h(React.Fragment, null,
        h('style', null, CSS),
        h('div', { className: 'mjj-root', ref: rootRef, 'data-mianjing-root': '' },
          content,
          toast ? h('div', { className: 'mjj-toast', role: 'status', 'aria-live': 'polite' }, toast) : null));
    }

    return { inject: ['slots', 'locale', 'connection'], apply };

    function apply(ctx) {
      const MainPanel = () => h(App, { locale: ctx.locale, connection: ctx.connection });
      ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'mianjing: dictionaries');
      ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        locale: NS,
      }, MainPanel)), 'mianjing: main panel');
      ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 15,
        locale: NS,
        label: () => ctx.locale.bind(NS)('brand.title'),
      }, SidebarIcon)), 'mianjing: sidebar entry');
    }
  },
});
