/*
 * voca 2.0 — 语义流引擎（三层树）
 *   expression 上位：固定表达 / 语义框架
 *   node       中层：具体项（瑜伽、跑步、理发店…），带自己的 children
 *   child      下层：这个具体项自己的下位词
 * 两条通路：本地语义库（离线、轮转保新鲜）｜ LLM（按同一棵树的 JSON 输出）
 */
window.VocaEngine = (function () {
  var LEX = window.VOCA_LEXICON;
  var picked = Object.create(null);   // topicId -> {bucket: [已用过的 en]}
  var lastTopicId = null;
  var llm = null;

  var TYPE_ORDER = ['expression', 'node', 'child'];

  var GENERIC_SAY = [
    ['Tell me a bit more about that — what made you feel that way?', '再多说一点，是什么让你有这种感觉？'],
    ['I\'d say it comes down to how much time you\'ve got, to be honest.', '老实说，我觉得这取决于你有多少时间。']
  ];

  function norm(s) {
    return String(s || '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
  }

  function hasWord(hay, needle) {
    if (!needle) return false;
    if (/^[a-z0-9' -]+$/.test(needle)) {
      var esc = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp('(^|[^a-z])' + esc + '([^a-z]|$)', 'i').test(hay);
    }
    return hay.indexOf(needle) !== -1;
  }

  function store(id) {
    if (!picked[id]) picked[id] = {};
    return picked[id];
  }

  /* 轮转取值：同一话题连续说话时每轮都吐新词，而不是重复同四个 */
  function rotate(topicId, bucket, list, count) {
    if (!list || !list.length) return [];
    var st = store(topicId);
    var used = st[bucket] || (st[bucket] = []);
    var fresh = list.filter(function (p) { return used.indexOf(p[0]) === -1; });
    if (fresh.length < count) {
      used.length = 0;
      fresh = list.slice();
    }
    var out = fresh.slice(0, count);
    out.forEach(function (p) { used.push(p[0]); });
    return out;
  }

  function scoreTopic(topic, text) {
    var s = 0;
    if (!text) return 0;
    topic.keys.forEach(function (k) {
      var kk = k.toLowerCase(), hits = 0, rest = text, idx;
      while ((idx = rest.indexOf(kk)) !== -1) { hits++; rest = rest.slice(idx + kk.length); }
      if (hits) s += hits * (k.length > 4 ? 1.6 : 1);
    });
    return s;
  }

  function pickTopic(text, reference) {
    var t = norm(text), ref = norm(reference || '');
    var best = null, bestScore = 0;
    LEX.topics.forEach(function (topic) {
      var sc = scoreTopic(topic, t) + scoreTopic(topic, ref) * 0.5;
      if (sc > bestScore) { bestScore = sc; best = topic; }
    });
    if (best && bestScore >= 1) return best;
    if (lastTopicId) {
      var keep = LEX.topics.filter(function (x) { return x.id === lastTopicId; })[0];
      if (keep) return keep;
    }
    return null;
  }

  function matchNode(node, text) {
    var keys = node.keys && node.keys.length ? node.keys : [node.en];
    for (var i = 0; i < keys.length; i++) {
      if (hasWord(text, keys[i].toLowerCase())) return true;
    }
    return hasWord(text, node.en.toLowerCase());
  }

  function findUpgrade(text) {
    var t = norm(text);
    for (var i = 0; i < LEX.upgrades.length; i++) {
      var u = LEX.upgrades[i];
      if (hasWord(t, u[0])) return { from: u[0], to: u[1], zh: u[2] };
    }
    return null;
  }

  function childItems(node, limit) {
    return (node.children || []).slice(0, limit).map(function (c) {
      return { type: 'child', en: c[0], zh: c[1], parent: node.en };
    });
  }

  function localAnalyze(text, opts) {
    opts = opts || {};
    var topic = pickTopic(text, opts.reference);
    var pack = topic || LEX.general;
    var tid = pack.id || 'general';
    var pre = opts.preview ? 'p_' : '';
    var t = norm(text);
    var items = [];

    // 上位层：固定表达
    rotate(tid, pre + 'expr', pack.expr || [], 3).forEach(function (p) {
      items.push({ type: 'expression', en: p[0], zh: p[1] });
    });

    // 中层：先放这段话真正提到的具体项，再补齐
    var nodes = pack.nodes || [];
    var focused = nodes.filter(function (n) { return matchNode(n, t); }).slice(0, 2);
    var others = nodes.filter(function (n) { return focused.indexOf(n) === -1; });
    var pickedNodes = focused.slice();
    rotate(tid, pre + 'node', others.map(function (n) { return [n.en, n]; }), Math.max(0, 4 - pickedNodes.length))
      .forEach(function (r) { if (r[1]) pickedNodes.push(r[1]); });

    pickedNodes.forEach(function (n, i) {
      var autoOpen = i === 0;   // 最相关的那个自动摊开下位词，其余点开
      items.push({
        type: 'node',
        en: n.en,
        zh: n.zh,
        children: (n.children || []).map(function (c) { return { en: c[0], zh: c[1] }; }),
        expanded: autoOpen
      });
      if (autoOpen) childItems(n, 4).forEach(function (c) { items.push(c); });
    });

    if (topic) lastTopicId = topic.id;

    var say = rotate(tid, pre + 'say', (LEX.says && LEX.says[tid]) || [], 2);
    if (!say.length) say = GENERIC_SAY.slice();

    var focus = pickedNodes[0];
    var kids = focus ? (focus.children || []).slice(0, 2).map(function (c) { return c[0]; }).join(', ') : '';
    var kidZh = focus ? (focus.children || []).slice(0, 2).map(function (c) { return c[1]; }).join('、') : '';

    return {
      source: 'local',
      topic: { en: pack.en, zh: pack.zh },
      items: items,
      summary: {
        en: focus
          ? 'On ' + pack.en.toLowerCase() + ' — you\'re on ' + focus.en + (kids ? ' (' + kids + ').' : '.')
          : 'Picking up your sense group…',
        zh: focus ? '当前意群：' + pack.zh + ' → ' + focus.zh + (kidZh ? '（' + kidZh + '）' : '') : '正在解析你的意群…'
      },
      suggestions: say.map(function (p) { return { en: p[0], zh: p[1] }; }),
      upgrade: findUpgrade(text),
      translation: ''
    };
  }

  /* ---------------- LLM：同一棵树的 JSON ---------------- */

  var SYSTEM_PROMPT = [
    'Role: IELTS Real-time Speaking Assistant "Voca 2.0"（实时语义流解析引擎，不是话题联想器）。',
    '用户给的是考生口语里的一个意群（可能有口误、重复、半句）。任务是解析这段话的语义颗粒度，并给出能立刻说出口的地道表达。',
    '',
    '硬性规则：',
    '1. 禁止只提取话题标签。先判断他这段话在讲什么、在解释什么、在举什么例子，再往下拆。',
    '2. 除 suggestions 外，所有字段只输出词组（expression / node / child），绝不输出完整句子。',
    '3. 负面清单：严禁雅思作文腔高频词（Inclement, Torrential, Consequently, Furthermore, Moreover, Therefore, In addition, Utilize, Commence, Purchase, Significant, Crucial, Nowadays, In conclusion）。',
    '4. 只输出母语者聊天时脱口而出的词（英式/澳式口语优先），不要同义词堆砌。',
    '5. 词必须有场景锚点：越具体越好，不要泛泛的 good/bad/thing。',
    '',
    '输出一棵三层树：',
    'expressions（上位层，3-5 条）：固定表达 / 语义框架，能整句说出口的地道说法，比如 stay in shape、get my heart rate up、it clears my head、weigh up the trade-offs。这一层是“根据语义解读出来”的抽象说法，不是名词。',
    'nodes（中层，3-5 个）：这段话里真正涉及的具体项（yoga、running、barbershop、the proposal、seaside town），带中英。',
    'nodes[].children（下层，每个 node 给 3-5 个）：这个具体项自己的下位词，比如 yoga → downward dog / vinyasa flow / hold a pose / a beginner\'s class；running → pace / shin splints / hit the wall。越具体越像本地人。',
    'upgrade：用户句子里有中式、啰嗦或作文腔的说法时给一个更地道的替换，没有就给空字符串。',
    'summary：一句话复述这段意群（英文 ≤ 14 词）+ 中文。',
    'suggestions：2 句他接下来可以继续说的完整英文口语句（8-16 词），要能接上他的话，带中文。',
    'translation：把原话翻成目标语言，口语化，不要逐字直译。',
    '',
    '只输出严格 JSON，不要 markdown，不要解释：',
    '{"topic":{"en":"","zh":""},',
    '"expressions":[{"en":"","zh":""}],',
    '"nodes":[{"en":"","zh":"","children":[{"en":"","zh":""}]}],',
    '"upgrade":{"from":"","to":"","zh":""},',
    '"summary":{"en":"","zh":""},',
    '"suggestions":[{"en":"","zh":""}],',
    '"translation":""}'
  ].join('\n');

  function buildUserPrompt(text, opts) {
    var parts = ['【意群原文 / sense group】\n' + text];
    if (opts.context) parts.push('【前面说过的话 / previous turns】\n' + opts.context);
    if (opts.targetLang && opts.targetLang !== 'None') parts.push('【translation 目标语言】' + opts.targetLang);
    if (opts.reference) parts.push('【上传的参考材料摘录 / reference】\n' + String(opts.reference).slice(0, 1200));
    if (opts.avoid && opts.avoid.length) parts.push('【云上已经出现过的词，尽量给新的】' + opts.avoid.slice(0, 24).join(', '));
    parts.push('现在输出 JSON。');
    return parts.join('\n\n');
  }

  function setLLM(cfg) { llm = cfg && cfg.key ? cfg : null; }
  function llmReady() { return !!llm; }
  function llmLabel() { return llm ? (llm.model || 'AI') : ''; }

  function endpoint(base) {
    var b = String(base || '').trim().replace(/\/+$/, '');
    if (!b) return '';
    if (/\/chat\/completions$/.test(b)) return b;
    return b + '/chat/completions';
  }

  function safeParse(raw) {
    var s = String(raw || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    var a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a === -1 || b === -1) throw new Error('模型没有返回 JSON');
    return JSON.parse(s.slice(a, b + 1));
  }

  function normalizeLLM(obj) {
    var items = [];
    (obj.expressions || []).slice(0, 5).forEach(function (e) {
      var en = (e.en || e.phrase || '').trim();
      if (en) items.push({ type: 'expression', en: en, zh: (e.zh || '').trim() });
    });

    var nodes = (obj.nodes || []).slice(0, 5);
    nodes.forEach(function (n, i) {
      var en = (n.en || n.word || '').trim();
      if (!en) return;
      var children = (n.children || []).slice(0, 5).map(function (c) {
        return { en: (c.en || c.word || '').trim(), zh: (c.zh || '').trim() };
      }).filter(function (c) { return c.en; });
      var open = i < 2;
      items.push({ type: 'node', en: en, zh: (n.zh || '').trim(), children: children, expanded: open });
      if (open) {
        children.slice(0, 4).forEach(function (c) {
          items.push({ type: 'child', en: c.en, zh: c.zh, parent: en });
        });
      }
    });

    var up = obj.upgrade && obj.upgrade.to
      ? { from: obj.upgrade.from || '', to: obj.upgrade.to, zh: obj.upgrade.zh || '' }
      : null;

    return {
      source: 'llm',
      topic: {
        en: (obj.topic && obj.topic.en) || 'Conversation',
        zh: (obj.topic && obj.topic.zh) || '对话'
      },
      items: items,
      summary: {
        en: (obj.summary && obj.summary.en) || '',
        zh: (obj.summary && obj.summary.zh) || ''
      },
      suggestions: (obj.suggestions || []).slice(0, 3).map(function (s) {
        return { en: s.en || '', zh: s.zh || '' };
      }),
      upgrade: up,
      translation: obj.translation || ''
    };
  }

  function analyzeLLM(text, opts) {
    return new Promise(function (resolve, reject) {
      if (!llm) return reject(new Error('未配置模型'));
      var url = endpoint(llm.baseUrl);
      if (!url) return reject(new Error('Base URL 为空'));
      var ctrl = new AbortController();
      var timer = setTimeout(function () { ctrl.abort(); }, 22000);
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + llm.key },
        body: JSON.stringify({
          model: llm.model || 'deepseek-chat',
          temperature: 0.8,
          max_tokens: 1100,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: buildUserPrompt(text, opts) }
          ]
        }),
        signal: ctrl.signal
      }).then(function (res) {
        clearTimeout(timer);
        if (!res.ok) {
          return res.text().then(function (t) {
            throw new Error('HTTP ' + res.status + ' ' + t.slice(0, 120));
          });
        }
        return res.json();
      }).then(function (data) {
        var content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
        if (!content) throw new Error('返回为空');
        resolve(normalizeLLM(safeParse(content)));
      }).catch(function (err) {
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  function analyze(text, opts) {
    opts = opts || {};
    if (llm) {
      return analyzeLLM(text, opts).catch(function (err) {
        var local = localAnalyze(text, opts);
        local.fallbackReason = err && err.message ? err.message : '模型调用失败';
        return local;
      });
    }
    return Promise.resolve(localAnalyze(text, opts));
  }

  /* ---------------- 词典索引 ---------------- */

  var index = null;
  function buildIndex() {
    if (index) return index;
    index = [];
    LEX.topics.concat([LEX.general]).forEach(function (t) {
      (t.expr || []).forEach(function (p) {
        index.push({ en: p[0], zh: p[1], type: 'expression', topicEn: t.en, topicZh: t.zh });
      });
      (t.nodes || []).forEach(function (n) {
        index.push({ en: n.en, zh: n.zh, type: 'node', topicEn: t.en, topicZh: t.zh });
        (n.children || []).forEach(function (c) {
          index.push({ en: c[0], zh: c[1], type: 'child', topicEn: t.en, topicZh: t.zh });
        });
      });
    });
    return index;
  }

  function searchDict(q) {
    var all = buildIndex();
    var s = norm(q);
    if (!s) return all.slice(0, 24);
    var starts = [], contains = [];
    all.forEach(function (e) {
      var en = norm(e.en), zh = e.zh || '';
      if (en.indexOf(s) === 0 || zh.indexOf(q) === 0) starts.push(e);
      else if (en.indexOf(s) !== -1 || zh.indexOf(q) !== -1) contains.push(e);
    });
    return starts.concat(contains).slice(0, 40);
  }

  function lookup(en) {
    var s = norm(en);
    return buildIndex().filter(function (e) { return norm(e.en) === s; })[0] || null;
  }

  function related(en) {
    var hit = lookup(en);
    if (!hit) return [];
    return buildIndex().filter(function (e) {
      return e.topicEn === hit.topicEn && e.en !== hit.en;
    }).slice(0, 6);
  }

  function reset() {
    picked = Object.create(null);
    lastTopicId = null;
  }

  return {
    TYPE_ORDER: TYPE_ORDER,
    analyze: analyze,
    localAnalyze: localAnalyze,
    setLLM: setLLM,
    llmReady: llmReady,
    llmLabel: llmLabel,
    searchDict: searchDict,
    lookup: lookup,
    related: related,
    reset: reset
  };
})();
