(function () {
  'use strict';

  var C = window.ResumeCore;
  var add = C.add;

  var STORE = {
    base: 'tailor.baseUrl',
    model: 'tailor.model',
    key: 'tailor.apiKey',
    provider: 'tailor.provider'
  };

  var OTHER = '__other__';

  /* OpenAI-compatible providers. Every list ends with "Other" in the UI, so
     anything missing here can still be typed in by hand. */
  var PROVIDERS = [
    {
      id: 'openai',
      name: 'OpenAI',
      base: 'https://api.openai.com/v1',
      models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1']
    },
    {
      id: 'nvidia',
      name: 'NVIDIA NIM',
      base: 'https://integrate.api.nvidia.com/v1',
      models: ['nvidia/nemotron-3-ultra-550b-a55b', 'nvidia/llama-3.1-nemotron-70b-instruct']
    },
    {
      id: 'groq',
      name: 'Groq',
      base: 'https://api.groq.com/openai/v1',
      models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'openai/gpt-oss-120b', 'deepseek-r1-distill-llama-70b']
    },
    {
      id: 'openrouter',
      name: 'OpenRouter',
      base: 'https://openrouter.ai/api/v1',
      models: ['openai/gpt-4o-mini', 'anthropic/claude-sonnet-4', 'google/gemini-2.5-flash', 'meta-llama/llama-3.3-70b-instruct', 'nvidia/nemotron-3-ultra-550b-a55b']
    },
    {
      id: 'gemini',
      name: 'Google Gemini',
      base: 'https://generativelanguage.googleapis.com/v1beta/openai',
      models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash']
    },
    {
      id: 'mistral',
      name: 'Mistral',
      base: 'https://api.mistral.ai/v1',
      models: ['mistral-small-latest', 'mistral-large-latest', 'codestral-latest']
    },
    {
      id: 'deepseek',
      name: 'DeepSeek',
      base: 'https://api.deepseek.com/v1',
      models: ['deepseek-chat', 'deepseek-reasoner']
    },
    {
      id: 'together',
      name: 'Together AI',
      base: 'https://api.together.xyz/v1',
      models: ['nvidia/nemotron-3-ultra-550b-a55b', 'meta-llama/Llama-3.3-70B-Instruct-Turbo', 'Qwen/Qwen2.5-72B-Instruct']
    },
    {
      id: 'ollama',
      name: 'Ollama (local)',
      base: 'http://localhost:11434/v1',
      models: ['llama3.2', 'qwen2.5-coder', 'mistral']
    },
    {
      id: 'lmstudio',
      name: 'LM Studio (local)',
      base: 'http://localhost:1234/v1',
      models: []
    },
    {
      id: 'custom',
      name: 'Other — enter my own base URL',
      base: '',
      models: []
    }
  ];

  var original = null;   /* pristine extract from the portfolio */
  var current = null;    /* what is on screen (original or tailored) */
  var currentProviderId = 'openai';

  var form = document.getElementById('tailorForm');
  var jd = document.getElementById('jd');
  var providerSelect = document.getElementById('provider');
  var baseField = document.getElementById('baseField');
  var base = document.getElementById('base');
  var modelSelect = document.getElementById('modelSelect');
  var modelField = document.getElementById('modelField');
  var model = document.getElementById('model');
  var key = document.getElementById('key');
  var statusEl = document.getElementById('status');
  var tailorBtn = document.getElementById('tailorBtn');
  var resetBtn = document.getElementById('resetBtn');
  var root = document.getElementById('resume');

  /* ---------- small helpers ---------- */

  function say(message, kind) {
    statusEl.textContent = message;
    statusEl.className = 'status' + (kind ? ' is-' + kind : '');
  }

  function store(name, value) {
    try {
      if (value) localStorage.setItem(name, value);
      else localStorage.removeItem(name);
    } catch (e) { /* private mode — settings just won't persist */ }
  }

  function recall(name, fallback) {
    try { return localStorage.getItem(name) || fallback; } catch (e) { return fallback; }
  }

  function providerById(id) {
    for (var i = 0; i < PROVIDERS.length; i++) {
      if (PROVIDERS[i].id === id) return PROVIDERS[i];
    }
    return null;
  }

  function paint(data, tailored) {
    C.render(root, data);
    if (tailored) {
      var foot = root.querySelector('.r-foot span');
      if (foot) foot.textContent = 'Tailored to a job description · facts taken from the portfolio';
    }
    current = data;
    resetBtn.hidden = !tailored;
  }

  /* ---------- provider / model selects ---------- */

  function fillProviderSelect() {
    PROVIDERS.forEach(function (p) {
      var option = document.createElement('option');
      option.value = p.id;
      option.textContent = p.name;
      providerSelect.appendChild(option);
    });
  }

  function fillModelSelect(p, selected) {
    selected = selected || '';
    modelSelect.textContent = '';

    p.models.forEach(function (name) {
      var option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      modelSelect.appendChild(option);
    });

    var other = document.createElement('option');
    other.value = OTHER;
    other.textContent = 'Other — type my own model id';
    modelSelect.appendChild(other);

    var target;
    var typed = '';
    if (selected && p.models.indexOf(selected) > -1) {
      target = selected;
    } else if (selected) {
      target = OTHER;
      typed = selected;
    } else if (p.models.length) {
      target = p.models[0];
    } else {
      target = OTHER;
    }

    modelSelect.value = target;
    if (target === OTHER) {
      modelField.hidden = false;
      model.value = typed;
    } else {
      modelField.hidden = true;
      model.value = target;
    }
  }

  function applyProvider(p, typedBase, keepModel) {
    currentProviderId = p.id;
    providerSelect.value = p.id;

    if (p.id === 'custom') {
      baseField.hidden = false;
      base.value = typedBase || '';
    } else {
      baseField.hidden = true;
      base.value = p.base;
    }

    fillModelSelect(p, keepModel || '');
  }

  /* Restores provider + base + model from localStorage, falling back to a
     saved base URL that matches a preset, then to OpenAI. */
  function restoreSettings() {
    var savedProvider = recall(STORE.provider, '');
    var savedBase = recall(STORE.base, '');
    var savedModel = recall(STORE.model, '');

    var p = providerById(savedProvider);
    if (p && p.id !== 'custom' && p.base !== savedBase) p = null;
    if (!p && savedBase) {
      p = PROVIDERS.filter(function (x) {
        return x.id !== 'custom' && x.base === savedBase;
      })[0] || null;
    }
    if (!p && savedProvider === 'custom') p = providerById('custom');
    if (!p) p = providerById('openai');

    applyProvider(p, p.id === 'custom' ? savedBase : '', savedModel);
  }

  providerSelect.addEventListener('change', function () {
    var p = providerById(providerSelect.value);
    if (!p) return;
    var previous = providerById(currentProviderId) || providerById('openai');
    var keepBase = p.id === 'custom' && previous.id === 'custom' ? base.value : '';
    var keepModel = p.models.indexOf(model.value) > -1 ? model.value : '';
    applyProvider(p, keepBase, keepModel);
  });

  modelSelect.addEventListener('change', function () {
    if (modelSelect.value === OTHER) {
      modelField.hidden = false;
      model.value = '';
      reveal(model);
    } else {
      modelField.hidden = true;
      model.value = modelSelect.value;
    }
  });

  /* ---------- prompt ---------- */

  function systemPrompt() {
    return [
      'You rewrite a resume so it fits a specific job description.',
      'You are given the candidate\'s current resume as JSON and the job description.',
      'Respond with ONLY a JSON object, no markdown fences, with exactly these keys:',
      '"summary" — a rewritten professional summary (3-4 sentences);',
      '"roles" — an array with ONE string per experience entry, in the same order as the input, each rephrased to echo the job\'s vocabulary;',
      '"skills" — an array containing EVERY skill name from the input exactly once, reordered so the ones this job cares about come first.',
      'Hard rules: never invent, inflate or add any employer, date, job title, qualification, metric or skill that is not already in the input. Rephrase and reorder only. Keep every fact true. Keep role descriptions to 1-3 sentences and in plain first-person-resume prose (no "I" needed). Do not rename skills.'
    ].join(' ');
  }

  function userPrompt(data, description) {
    var source = {
      summary: data.summary,
      roles: data.roles,
      skills: data.skills
    };
    return 'CURRENT RESUME:\n' + JSON.stringify(source, null, 2) +
      '\n\nJOB DESCRIPTION:\n' + description;
  }

  /* ---------- extract error detail from provider response ---------- */

  function extractError(text) {
    if (typeof text !== 'string') return '';
    try {
      var p = JSON.parse(text);
      if (p && p.error && typeof p.error === 'object') {
        return p.error.message || p.error.detail || '';
      }
      if (p && typeof p.error === 'string') return p.error;
      if (p && p.detail) return p.detail;
      if (p && p.title) return p.title;
      if (typeof p.message === 'string') return p.message;
    } catch (e) { /* not JSON — fall through to raw text below */ }
    var trimmed = text.trim();
    return trimmed.length < 300 ? trimmed : '';
  }

  /* ---------- call AI: proxy first (/api/chat), then direct ---------- */

  function callDirect(settings, description) {
    var url = settings.base.replace(/\/+$/, '') + '/chat/completions';
    var body = JSON.stringify({
      model: settings.model,
      temperature: 0.4,
      messages: [
        { role: 'system', content: systemPrompt() },
        { role: 'user', content: userPrompt(original, description) }
      ]
    });

    return fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + settings.key
      },
      body: body
    }).then(function (response) {
      return response.text().then(function (text) {
        if (!response.ok) {
          throw new Error(extractError(text) || 'HTTP ' + response.status);
        }
        return text;
      });
    });
  }

  function callModel(settings, description) {
    var body = {
      base: settings.base,
      model: settings.model,
      temperature: 0.4,
      messages: [
        { role: 'system', content: systemPrompt() },
        { role: 'user', content: userPrompt(original, description) }
      ]
    };

    /* 1. Try the local/Vercel proxy first — same origin, no CORS. */
    return fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + settings.key
      },
      body: JSON.stringify(body)
    })
    .then(function (response) {
      if (response.status === 404) {
        /* No proxy on this host (plain GitHub Pages). Fall back to direct. */
        return callDirect(settings, description);
      }
      if (!response.ok) {
        return response.text().then(function (text) {
          throw new Error(extractError(text) || 'HTTP ' + response.status);
        });
      }
      return response.text();
    })
    .catch(function (error) {
      if (error instanceof TypeError) {
        /* Network / CORS error — no proxy reachable, try direct. */
        return callDirect(settings, description);
      }
      throw error;
    });
  }

  /* ---------- merge (validation is the point: facts cannot change) ---------- */

  function merge(data, patch) {
    var notes = [];
    var out = {
      name: data.name,
      role: data.role,
      contact: data.contact,
      summary: data.summary,
      roles: data.roles.map(function (role) {
        return { when: role.when, title: role.title, description: role.description };
      }),
      skills: data.skills.slice(),
      projects: data.projects,
      siteHref: data.siteHref,
      siteLabel: data.siteLabel
    };

    if (typeof patch.summary === 'string' && patch.summary.trim()) {
      out.summary = patch.summary.trim();
    }

    var rewritten = 0;
    if (Array.isArray(patch.roles) && patch.roles.length === out.roles.length) {
      out.roles.forEach(function (role, i) {
        var replacement = patch.roles[i];
        if (typeof replacement === 'string' && replacement.trim()) {
          if (replacement.trim() !== role.description) rewritten++;
          role.description = replacement.trim();
        }
      });
    } else if (patch.roles !== undefined) {
      notes.push('the model returned the wrong number of roles, so those kept their original wording');
    }

    if (Array.isArray(patch.skills) && patch.skills.length) {
      var byName = {};
      out.skills.forEach(function (skill) { byName[skill.name.toLowerCase()] = skill; });
      var seen = {};
      var ordered = [];
      patch.skills.forEach(function (name) {
        if (typeof name !== 'string') return;
        var match = byName[name.toLowerCase()];
        if (!match || seen[match.name]) return;
        seen[match.name] = true;
        ordered.push(match);
      });
      out.skills.forEach(function (skill) {
        if (!seen[skill.name]) ordered.push(skill);
      });
      if (ordered.length === out.skills.length) out.skills = ordered;
      else notes.push('the skill list came back incomplete, so it kept its original order');
    } else if (patch.skills !== undefined) {
      notes.push('no skills came back, so they kept their original order');
    }

    return { data: out, rewritten: rewritten, notes: notes };
  }

  /* ---------- reveal helper (for closed <details>) ---------- */

  function reveal(field) {
    var settingsPanel = form.querySelector('.settings');
    if (settingsPanel) settingsPanel.open = true;
    field.focus();
  }

  /* ---------- events ---------- */

  form.addEventListener('submit', function (event) {
    event.preventDefault();

    var description = jd.value.trim();
    var settings = {
      base: base.value.trim(),
      model: model.value.trim(),
      key: key.value.trim()
    };

    if (!description) { say('Paste a job description first.', 'error'); jd.focus(); return; }
    if (!settings.base) { say('Pick a provider, or choose "Other" and enter a base URL.', 'error'); reveal(base); return; }
    if (!settings.model) { say('Pick a model, or choose "Other" and enter a model id.', 'error'); reveal(model); return; }
    if (!settings.key) { say('Add your API key under API settings.', 'error'); reveal(key); return; }

    store(STORE.provider, providerSelect.value);
    store(STORE.base, settings.base);
    store(STORE.model, settings.model);
    store(STORE.key, settings.key);

    tailorBtn.disabled = true;
    tailorBtn.textContent = 'Tailoring…';
    say('Rewriting the summary, experience and skills — this takes a few seconds.');

    callModel(settings, description)
      .then(function (content) {
        var result = merge(original, parseReply(content));
        paint(result.data, true);

        var message = 'Tailored: ' + result.rewritten + ' of ' + original.roles.length +
          ' experience entries rephrased, skills reordered.';
        if (result.notes.length) message += ' Note: ' + result.notes.join('; ') + '.';
        say(message, 'ok');
      })
      .catch(function (error) {
        say('Could not tailor: ' + error.message, 'error');
      })
      .then(function () {
        tailorBtn.disabled = false;
        tailorBtn.textContent = 'Tailor resume';
      });
  });

  resetBtn.addEventListener('click', function () {
    paint(original, false);
    say('Back to the resume as it appears on the portfolio.');
  });

  document.getElementById('printBtn').addEventListener('click', function () {
    window.print();
  });

  /* ---------- boot ---------- */

  key.value = recall(STORE.key, '');
  fillProviderSelect();
  restoreSettings();

  function fail(message) {
    root.textContent = '';
    root.removeAttribute('aria-busy');
    add(root, 'h1', null, 'Abdullah Abdulwahab');
    add(root, 'p', { class: 'role' }, 'Front-end developer · aspiring full-stack · Nigeria');
    add(root, 'p', { class: 'fallback' }, message);
    var back = add(root, 'p');
    add(back, 'a', { href: '../' }, 'Open the portfolio instead');
    tailorBtn.disabled = true;
  }

  if (typeof fetch !== 'function') {
    fail('This page needs a modern browser with fetch support.');
    return;
  }

  fetch('../index.html', { cache: 'no-store' })
    .then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.text();
    })
    .then(function (html) {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      if (!doc.querySelector('.timeline-list')) throw new Error('Unexpected portfolio markup');
      original = C.extract(doc);
      paint(original, false);
      say('');
    })
    .catch(function () {
      fail('The portfolio page could not be read. Serve this page over HTTP (it works on localhost and the live site, not from file://).');
    });

  function parseReply(content) {
    if (typeof content !== 'string') throw new Error('Empty reply from the model.');
    var text = content.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    var start = text.indexOf('{');
    var end = text.lastIndexOf('}');
    if (start === -1 || end === -1) throw new Error('The model did not reply with JSON.');
    try { return JSON.parse(text.slice(start, end + 1)); }
    catch (e) { throw new Error('The model\'s JSON could not be parsed.'); }
  }
})();
