'use strict';

const menu = document.getElementById('menu');
const links = document.getElementById('links');

if (menu && links) {
  menu.addEventListener('click', () => {
    const open = links.classList.toggle('open');
    menu.setAttribute('aria-expanded', String(open));
  });
  links.querySelectorAll('a').forEach((anchor) => anchor.addEventListener('click', () => {
    links.classList.remove('open');
    menu.setAttribute('aria-expanded', 'false');
  }));
}

const year = document.getElementById('year');
if (year) year.textContent = new Date().getFullYear();

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reducedMotion && 'IntersectionObserver' in window) {
  const revealObserver = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      revealObserver.unobserve(entry.target);
    }
  }), { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach((element) => revealObserver.observe(element));
} else {
  document.querySelectorAll('.reveal').forEach((element) => element.classList.add('visible'));
}

const sections = [...document.querySelectorAll('section[id]')];
const navLinks = [...document.querySelectorAll('.links a')];
let ticking = false;
window.addEventListener('scroll', () => {
  if (ticking) return;
  window.requestAnimationFrame(() => {
    let activeId = '';
    sections.forEach((section) => {
      if (window.scrollY >= section.offsetTop - 180) activeId = section.id;
    });
    navLinks.forEach((anchor) => anchor.classList.toggle('active', anchor.getAttribute('href') === `#${activeId}`));
    ticking = false;
  });
  ticking = true;
}, { passive: true });

const config = window.PORTFOLIO_CONFIG || {};
const validConfig = /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(config.supabaseUrl || '')
  && /^sb_publishable_/.test(config.publishableKey || '');

const apiHeaders = validConfig ? Object.freeze({
  apikey: config.publishableKey,
  Authorization: `Bearer ${config.publishableKey}`,
  Accept: 'application/json'
}) : null;

async function getPublished(table, select) {
  const allowedTables = new Set(['profile', 'skills', 'projects', 'certifications']);
  if (!validConfig || !allowedTables.has(table)) throw new Error('Invalid portfolio API configuration');
  const url = new URL(`${config.supabaseUrl}/rest/v1/${table}`);
  url.searchParams.set('select', select);
  url.searchParams.set('is_published', 'eq.true');
  url.searchParams.set('order', 'display_order.asc');
  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: apiHeaders,
    mode: 'cors',
    credentials: 'omit',
    cache: 'no-store',
    referrerPolicy: 'strict-origin-when-cross-origin'
  });
  if (!response.ok) throw new Error(`Portfolio API request failed: ${response.status}`);
  return response.json();
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function formatMonth(dateValue) {
  if (!dateValue) return '';
  const date = new Date(`${dateValue}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);
}

async function renderProfile() {
  const rows = await getPublished('profile', 'full_name,professional_title,short_intro,about_text,experience_years,email,linkedin_url,github_url');
  const profile = rows[0];
  if (!profile) return;
  const name = document.getElementById('profile-name');
  const title = document.getElementById('profile-title');
  const intro = document.getElementById('profile-intro');
  const about = document.getElementById('profile-about');
  if (name) name.textContent = profile.full_name || name.textContent;
  if (title) title.textContent = profile.professional_title || title.textContent;
  if (intro && profile.short_intro) intro.textContent = profile.short_intro;
  if (about && profile.about_text) {
    about.replaceChildren(el('p', '', profile.about_text));
  }
}

async function renderSkills() {
  const rows = await getPublished('skills', 'name,category,proficiency_level,description,icon_name,is_featured,display_order');
  const grid = document.getElementById('skills-grid');
  if (!grid || !rows.length) return;
  const grouped = Map.groupBy ? Map.groupBy(rows, (row) => row.category) : rows.reduce((map, row) => {
    if (!map.has(row.category)) map.set(row.category, []);
    map.get(row.category).push(row);
    return map;
  }, new Map());
  const fragment = document.createDocumentFragment();
  grouped.forEach((items, category) => {
    const card = el('article');
    const icon = el('div', 'skill-icon', '◆');
    icon.setAttribute('aria-hidden', 'true');
    card.append(icon, el('h4', '', category));
    const names = items.map((item) => item.name).join(' • ');
    card.append(el('p', '', names));
    fragment.append(card);
  });
  grid.replaceChildren(fragment);
}

async function renderProjects() {
  const rows = await getPublished('projects', 'title,client_name,start_date,end_date,is_current,summary,technologies,is_featured,display_order');
  const grid = document.getElementById('projects-grid');
  if (!grid || !rows.length) return;
  const fragment = document.createDocumentFragment();
  rows.forEach((project) => {
    const card = el('article');
    const start = formatMonth(project.start_date);
    const end = project.is_current ? 'Present' : formatMonth(project.end_date);
    const period = [start, end].filter(Boolean).join('–');
    card.append(el('span', '', [project.client_name, period].filter(Boolean).join(' • ')));
    card.append(el('h4', '', project.title));
    card.append(el('p', '', project.summary));
    const technologies = Array.isArray(project.technologies) ? project.technologies.join(' • ') : '';
    if (technologies) card.append(el('em', '', technologies));
    fragment.append(card);
  });
  grid.replaceChildren(fragment);
}

async function renderCertifications() {
  const rows = await getPublished('certifications', 'name,issuing_organization,issue_date,description,is_featured,display_order');
  const grid = document.getElementById('certifications-grid');
  if (!grid || !rows.length) return;
  const fragment = document.createDocumentFragment();
  rows.forEach((certification) => {
    const card = el('article');
    card.append(el('h4', '', certification.name));
    const meta = [certification.issuing_organization, formatMonth(certification.issue_date)].filter(Boolean).join(' • ');
    card.append(el('p', '', meta || certification.description || 'Professional learning credential'));
    fragment.append(card);
  });
  grid.replaceChildren(fragment);
}

async function loadDynamicPortfolio() {
  if (!validConfig) {
    console.info('Portfolio is using static fallback content until a valid publishable key is configured.');
    return;
  }
  const tasks = [renderProfile(), renderSkills(), renderProjects(), renderCertifications()];
  const results = await Promise.allSettled(tasks);
  const failures = results.filter((result) => result.status === 'rejected');
  if (failures.length) console.warn('Some dynamic sections retained their static fallback content.');
}

document.addEventListener('DOMContentLoaded', loadDynamicPortfolio, { once: true });
