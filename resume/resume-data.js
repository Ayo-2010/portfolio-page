/* Shared resume core: extracts structured resume data from the portfolio
   markup and renders it. Used by /resume (verbatim) and /tailor (after the
   AI rewrites parts of it), so both pages can never drift apart. */
(function (global) {
  'use strict';

  /* Contact details that are not published on the portfolio itself. */
  var CONTACT = [
    { label: 'ayoabdullah13@gmail.com', href: 'mailto:ayoabdullah13@gmail.com' },
    { label: '+234 704 503 3528', href: 'tel:+2347045033528' }
  ];

  var FALLBACK_SITE = 'https://ayo-2010.github.io/portfolio-page/';

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        var value = attrs[key];
        if (value === null || value === undefined || value === false) return;
        if (key === 'class') node.className = value;
        else node.setAttribute(key, value);
      });
    }
    if (text !== null && text !== undefined) node.textContent = text;
    return node;
  }

  function add(parent, tag, attrs, text) {
    var node = el(tag, attrs, text);
    parent.appendChild(node);
    return node;
  }

  function clean(node) {
    return node ? node.textContent.replace(/\s+/g, ' ').trim() : '';
  }

  function attr(node, name) {
    return node ? node.getAttribute(name) : null;
  }

  function resolve(href) {
    try { return new URL(href, FALLBACK_SITE).href; } catch (e) { return href; }
  }

  function hostname(href) {
    try { return new URL(href, FALLBACK_SITE).hostname; } catch (e) { return href; }
  }

  function all(node, selector) {
    return Array.prototype.slice.call(node.querySelectorAll(selector));
  }

  function section(parent, title) {
    var s = add(parent, 'section');
    add(s, 'h2', null, title);
    return s;
  }

  /* ---------- extraction ---------- */

  /* Turns the parsed portfolio document into a plain data object. */
  function extract(doc) {
    var name = clean(doc.querySelector('.logo')).replace(/\.$/, '');
    var role = clean(doc.querySelector('.eyebrow'));

    var contact = CONTACT.map(function (item) {
      return { label: item.label, href: item.href };
    });

    var github = doc.querySelector('.social a');
    if (github) {
      contact.push({ label: clean(github), href: resolve(attr(github, 'href')) });
    }

    var siteHref = resolve(attr(doc.querySelector('link[rel="canonical"]'), 'href') || FALLBACK_SITE);
    contact.push({ label: siteHref.replace(/^https?:\/\//, '').replace(/\/$/, ''), href: siteHref });

    var roles = all(doc, '.timeline-list li').map(function (li) {
      return {
        when: clean(li.querySelector('.when')),
        title: clean(li.querySelector('h3')),
        description: clean(li.querySelector('p'))
      };
    });

    var skills = all(doc, '.skill').map(function (li) {
      return {
        name: clean(li.querySelector('.skill-head span')),
        score: li.hasAttribute('data-value') ? clean(li.querySelector('.skill-head b')) : ''
      };
    });

    var projects = all(doc, '#projects article').map(function (card) {
      var links = all(card, '.card-links a');
      var href = links.length ? resolve(attr(links[0], 'href')) : '';
      return {
        title: clean(card.querySelector('h3')),
        blurb: clean(card.querySelector('p')),
        tags: all(card, '.tags li').map(clean).filter(Boolean),
        href: href,
        host: href ? hostname(href) : ''
      };
    });

    return {
      name: name || 'Abdullah Abdulwahab',
      role: role || 'Front-end developer',
      contact: contact,
      summary: clean(doc.querySelector('#aboutGrid p')),
      roles: roles,
      skills: skills,
      projects: projects,
      siteHref: siteHref,
      siteLabel: siteHref.replace(/^https?:\/\//, '').replace(/\/$/, '')
    };
  }

  /* ---------- rendering ---------- */

  /* Renders a data object (the original or an AI-tailored one) into root. */
  function render(root, data) {
    root.textContent = '';
    root.removeAttribute('aria-busy');

    var mast = add(root, 'header', { class: 'mast' });
    add(mast, 'h1', null, data.name);
    add(mast, 'p', { class: 'role' }, data.role);

    var contactList = add(mast, 'ul', { class: 'contact' });
    (data.contact || []).forEach(function (item) {
      add(add(contactList, 'li'), 'a', { href: item.href }, item.label);
    });

    if (data.summary) add(section(root, 'Summary'), 'p', { class: 'summary' }, data.summary);

    if (data.roles && data.roles.length) {
      var expList = add(section(root, 'Experience'), 'ol', { class: 'exp' });
      data.roles.forEach(function (role) {
        var item = add(expList, 'li');
        add(item, 'span', { class: 'when' }, role.when);
        var body = add(item, 'div');
        add(body, 'h3', null, role.title);
        if (role.description) add(body, 'p', null, role.description);
      });
    }

    if (data.skills && data.skills.length) {
      var skillList = add(section(root, 'Skills'), 'ul', { class: 'skills' });
      data.skills.forEach(function (skill) {
        var learning = !skill.score;
        var row = add(skillList, 'li', { class: learning ? 'is-learning' : null });
        add(row, 'span', null, skill.name);
        add(row, 'b', null, skill.score || 'Learning');
      });
    }

    if (data.projects && data.projects.length) {
      var workList = add(section(root, 'Selected work'), 'ul', { class: 'work' });
      data.projects.forEach(function (project) {
        var item = add(workList, 'li');
        add(item, 'h3', null, project.title);
        if (project.blurb) add(item, 'p', null, project.blurb);
        if (project.tags && project.tags.length) {
          add(item, 'p', { class: 'tagline' }, project.tags.join(' · '));
        }
        if (project.href) {
          add(item, 'a', { class: 'r-url', href: project.href }, project.host);
        }
      });
    }

    var foot = add(root, 'footer', { class: 'r-foot' });
    add(foot, 'span', null, 'Generated live from the portfolio page');
    add(foot, 'a', { href: data.siteHref }, data.siteLabel);

    return root;
  }

  global.ResumeCore = {
    CONTACT: CONTACT,
    FALLBACK_SITE: FALLBACK_SITE,
    el: el,
    add: add,
    clean: clean,
    attr: attr,
    resolve: resolve,
    hostname: hostname,
    all: all,
    section: section,
    extract: extract,
    render: render
  };
})(typeof window !== 'undefined' ? window : this);
