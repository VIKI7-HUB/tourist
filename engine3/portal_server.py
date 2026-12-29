from __future__ import annotations

import os
from collections import Counter
from urllib.parse import quote_plus
import requests
from flask import Flask, Response, redirect, render_template_string, request, send_from_directory, session

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_URL = os.environ.get("BACKEND_URL", "http://127.0.0.1:5000").rstrip("/")

app = Flask(__name__, static_folder=None)
app.secret_key = os.environ.get("PORTAL_SECRET_KEY", "yatra-admin-portal-secret")

ADMIN_LOGIN_HTML = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>YATRA — Admin Login</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg, #071b12 0%, #0e2e20 55%, #0f172a 100%); font-family: 'DM Sans', system-ui, -apple-system, sans-serif; color: #0f172a; padding: 20px; }
    .card { width: 100%; max-width: 420px; background: #ffffff; border-radius: 20px; padding: 36px 32px; box-shadow: 0 28px 65px rgba(0,0,0,0.45); }
    .brand { display: inline-flex; align-items: center; gap: 10px; margin-bottom: 18px; }
    .brand-mark { width: 34px; height: 34px; border-radius: 10px; background: #14532d; color: #fff; font-weight: 800; display: grid; place-items: center; font-size: 16px; }
    .brand-text { font-weight: 800; font-size: 17px; letter-spacing: -0.3px; color: #0f172a; }
    .brand-sub { font-size: 11px; font-weight: 700; color: #166534; background: #dcfce7; padding: 2px 8px; border-radius: 999px; }
    h1 { margin: 0 0 6px; font-size: 24px; letter-spacing: -0.3px; }
    p.sub { margin: 0 0 20px; color: #64748b; font-size: 13.5px; line-height: 1.5; }
    label { display: block; font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.45px; color: #475569; margin: 14px 0 6px; }
    select, input { width: 100%; padding: 11px 13px; border: 1px solid #cbd5e1; border-radius: 10px; font-size: 14px; font-family: inherit; background: #fff; transition: border-color 0.15s, box-shadow 0.15s; }
    select:focus, input:focus { outline: none; border-color: #166534; box-shadow: 0 0 0 3px rgba(22, 101, 52, 0.14); }
    .pw-wrap { position: relative; display: flex; align-items: center; }
    .pw-wrap input { padding-right: 68px; }
    .pw-toggle { position: absolute; right: 9px; border: 1px solid #cbd5e1; background: #f8fafc; color: #334155; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; cursor: pointer; }
    .err { display: flex; align-items: center; gap: 8px; background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; padding: 10px 12px; border-radius: 10px; font-size: 13px; font-weight: 600; margin: 12px 0 4px; line-height: 1.35; }
    .err::before { content: '!'; width: 18px; height: 18px; border-radius: 50%; background: #dc2626; color: #fff; font-size: 11px; font-weight: 800; display: inline-grid; place-items: center; flex-shrink: 0; }
    button.submit { width: 100%; margin-top: 22px; padding: 12px 16px; border: 0; border-radius: 999px; background: #14532d; color: #fff; font-size: 14px; font-weight: 700; cursor: pointer; transition: background 0.15s; }
    button.submit:hover { background: #0f3f22; }
    .back { display: block; text-align: center; margin-top: 18px; font-size: 13px; color: #166534; text-decoration: none; font-weight: 600; }
    .back:hover { text-decoration: underline; }
    .y-toast { position: fixed; top: 50%; left: 50%; z-index: 10000; display: inline-flex; align-items: center; gap: 12px; min-width: min(320px, calc(100vw - 32px)); max-width: min(440px, calc(100vw - 32px)); padding: 15px 20px; border-radius: 14px; color: #fff; font-size: 14px; font-weight: 600; line-height: 1.4; box-shadow: 0 22px 55px rgba(15,23,42,0.4); border: 1.5px solid rgba(255,255,255,0.16); opacity: 0; transform: translate(-50%, -50%) scale(0.95); transition: opacity 0.26s ease, transform 0.26s ease; pointer-events: none; }
    .y-toast.show { opacity: 1; transform: translate(-50%, -50%) scale(1); pointer-events: auto; }
    .y-toast--success { background: #0d2b1d; border-color: #22c55e; }
    .y-toast--error { background: #3b0d14; border-color: #ef4444; }
    .y-toast--warning { background: #3a2a07; border-color: #f59e0b; }
    .y-toast-ico { width: 24px; height: 24px; border-radius: 50%; display: inline-grid; place-items: center; font-size: 13px; font-weight: 800; flex-shrink: 0; background: #22c55e; color: #052e16; }
    .y-toast--error .y-toast-ico { background: #ef4444; color: #fff; }
    .y-toast--warning .y-toast-ico { background: #f59e0b; color: #1c1917; }
    @media (max-width: 600px) { .y-toast { width: calc(100vw - 32px); min-width: 0; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="brand">
      <span class="brand-mark">Y</span>
      <span class="brand-text">YATRA</span>
      <span class="brand-sub">Admin</span>
    </div>
    <h1>Admin Sign In</h1>
    <p class="sub">Restricted team administrator portal. Only accessible via <code>/admin</code>.</p>
    <form method="post" action="/admin">
      <label for="username">ADMIN USERNAME</label>
      <input id="username" name="username" type="text" required autocomplete="username" placeholder="Enter admin username" value="{{ selected_user or '' }}" />
      <label for="password">Admin Password</label>
      <div class="pw-wrap">
        <input id="password" name="password" type="password" required placeholder="Enter admin password" autocomplete="current-password" />
        <button type="button" class="pw-toggle" onclick="const i=document.getElementById('password'); const s=i.type==='password'; i.type=s?'text':'password'; this.textContent=s?'Hide':'Show';">Show</button>
      </div>
      {% if error %}<div class="err" role="alert">{{ error }}</div>{% endif %}
      <button type="submit" class="submit">Verify &amp; Continue →</button>
    </form>
    <a class="back" href="/">← Back to YATRA Home</a>
  </div>
  <div id="yToast" class="y-toast" role="status" aria-live="polite"></div>
  <script>
    (function () {
      let timer;
      function showYToast(msg, type) {
        if (!msg) return;
        const el = document.getElementById('yToast');
        const isErr = type === 'error';
        el.className = 'y-toast ' + (isErr ? 'y-toast--error' : 'y-toast--success');
        el.innerHTML = '<span class="y-toast-ico" aria-hidden="true">' + (isErr ? '!' : '✓') + '</span><span></span>';
        el.lastChild.textContent = msg;
        void el.offsetWidth;
        el.classList.add('show');
        clearTimeout(timer);
        timer = setTimeout(() => el.classList.remove('show'), 3500);
      }
      const p = new URLSearchParams(window.location.search);
      const t = p.get('toast');
      if (t) {
        showYToast(t, p.get('toast_type') || 'success');
        p.delete('toast'); p.delete('toast_type');
        const clean = window.location.pathname + (p.toString() ? '?' + p.toString() : '');
        window.history.replaceState({}, '', clean);
      }
      const errMsg = {{ error|tojson }};
      if (errMsg) showYToast(errMsg, 'error');
    })();
  </script>
</body>
</html>"""

ADMIN_DASHBOARD_HTML = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>YATRA — Admin Dashboard</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: #f5f7f6;
      --surface: #ffffff;
      --sidebar: #0c2218;
      --sidebar-hover: rgba(255, 255, 255, 0.08);
      --sidebar-active: #1b5e3d;
      --text: #0f172a;
      --muted: #64748b;
      --border: #e3e8e5;
      --primary: #14532d;
      --primary-hover: #0f3f22;
      --green-bg: #dcfce7;
      --green-fg: #166534;
      --amber-bg: #fef3c7;
      --amber-fg: #92400e;
      --red-bg: #fee2e2;
      --red-fg: #991b1b;
      --radius: 14px;
    }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: 'DM Sans', system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--text); min-height: 100vh; }

    /* Shell layout */
    .shell { display: grid; grid-template-columns: 248px minmax(0, 1fr); min-height: 100vh; }

    /* Sidebar */
    .sidebar { background: var(--sidebar); color: #e2e8f0; display: flex; flex-direction: column; position: sticky; top: 0; height: 100vh; padding: 20px 14px; z-index: 40; }
    .sb-brand { display: flex; align-items: center; gap: 10px; padding: 4px 10px 20px; border-bottom: 1px solid rgba(255,255,255,0.09); margin-bottom: 16px; }
    .sb-mark { width: 34px; height: 34px; border-radius: 10px; background: #22c55e; color: #052e16; font-weight: 800; display: grid; place-items: center; font-size: 16px; flex-shrink: 0; }
    .sb-title { font-weight: 800; font-size: 16px; color: #fff; line-height: 1.1; }
    .sb-sub { font-size: 11px; color: #94a3b8; }
    .sb-group-label { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.9px; color: #64748b; font-weight: 700; padding: 10px 12px 6px; }
    .sb-nav { display: flex; flex-direction: column; gap: 3px; }
    .sb-link { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; border: 0; background: transparent; color: #cbd5e1; padding: 10px 12px; border-radius: 10px; font-family: inherit; font-size: 13.5px; font-weight: 600; cursor: pointer; text-align: left; text-decoration: none; transition: background 0.15s, color 0.15s; }
    .sb-link:hover { background: var(--sidebar-hover); color: #fff; }
    .sb-link.active { background: var(--sidebar-active); color: #fff; }
    .sb-link-left { display: flex; align-items: center; gap: 10px; }
    .sb-ico { width: 18px; text-align: center; font-size: 14px; opacity: 0.9; }
    .sb-count { font-size: 11px; font-weight: 700; padding: 2px 7px; border-radius: 999px; background: rgba(255,255,255,0.12); color: #e2e8f0; }
    .sb-count.warn { background: #f59e0b; color: #1c1917; }
    .sb-spacer { flex: 1; }
    .sb-footer { border-top: 1px solid rgba(255,255,255,0.09); padding-top: 12px; margin-top: 12px; display: flex; flex-direction: column; gap: 3px; }
    .sb-link.danger:hover { background: rgba(239,68,68,0.18); color: #fecaca; }

    /* Main area */
    .workspace { display: flex; flex-direction: column; min-width: 0; }
    .topbar { background: var(--surface); border-bottom: 1px solid var(--border); padding: 14px 28px; display: flex; align-items: center; justify-content: space-between; gap: 16px; position: sticky; top: 0; z-index: 30; }
    .topbar-left { display: flex; align-items: center; gap: 12px; min-width: 0; }
    .menu-btn { display: none; border: 1px solid var(--border); background: #fff; border-radius: 9px; width: 36px; height: 36px; font-size: 18px; cursor: pointer; align-items: center; justify-content: center; }
    .page-title { margin: 0; font-size: 19px; font-weight: 800; letter-spacing: -0.2px; }
    .page-sub { margin: 1px 0 0; font-size: 12.5px; color: var(--muted); }
    .topbar-right { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .status-chip { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; border: 1px solid var(--border); background: #f8fafc; color: #334155; }
    .status-dot { width: 8px; height: 8px; border-radius: 50%; background: #22c55e; }
    .status-dot.warn { background: #f59e0b; }
    .user-chip { display: inline-flex; align-items: center; gap: 8px; padding: 5px 12px 5px 6px; border-radius: 999px; border: 1px solid var(--border); background: #fff; font-size: 12.5px; font-weight: 700; }
    .avatar { width: 26px; height: 26px; border-radius: 50%; background: #14532d; color: #fff; display: grid; place-items: center; font-size: 11px; font-weight: 800; }

    /* Content */
    .content { padding: 24px 28px 56px; max-width: 1320px; width: 100%; }
    .panel-section[hidden] { display: none !important; }

    /* Alerts */
    .alert { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 11px 16px; border-radius: 12px; margin-bottom: 18px; font-size: 13.5px; font-weight: 600; }
    .alert-ok { background: var(--green-bg); color: var(--green-fg); border: 1px solid #86efac; }
    .alert-err { background: var(--red-bg); color: var(--red-fg); border: 1px solid #fca5a5; }
    .alert-warn { background: var(--amber-bg); color: var(--amber-fg); border: 1px solid #fcd34d; }
    .alert button { border: 0; background: transparent; color: inherit; font-size: 16px; font-weight: 700; cursor: pointer; }
    .alert-link { color: inherit; font-weight: 800; text-decoration: underline; cursor: pointer; background: none; border: 0; font-family: inherit; font-size: inherit; padding: 0; }

    /* KPI grid */
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 14px; margin-bottom: 20px; }
    .kpi { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 16px 18px; display: flex; flex-direction: column; gap: 6px; }
    .kpi-top { display: flex; align-items: center; justify-content: space-between; font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; color: var(--muted); }
    .kpi strong { font-size: 26px; font-weight: 800; letter-spacing: -0.5px; color: var(--text); }
    .kpi small { font-size: 12px; color: var(--muted); }

    /* Cards & splits */
    .split { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 18px; margin-bottom: 20px; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 20px; margin-bottom: 18px; }
    .card-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 14px; }
    .card-head h2 { margin: 0; font-size: 16px; font-weight: 800; }
    .card-head p { margin: 2px 0 0; font-size: 12.5px; color: var(--muted); }

    /* Quick action tiles */
    .quick-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
    .quick-btn { display: flex; flex-direction: column; gap: 4px; padding: 14px 16px; border-radius: 12px; border: 1px solid var(--border); background: #f8faf9; color: var(--text); font-family: inherit; text-align: left; cursor: pointer; transition: border-color 0.15s, background 0.15s; text-decoration: none; }
    .quick-btn:hover { border-color: var(--primary); background: #eef7f1; }
    .quick-btn strong { font-size: 13.5px; }
    .quick-btn span { font-size: 12px; color: var(--muted); }

    /* Category bars */
    .bar-row { display: grid; grid-template-columns: 112px 1fr 34px; align-items: center; gap: 12px; margin-bottom: 11px; font-size: 13px; }
    .bar-track { height: 9px; background: #e8eeeb; border-radius: 999px; overflow: hidden; }
    .bar-fill { height: 100%; background: linear-gradient(90deg, #14532d, #22c55e); border-radius: 999px; }

    /* Toolbar (search + filters) */
    .toolbar { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 14px; }
    .toolbar input[type="search"] { flex: 1; min-width: 210px; max-width: 340px; }
    .toolbar select { width: auto; min-width: 150px; }

    /* Inputs & buttons */
    input, select, textarea { width: 100%; padding: 9px 12px; border: 1px solid #cbd5e1; border-radius: 9px; font-family: inherit; font-size: 13.5px; background: #fff; color: var(--text); transition: border-color 0.15s, box-shadow 0.15s; }
    input:focus, select:focus, textarea:focus { outline: none; border-color: var(--primary); box-shadow: 0 0 0 3px rgba(20,83,45,0.12); }
    label { display: block; font-size: 11.5px; font-weight: 700; color: #475569; margin-bottom: 5px; }
    .grid-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 12px; }
    .btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; border: 0; border-radius: 9px; padding: 9px 16px; font-family: inherit; font-size: 13px; font-weight: 700; cursor: pointer; background: var(--primary); color: #fff; text-decoration: none; transition: background 0.15s; }
    .btn:hover { background: var(--primary-hover); }
    .btn-sm { padding: 6px 11px; font-size: 12px; border-radius: 8px; }
    .btn-outline { background: #fff; color: var(--text); border: 1px solid #cbd5e1; }
    .btn-outline:hover { background: #f1f5f9; }
    .btn-danger { background: var(--red-bg); color: var(--red-fg); border: 1px solid #fecaca; }
    .btn-danger:hover { background: #fecaca; }

    /* Collapsible add form */
    details.add-box { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); margin-bottom: 18px; overflow: hidden; }
    details.add-box summary { list-style: none; padding: 15px 20px; font-weight: 800; font-size: 14.5px; cursor: pointer; display: flex; align-items: center; justify-content: space-between; background: #f8faf9; }
    details.add-box summary::-webkit-details-marker { display: none; }
    details.add-box[open] summary { border-bottom: 1px solid var(--border); }
    .add-box-body { padding: 18px 20px; }

    /* Tables */
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 11px 12px; border-bottom: 1px solid var(--border); vertical-align: middle; }
    th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.45px; color: var(--muted); font-weight: 700; background: #f8faf9; }
    tbody tr:hover { background: #f8faf9; }
    .row-actions { display: flex; gap: 6px; align-items: center; }

    /* Status pills */
    .pill { display: inline-flex; align-items: center; padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 700; }
    .pill-ok { background: var(--green-bg); color: var(--green-fg); }
    .pill-warn { background: var(--amber-bg); color: var(--amber-fg); }
    .pill-bad { background: var(--red-bg); color: var(--red-fg); }

    /* Images grid */
    .img-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(265px, 1fr)); gap: 14px; }
    .img-card { border: 1px solid var(--border); border-radius: 12px; padding: 12px; background: #fff; display: flex; flex-direction: column; gap: 8px; }
    .img-card img { width: 100%; height: 142px; object-fit: cover; border-radius: 9px; background: #e8eeeb; }
    .img-placeholder { height: 142px; display: grid; place-items: center; background: #eef2f0; border-radius: 9px; color: var(--muted); font-size: 12.5px; font-weight: 600; }
    .img-meta { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
    .img-meta strong { font-size: 13.5px; line-height: 1.25; }

    /* Ranking weight sum bar */
    .weight-summary { display: flex; align-items: center; justify-content: space-between; padding: 11px 14px; border-radius: 10px; background: #f8faf9; border: 1px solid var(--border); font-size: 13px; font-weight: 700; margin-top: 4px; }
    .weight-summary.invalid { background: var(--red-bg); border-color: #fecaca; color: var(--red-fg); }
    .weight-summary.valid { background: var(--green-bg); border-color: #86efac; color: var(--green-fg); }

    .empty-row { text-align: center; color: var(--muted); padding: 24px 12px; font-size: 13px; }
    .sb-backdrop { display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.45); z-index: 35; }
    .y-toast { position: fixed; top: 50%; left: 50%; z-index: 10000; display: inline-flex; align-items: center; gap: 12px; min-width: min(320px, calc(100vw - 32px)); max-width: min(440px, calc(100vw - 32px)); padding: 15px 20px; border-radius: 14px; color: #fff; font-size: 14px; font-weight: 600; line-height: 1.4; box-shadow: 0 22px 55px rgba(15,23,42,0.4); border: 1.5px solid rgba(255,255,255,0.16); opacity: 0; transform: translate(-50%, -50%) scale(0.95); transition: opacity 0.26s ease, transform 0.26s ease; pointer-events: none; }
    .y-toast.show { opacity: 1; transform: translate(-50%, -50%) scale(1); pointer-events: auto; }
    .y-toast--success { background: #0d2b1d; border-color: #22c55e; }
    .y-toast--error { background: #3b0d14; border-color: #ef4444; }
    .y-toast--warning { background: #3a2a07; border-color: #f59e0b; }
    .y-toast-ico { width: 24px; height: 24px; border-radius: 50%; display: inline-grid; place-items: center; font-size: 13px; font-weight: 800; flex-shrink: 0; background: #22c55e; color: #052e16; }
    .y-toast--error .y-toast-ico { background: #ef4444; color: #fff; }
    .y-toast--warning .y-toast-ico { background: #f59e0b; color: #1c1917; }
    .confirm-overlay { position: fixed; inset: 0; z-index: 10050; background: rgba(6,24,16,0.58); backdrop-filter: blur(4px); display: none; align-items: center; justify-content: center; padding: 16px; }
    .confirm-overlay.open { display: flex; }
    .confirm-card { width: min(400px, 100%); background: #fff; border-radius: 18px; padding: 26px 24px 22px; text-align: center; box-shadow: 0 28px 70px rgba(0,0,0,0.38); }
    .confirm-ico { width: 44px; height: 44px; margin: 0 auto 12px; border-radius: 50%; background: #fef3c7; color: #92400e; font-size: 20px; font-weight: 800; display: grid; place-items: center; }
    .confirm-card h3 { margin: 0 0 8px; font-size: 19px; font-weight: 800; }
    .confirm-card p { margin: 0 0 20px; font-size: 14px; color: #475569; line-height: 1.45; }
    .confirm-actions { display: flex; justify-content: center; gap: 10px; flex-wrap: wrap; }
    .c-btn { padding: 10px 20px; border-radius: 999px; font-size: 13.5px; font-weight: 700; cursor: pointer; font-family: inherit; border: 1px solid transparent; }
    .c-btn-cancel { background: #f1f5f9; border-color: #cbd5e1; color: #0f172a; }
    .c-btn-confirm { background: #dc2626; color: #fff; }
    .c-btn:disabled { opacity: 0.65; cursor: not-allowed; }
    @media (max-width: 600px) { .y-toast { width: calc(100vw - 32px); min-width: 0; } }

    @media (max-width: 920px) {
      .shell { grid-template-columns: 1fr; }
      .sidebar { position: fixed; left: -270px; width: 256px; transition: left 0.22s ease; }
      .sidebar.open { left: 0; }
      .sb-backdrop.open { display: block; }
      .menu-btn { display: inline-flex; }
      .topbar { padding: 12px 16px; }
      .content { padding: 18px 16px 48px; }
    }
  </style>
</head>
<body>
  <div class="sb-backdrop" id="sbBackdrop"></div>
  <div class="shell">
    <!-- Persistent Sidebar Navigation -->
    <aside class="sidebar" id="sidebar">
      <div class="sb-brand">
        <span class="sb-mark">Y</span>
        <div>
          <div class="sb-title">YATRA Admin</div>
          <div class="sb-sub">Control Center</div>
        </div>
      </div>

      <div class="sb-group-label">Workspace</div>
      <nav class="sb-nav" aria-label="Workspace navigation">
        <button type="button" class="sb-link" data-nav="overview"><span class="sb-link-left"><span class="sb-ico">📊</span>Overview</span></button>
        <button type="button" class="sb-link" data-nav="places"><span class="sb-link-left"><span class="sb-ico">📍</span>Destinations</span><span class="sb-count">{{ places|length }}</span></button>
        <button type="button" class="sb-link" data-nav="images"><span class="sb-link-left"><span class="sb-ico">🖼️</span>Media &amp; Images</span><span class="sb-count {{ 'warn' if overview.get('missing_images', 0) > 0 else '' }}">{{ overview.get('missing_images', 0) if overview.get('missing_images', 0) > 0 else images|length }}</span></button>
        <button type="button" class="sb-link" data-nav="users"><span class="sb-link-left"><span class="sb-ico">👥</span>Travelers</span><span class="sb-count">{{ users|length }}</span></button>
      </nav>

      <div class="sb-group-label" style="margin-top:10px;">System</div>
      <nav class="sb-nav" aria-label="System navigation">
        <button type="button" class="sb-link" data-nav="ranking"><span class="sb-link-left"><span class="sb-ico">⚖️</span>Ranking Weights</span></button>
        <button type="button" class="sb-link" data-nav="logs"><span class="sb-link-left"><span class="sb-ico">🧾</span>Audit Logs</span><span class="sb-count">{{ logs|length }}</span></button>
        <button type="button" class="sb-link" data-nav="security"><span class="sb-link-left"><span class="sb-ico">🛡️</span>Security</span>{% if security.get('password_change_required') %}<span class="sb-count warn">!</span>{% endif %}</button>
      </nav>

      <div class="sb-spacer"></div>

      <div class="sb-footer">
        <a class="sb-link" href="/admin/export/csv"><span class="sb-link-left"><span class="sb-ico">⬇️</span>Export CSV</span></a>
        <a class="sb-link" href="/admin/export/json"><span class="sb-link-left"><span class="sb-ico">{}</span>Export JSON</span></a>
        <a class="sb-link" href="/" target="_blank" rel="noopener"><span class="sb-link-left"><span class="sb-ico">↗</span>View User Site</span></a>
        <a class="sb-link danger" href="/admin/logout"><span class="sb-link-left"><span class="sb-ico">↪</span>Sign Out</span></a>
      </div>
    </aside>

    <!-- Main Workspace -->
    <div class="workspace">
      <header class="topbar">
        <div class="topbar-left">
          <button type="button" class="menu-btn" id="menuBtn" aria-label="Open menu">☰</button>
          <div>
            <h1 class="page-title" id="topTitle">Overview</h1>
            <p class="page-sub" id="topSub">Snapshot of destinations, travelers, and backend health.</p>
          </div>
        </div>
        <div class="topbar-right">
          {% set db_label = overview.get('database', 'OFFLINE') %}
          <span class="status-chip"><span class="status-dot {{ 'warn' if 'JSON' in db_label or 'OFFLINE' in db_label else '' }}"></span>{{ db_label }}</span>
          <button type="button" class="btn btn-sm" id="quickAddPlaceBtn">+ Add Destination</button>
          <span class="user-chip"><span class="avatar">{{ admin_user[:1]|upper }}</span>{{ admin_user }}</span>
        </div>
      </header>

      <main class="content">
        {% if notice %}<div class="alert alert-ok"><span>{{ notice }}</span><button type="button" onclick="this.parentElement.remove()" aria-label="Dismiss">×</button></div>{% endif %}
        {% if error %}<div class="alert alert-err"><span>{{ error }}</span><button type="button" onclick="this.parentElement.remove()" aria-label="Dismiss">×</button></div>{% endif %}
        {% if security.get('password_change_required') %}
          <div class="alert alert-warn">
            <span>Security note: Current admin password is weak. Update it in <button type="button" class="alert-link" data-jump="security">Security Settings</button>.</span>
            <button type="button" onclick="this.parentElement.remove()" aria-label="Dismiss">×</button>
          </div>
        {% endif %}

        <!-- 1. OVERVIEW -->
        <section class="panel-section" data-section="overview">
          <div class="kpi-grid">
            <div class="kpi"><div class="kpi-top"><span>Total Places</span><span>📍</span></div><strong>{{ overview.get('total_places', 0) }}</strong><small>{{ overview.get('active_places', 0) }} active · {{ overview.get('inactive_places', 0) }} inactive</small></div>
            <div class="kpi"><div class="kpi-top"><span>Categories</span><span>🗂️</span></div><strong>{{ overview.get('total_categories', 0) }}</strong><small>Karnataka catalogue</small></div>
            <div class="kpi"><div class="kpi-top"><span>Travelers</span><span>👥</span></div><strong>{{ overview.get('total_users', 0) }}</strong><small>{{ overview.get('active_users', 0) }} active accounts</small></div>
            <div class="kpi"><div class="kpi-top"><span>Avg Rating</span><span>★</span></div><strong>{{ avg_rating }}</strong><small>Out of 5.0</small></div>
            <div class="kpi"><div class="kpi-top"><span>Missing Images</span><span>🖼️</span></div><strong>{{ overview.get('missing_images', 0) }}</strong><small>{{ images|length - overview.get('missing_images', 0) }} mapped</small></div>
          </div>

          <div class="card">
            <div class="card-head"><div><h2>Quick Actions</h2><p>Jump straight to common tasks.</p></div></div>
            <div class="quick-grid">
              <button type="button" class="quick-btn" id="qaAddPlace"><strong>+ Add Destination</strong><span>Create a new tourist place</span></button>
              <button type="button" class="quick-btn" data-jump="images"><strong>Review Images</strong><span>Check &amp; replace place photos</span></button>
              <button type="button" class="quick-btn" data-jump="ranking"><strong>Tune Ranking</strong><span>Adjust Engine 2 score weights</span></button>
              <button type="button" class="quick-btn" data-jump="users"><strong>Manage Travelers</strong><span>Activate or deactivate accounts</span></button>
            </div>
          </div>

          <div class="split">
            <div class="card" style="margin-bottom:0;">
              <div class="card-head"><div><h2>Category Distribution</h2><p>Places grouped by category.</p></div></div>
              {% for cat, cnt in cat_counts %}
              <div class="bar-row">
                <strong>{{ cat }}</strong>
                <div class="bar-track"><div class="bar-fill" style="width: {{ (cnt / max_cat_count * 100)|round }}%;"></div></div>
                <span style="text-align:right;font-weight:700;">{{ cnt }}</span>
              </div>
              {% endfor %}
            </div>
            <div class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div><h2>Recent Activity</h2><p>Latest admin actions.</p></div>
                <button type="button" class="btn btn-outline btn-sm" data-jump="logs">View All</button>
              </div>
              <div class="table-wrap">
                <table>
                  <tbody>
                    {% for l in logs[:6] %}
                    <tr>
                      <td><strong>{{ l.action_type }}</strong><br><small style="color:var(--muted);">{{ l.summary or '' }}</small></td>
                      <td style="text-align:right;white-space:nowrap;"><small style="color:var(--muted);">{{ l.performed_by or 'admin' }}<br>{{ (l.performed_at or '')[:16] }}</small></td>
                    </tr>
                    {% else %}
                    <tr><td class="empty-row">No activity logged yet.</td></tr>
                    {% endfor %}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        <!-- 2. DESTINATIONS -->
        <section class="panel-section" data-section="places" hidden>
          <details class="add-box" id="addPlaceBox">
            <summary><span>+ Add New Destination</span><span style="font-size:12px;color:var(--muted);font-weight:600;">Click to expand / collapse</span></summary>
            <div class="add-box-body">
              <form method="post" action="/admin/places/add">
                <div class="grid-form">
                  <div><label>Place Name *</label><input name="place_name" required placeholder="e.g. Abbey Falls" /></div>
                  <div><label>City *</label><input name="city" required placeholder="e.g. Madikeri" /></div>
                  <div><label>State</label><input name="state" value="Karnataka" /></div>
                  <div><label>Category</label>
                    <select name="category_id">
                      <option value="1">Beach</option><option value="2">Historical</option>
                      <option value="3" selected>Nature</option><option value="4">Temple</option>
                      <option value="5">Wildlife</option><option value="6">Hill Station</option>
                    </select>
                  </div>
                  <div><label>Entry Fee (₹)</label><input name="entry_fee" type="number" min="0" value="0" /></div>
                  <div><label>Rating (1–5)</label><input name="rating" type="number" min="1" max="5" step="0.1" value="4.5" /></div>
                  <div><label>Review Count</label><input name="review_count" type="number" min="0" value="0" /></div>
                  <div><label>Popularity (0–100)</label><input name="popularity" type="number" min="0" max="100" value="80" /></div>
                  <div><label>Latitude (-90 to 90) *</label><input name="lat" type="number" step="0.0001" min="-90" max="90" required placeholder="e.g. 12.4567" /></div>
                  <div><label>Longitude (-180 to 180) *</label><input name="lng" type="number" step="0.0001" min="-180" max="180" required placeholder="e.g. 75.7166" /></div>
                  <div><label>Visit Duration (hrs)</label><input name="visit_duration_hours" type="number" min="0.5" step="0.5" value="2.0" /></div>
                </div>
                <div style="margin-top:12px;display:grid;gap:12px;">
                  <div class="grid-form">
                    <div><label>Tags (comma-separated)</label><input name="tags" placeholder="e.g. family, trekking, photography" /></div>
                    <div><label>Best Season</label><input name="best_season" value="October to March" placeholder="e.g. July to October" /></div>
                  </div>
                  <div><label>Verified Image URL (optional)</label><input name="image_url" type="url" placeholder="https://..." /></div>
                  <div><label>Description</label><textarea name="description" rows="2" placeholder="Short description of the destination..."></textarea></div>
                  <div><button type="submit" class="btn">Save Destination →</button></div>
                </div>
              </form>
            </div>
          </details>

          <div class="card">
            <div class="card-head"><div><h2>All Destinations</h2><p>Search, filter, activate/deactivate, or delete places.</p></div></div>
            <div class="toolbar">
              <input type="search" id="placeSearch" placeholder="Search by name or city..." />
              <select id="placeCatFilter">
                <option value="">All Categories</option>
                {% for cat, _ in cat_counts %}<option value="{{ cat }}">{{ cat }}</option>{% endfor %}
              </select>
              <select id="placeStatusFilter">
                <option value="">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
            <div class="table-wrap">
              <table id="placesTable">
                <thead><tr><th>ID</th><th>Destination</th><th>City</th><th>Category</th><th>Rating</th><th>Fee</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {% for p in places %}
                  <tr data-search="{{ (p.place_name ~ ' ' ~ p.city)|lower }}" data-cat="{{ p.category_name }}" data-status="{{ p.status }}">
                    <td style="color:var(--muted);">#{{ p.place_id }}</td>
                    <td><strong>{{ p.place_name }}</strong></td>
                    <td>{{ p.city }}</td>
                    <td>{{ p.category_name }}</td>
                    <td>★ {{ p.rating }}</td>
                    <td>{{ 'Free' if p.entry_fee == 0 else '₹' ~ p.entry_fee }}</td>
                    <td><span class="pill {{ 'pill-ok' if p.status == 'ACTIVE' else 'pill-bad' }}">{{ p.status }}</span></td>
                    <td>
                      <div class="row-actions">
                        <form method="post" action="/admin/places/{{ p.place_id }}/toggle" style="margin:0;">
                          <input type="hidden" name="next_status" value="{{ 'INACTIVE' if p.status == 'ACTIVE' else 'ACTIVE' }}" />
                          <button type="submit" class="btn btn-outline btn-sm">{{ 'Deactivate' if p.status == 'ACTIVE' else 'Activate' }}</button>
                        </form>
                        <form method="post" action="/admin/places/{{ p.place_id }}/delete" style="margin:0;" onsubmit="return confirm('Permanently delete {{ p.place_name }}?');">
                          <button type="submit" class="btn btn-danger btn-sm">Delete</button>
                        </form>
                      </div>
                    </td>
                  </tr>
                  {% endfor %}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <!-- 3. MEDIA & IMAGES -->
        <section class="panel-section" data-section="images" hidden>
          <div class="card">
            <div class="card-head"><div><h2>Media &amp; Image Verification</h2><p>Replace or verify authentic photographs for each destination.</p></div></div>
            <div class="toolbar">
              <input type="search" id="imgSearch" placeholder="Search destination images..." />
              <select id="imgStatusFilter">
                <option value="">All Statuses</option>
                <option value="VERIFIED">Verified</option>
                <option value="MISSING_IMAGE">Missing</option>
                <option value="UNVERIFIED">Unverified</option>
              </select>
            </div>
            <div class="img-grid" id="imgGrid">
              {% for img in images %}
              <form method="post" action="/admin/images/{{ img.place_id }}" class="img-card" data-search="{{ (img.place_name ~ ' ' ~ img.city)|lower }}" data-status="{{ img.verification_status }}">
                {% if img.image_url %}
                  <img src="{{ img.image_url }}" alt="{{ img.place_name }}" loading="lazy" referrerpolicy="no-referrer" />
                {% else %}
                  <div class="img-placeholder">No image available</div>
                {% endif %}
                <div class="img-meta">
                  <strong>{{ img.place_name }}</strong>
                  <span class="pill {{ 'pill-ok' if img.verification_status == 'VERIFIED' else ('pill-bad' if img.verification_status == 'MISSING_IMAGE' else 'pill-warn') }}">{{ img.verification_status }}</span>
                </div>
                <small style="color:var(--muted);">{{ img.city }} · {{ img.image_source or 'No source' }}</small>
                <input name="image_url" type="url" value="{{ img.image_url or '' }}" placeholder="https://..." />
                <button type="submit" class="btn btn-outline btn-sm">Save Image</button>
              </form>
              {% endfor %}
            </div>
          </div>
        </section>

        <!-- 4. TRAVELERS -->
        <section class="panel-section" data-section="users" hidden>
          <div class="card">
            <div class="card-head"><div><h2>Registered Travelers</h2><p>Manage user account access. Passwords and tokens are never displayed.</p></div></div>
            <div class="toolbar">
              <input type="search" id="userSearch" placeholder="Search by name, email, or city..." />
              <select id="userStatusFilter">
                <option value="">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
            <div class="table-wrap">
              <table id="usersTable">
                <thead><tr><th>Name</th><th>Email</th><th>City</th><th>Status</th><th>Joined</th><th>Favorites</th><th>Action</th></tr></thead>
                <tbody>
                  {% for u in users %}
                  <tr data-search="{{ (u.name ~ ' ' ~ u.email ~ ' ' ~ (u.city or ''))|lower }}" data-status="{{ u.status }}">
                    <td><strong>{{ u.name }}</strong></td>
                    <td>{{ u.email }}</td>
                    <td>{{ u.city or '—' }}</td>
                    <td><span class="pill {{ 'pill-ok' if u.status == 'ACTIVE' else 'pill-bad' }}">{{ u.status }}</span></td>
                    <td>{{ (u.created_at or '')[:10] }}</td>
                    <td>♥ {{ u.favorites_count }}</td>
                    <td>
                      <form method="post" action="/admin/users/{{ u.user_id }}/toggle" style="margin:0;">
                        <input type="hidden" name="status" value="{{ 'INACTIVE' if u.status == 'ACTIVE' else 'ACTIVE' }}" />
                        <button type="submit" class="btn btn-outline btn-sm">{{ 'Deactivate' if u.status == 'ACTIVE' else 'Activate' }}</button>
                      </form>
                    </td>
                  </tr>
                  {% else %}
                  <tr><td colspan="7" class="empty-row">No travelers registered yet.</td></tr>
                  {% endfor %}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <!-- 5. RANKING WEIGHTS (v2 - 8 Factors) -->
        <section class="panel-section" data-section="ranking" hidden>
          <div class="card" style="max-width:860px;">
            <div class="card-head"><div><h2>Ranking Score Weights (v2 — 8 Factors)</h2><p>Adjust Engine 2 composite score weights live. Values must be non-negative and sum to exactly 1.00.</p></div></div>
            <form method="post" action="/admin/weights" id="weightsForm" style="display:grid;gap:14px;">
              <div class="grid-form">
                <div><label>Text Relevance (BM25)</label><input class="w-input" name="wRelevance" type="number" step="0.01" min="0" max="1" value="{{ weights.get('wRelevance', 0.20) }}" /></div>
                <div><label>Bayesian Rating</label><input class="w-input" name="wRating" type="number" step="0.01" min="0" max="1" value="{{ weights.get('wRating', 0.25) }}" /></div>
                <div><label>Log Popularity</label><input class="w-input" name="wPopularity" type="number" step="0.01" min="0" max="1" value="{{ weights.get('wPopularity', 0.15) }}" /></div>
                <div><label>Category Match</label><input class="w-input" name="wPreference" type="number" step="0.01" min="0" max="1" value="{{ weights.get('wPreference', 0.15) }}" /></div>
                <div><label>Distance Decay</label><input class="w-input" name="wDistance" type="number" step="0.01" min="0" max="1" value="{{ weights.get('wDistance', 0.10) }}" /></div>
                <div><label>Budget Fit</label><input class="w-input" name="wCost" type="number" step="0.01" min="0" max="1" value="{{ weights.get('wCost', 0.05) }}" /></div>
                <div><label>Personalisation</label><input class="w-input" name="wPersonalisation" type="number" step="0.01" min="0" max="1" value="{{ weights.get('wPersonalisation', 0.05) }}" /></div>
                <div><label>Season Match</label><input class="w-input" name="wSeason" type="number" step="0.01" min="0" max="1" value="{{ weights.get('wSeason', 0.05) }}" /></div>
              </div>
              <div class="weight-summary valid" id="weightSummary"><span>Total Weight Sum</span><span id="weightSumVal">1.00 / 1.00</span></div>
              <div style="display:flex;gap:10px;flex-wrap:wrap;">
                <button type="submit" class="btn" id="weightsSubmitBtn">Apply Ranking Weights</button>
                <button type="submit" formaction="/admin/weights/reset" formnovalidate class="btn btn-outline">Reset to Default</button>
              </div>
            </form>
          </div>
        </section>

        <!-- 6. AUDIT LOGS -->
        <section class="panel-section" data-section="logs" hidden>
          <div class="card">
            <div class="card-head"><div><h2>Security &amp; Audit Logs</h2><p>Timestamped record of admin actions and logins.</p></div></div>
            <div class="toolbar">
              <input type="search" id="logSearch" placeholder="Filter logs by action, admin, or summary..." />
            </div>
            <div class="table-wrap">
              <table id="logsTable">
                <thead><tr><th>Timestamp</th><th>Action</th><th>Performed By</th><th>Summary</th></tr></thead>
                <tbody>
                  {% for l in logs %}
                  <tr data-search="{{ (l.action_type ~ ' ' ~ (l.performed_by or '') ~ ' ' ~ (l.summary or ''))|lower }}">
                    <td style="white-space:nowrap;color:var(--muted);">{{ (l.performed_at or '')[:19] }}</td>
                    <td><strong>{{ l.action_type }}</strong></td>
                    <td>{{ l.performed_by or 'admin' }}</td>
                    <td>{{ l.summary or '' }}</td>
                  </tr>
                  {% else %}
                  <tr><td colspan="4" class="empty-row">No audit logs found.</td></tr>
                  {% endfor %}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <!-- 7. SECURITY -->
        <section class="panel-section" data-section="security" hidden>
          <div class="split">
            <div class="card" style="margin-bottom:0;">
              <div class="card-head"><div><h2>Security Status</h2><p>Live authentication &amp; password posture.</p></div></div>
              <table>
                <tbody>
                  <tr><th>Configuration</th><td>{{ 'Configured (scrypt)' if security.get('configured') else 'Incomplete' }}</td></tr>
                  <tr><th>Password Strength</th><td><span class="pill {{ 'pill-ok' if security.get('strength_status') in ('STRONG','ACCEPTABLE') else 'pill-warn' }}">{{ security.get('strength_status', 'UNKNOWN') }}</span></td></tr>
                  <tr><th>Breach Check (HIBP)</th><td>{{ security.get('breach_status', 'UNKNOWN') }}</td></tr>
                  <tr><th>Last Login By</th><td>{{ security.get('last_login_by') or admin_user }}</td></tr>
                  <tr><th>Last Successful Login</th><td>{{ (security.get('last_login_at') or '')[:19] }}</td></tr>
                  <tr><th>Failed Attempts</th><td>{{ security.get('failed_attempts_total', 0) }}</td></tr>
                  <tr><th>Session Expires</th><td>{{ (security.get('session_expires_at') or '')[:19] }}</td></tr>
                </tbody>
              </table>
            </div>
            <div class="card" style="margin-bottom:0;">
              <div class="card-head"><div><h2>Change Admin Password</h2><p>Updating rotates active sessions automatically.</p></div></div>
              <form method="post" action="/admin/change-password" style="display:grid;gap:12px;">
                <div><label>Current Password</label><input name="current_password" type="password" required placeholder="Enter current password" /></div>
                <div><label>New Password (min 12 chars)</label><input name="new_password" type="password" required minlength="12" placeholder="Strong unique password" /></div>
                <div><label>Confirm New Password</label><input name="confirm_password" type="password" required minlength="12" placeholder="Re-enter new password" /></div>
                <div><button type="submit" class="btn">Update Password &amp; Rotate Session</button></div>
              </form>
            </div>
          </div>
        </section>
      </main>
    </div>
  </div>

  <script>
    const META = {
      overview: ['Overview', 'Snapshot of destinations, travelers, and backend health.'],
      places: ['Destinations', 'Manage tourist places, status, and details.'],
      images: ['Media & Images', 'Verify and replace authentic destination photographs.'],
      users: ['Travelers', 'View registered users and manage account status.'],
      ranking: ['Ranking Weights', 'Configure Engine 2 composite ranking formula weights.'],
      logs: ['Audit Logs', 'Review timestamped admin and security events.'],
      security: ['Security', 'Password health, login history, and credential rotation.']
    };

    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sbBackdrop');
    const closeDrawer = () => { sidebar.classList.remove('open'); backdrop.classList.remove('open'); };
    document.getElementById('menuBtn').addEventListener('click', () => { sidebar.classList.toggle('open'); backdrop.classList.toggle('open'); });
    backdrop.addEventListener('click', closeDrawer);

    function showSection(name) {
      const target = META[name] ? name : 'overview';
      document.querySelectorAll('.sb-link[data-nav]').forEach(b => b.classList.toggle('active', b.dataset.nav === target));
      document.querySelectorAll('.panel-section').forEach(s => s.hidden = s.dataset.section !== target);
      document.getElementById('topTitle').textContent = META[target][0];
      document.getElementById('topSub').textContent = META[target][1];
      const url = new URL(window.location.href);
      url.searchParams.set('tab', target);
      window.history.replaceState({}, '', url);
      closeDrawer();
    }

    document.querySelectorAll('[data-nav]').forEach(btn => btn.addEventListener('click', () => showSection(btn.dataset.nav)));
    document.querySelectorAll('[data-jump]').forEach(btn => btn.addEventListener('click', () => showSection(btn.dataset.jump)));

    function openAddPlace() {
      showSection('places');
      const box = document.getElementById('addPlaceBox');
      if (box) { box.open = true; box.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    }
    document.getElementById('quickAddPlaceBtn').addEventListener('click', openAddPlace);
    document.getElementById('qaAddPlace').addEventListener('click', openAddPlace);

    // Initialize active tab from URL ?tab=...
    const initialTab = new URLSearchParams(window.location.search).get('tab') || '{{ active_tab }}' || 'overview';
    showSection(initialTab);

    // Client-side table/grid filtering
    function bindFilter(searchId, itemsSel, catId, statusId) {
      const s = document.getElementById(searchId);
      const c = catId ? document.getElementById(catId) : null;
      const st = statusId ? document.getElementById(statusId) : null;
      const apply = () => {
        const q = (s?.value || '').trim().toLowerCase();
        const cv = c?.value || '';
        const sv = st?.value || '';
        document.querySelectorAll(itemsSel).forEach(el => {
          const okQ = !q || (el.dataset.search || '').includes(q);
          const okC = !cv || el.dataset.cat === cv;
          const okS = !sv || el.dataset.status === sv;
          el.style.display = (okQ && okC && okS) ? '' : 'none';
        });
      };
      s?.addEventListener('input', apply);
      c?.addEventListener('change', apply);
      st?.addEventListener('change', apply);
    }
    bindFilter('placeSearch', '#placesTable tbody tr[data-search]', 'placeCatFilter', 'placeStatusFilter');
    bindFilter('imgSearch', '#imgGrid .img-card', null, 'imgStatusFilter');
    bindFilter('userSearch', '#usersTable tbody tr[data-search]', null, 'userStatusFilter');
    bindFilter('logSearch', '#logsTable tbody tr[data-search]', null, null);

    // Live ranking weight sum validation
    const wInputs = document.querySelectorAll('.w-input');
    const wBox = document.getElementById('weightSummary');
    const wVal = document.getElementById('weightSumVal');
    const wBtn = document.getElementById('weightsSubmitBtn');
    function updateWeightSum() {
      let sum = 0;
      wInputs.forEach(i => sum += parseFloat(i.value || '0') || 0);
      const valid = Math.abs(sum - 1.0) < 0.001;
      wVal.textContent = sum.toFixed(2) + ' / 1.00';
      wBox.classList.toggle('valid', valid);
      wBox.classList.toggle('invalid', !valid);
      wBtn.disabled = !valid;
    }
    wInputs.forEach(i => i.addEventListener('input', updateWeightSum));
    if (wInputs.length) updateWeightSum();

    // Floating auth toast notification (top-right, 3s, prevents duplicates)
    (function () {
      let timer;
      function showYToast(msg, type) {
        if (!msg) return;
        const el = document.getElementById('yToast');
        if (!el) return;
        const isErr = type === 'error';
        el.className = 'y-toast ' + (isErr ? 'y-toast--error' : 'y-toast--success');
        el.innerHTML = '<span class="y-toast-ico" aria-hidden="true">' + (isErr ? '!' : '✓') + '</span><span></span>';
        el.lastChild.textContent = msg;
        void el.offsetWidth;
        el.classList.add('show');
        clearTimeout(timer);
        timer = setTimeout(() => el.classList.remove('show'), 3500);
      }
      const p = new URLSearchParams(window.location.search);
      const t = p.get('toast');
      if (t) {
        showYToast(t, p.get('toast_type') || 'success');
        p.delete('toast'); p.delete('toast_type');
        const clean = window.location.pathname + (p.toString() ? '?' + p.toString() : '');
        window.history.replaceState({}, '', clean);
      }
    })();
  </script>
  <div class="confirm-overlay" id="adminLogoutModal" role="dialog" aria-modal="true" aria-labelledby="adminLogoutTitle" aria-describedby="adminLogoutDesc">
    <div class="confirm-card">
      <div class="confirm-ico" aria-hidden="true">?</div>
      <h3 id="adminLogoutTitle">Confirm Logout</h3>
      <p id="adminLogoutDesc">Are you sure you want to log out of the YATRA Admin Dashboard?</p>
      <div class="confirm-actions">
        <button type="button" class="c-btn c-btn-cancel" id="adminLogoutCancel">Cancel</button>
        <button type="button" class="c-btn c-btn-confirm" id="adminLogoutConfirm">Yes, Logout</button>
      </div>
    </div>
  </div>
  <script>
    (function () {
      const modal = document.getElementById('adminLogoutModal');
      const cancelBtn = document.getElementById('adminLogoutCancel');
      const confirmBtn = document.getElementById('adminLogoutConfirm');
      let pendingHref = '';
      let navigating = false;
      function closeModal() {
        modal.classList.remove('open');
        pendingHref = '';
        navigating = false;
        confirmBtn.disabled = false;
      }
      document.querySelectorAll('a[href="/admin/logout"]').forEach(link => {
        link.addEventListener('click', e => {
          e.preventDefault();
          pendingHref = link.getAttribute('href');
          modal.classList.add('open');
        });
      });
      cancelBtn.addEventListener('click', closeModal);
      confirmBtn.addEventListener('click', () => {
        if (navigating || !pendingHref) return;
        navigating = true;
        confirmBtn.disabled = true;
        window.location.href = pendingHref;
      });
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
      });
    })();
  </script>
  <div id="yToast" class="y-toast" role="status" aria-live="polite"></div>
</body>
</html>"""


def _auth_headers() -> dict:
    tok = session.get("admin_token", "")
    return {"Authorization": f"Bearer {tok}", "Content-Type": "application/json"} if tok else {}


def _dash_redirect(tab: str, notice: str | None = None, error: str | None = None):
    params = [f"tab={quote_plus(tab)}"]
    if notice:
        params.append(f"notice={quote_plus(notice)}")
    if error:
        params.append(f"error={quote_plus(error)}")
    return redirect(f"/admin/dashboard?{'&'.join(params)}")


@app.route("/")
def home():
    return send_from_directory(BASE_DIR, "index.html")


@app.route("/admin", methods=["GET", "POST"])
@app.route("/admin/login", methods=["GET", "POST"])
def admin_login():
    if request.method == "GET":
        if session.get("admin_token"):
            try:
                r = requests.get(f"{BACKEND_URL}/auth/session", headers=_auth_headers(), timeout=2.0)
                if r.status_code == 200:
                    return redirect("/admin/dashboard")
            except Exception:
                pass
            session.pop("admin_token", None)
        return render_template_string(ADMIN_LOGIN_HTML, error=None, selected_user="")

    username = (request.form.get("username") or "").strip()
    password = (request.form.get("password") or "").strip()
    try:
        r = requests.post(
            f"{BACKEND_URL}/auth/login",
            json={"username": username, "password": password},
            timeout=5.0,
        )
        data = r.json() if r.content else {}
        if r.status_code == 200 and data.get("token"):
            session["admin_token"] = data["token"]
            session["admin_user"] = data.get("username") or username
            msg = quote_plus("Admin login successful! Welcome to the YATRA Admin Dashboard.")
            return redirect(f"/admin/dashboard?toast={msg}&toast_type=success")
        err_msg = (
            "Invalid admin username or password. Please try again."
            if r.status_code == 401
            else (data.get("message") or "Invalid admin username or password. Please try again.")
        )
        return render_template_string(ADMIN_LOGIN_HTML, error=err_msg, selected_user=username), r.status_code
    except Exception:
        return render_template_string(ADMIN_LOGIN_HTML, error="Could not reach Engine 2 backend on port 5000.", selected_user=username), 503


@app.route("/admin/dashboard")
def admin_dashboard():
    if not session.get("admin_token"):
        return redirect("/admin")
    headers = _auth_headers()
    try:
        ov_res = requests.get(f"{BACKEND_URL}/api/admin/overview", headers=headers, timeout=3.0)
        if ov_res.status_code == 401:
            session.pop("admin_token", None)
            return redirect("/admin")
        overview = ov_res.json()
        places = requests.get(f"{BACKEND_URL}/admin/places", headers=headers, timeout=3.0).json().get("places", [])
        images = requests.get(f"{BACKEND_URL}/api/admin/images", headers=headers, timeout=3.0).json().get("images", [])
        users = requests.get(f"{BACKEND_URL}/api/admin/users", headers=headers, timeout=3.0).json().get("users", [])
        weights = requests.get(f"{BACKEND_URL}/api/admin/weights", headers=headers, timeout=3.0).json().get("weights", {})
        security = requests.get(f"{BACKEND_URL}/api/admin/security", headers=headers, timeout=3.0).json()
        logs = requests.get(f"{BACKEND_URL}/api/audit-logs?limit=60", headers=headers, timeout=3.0).json().get("audit_logs", [])
    except Exception:
        return render_template_string(ADMIN_LOGIN_HTML, error="Backend connection lost. Please sign in again.", selected_user=""), 503

    cat_counter = Counter(p.get("category_name") or "Other" for p in places)
    cat_counts = cat_counter.most_common()
    max_cat_count = max((c for _, c in cat_counts), default=1)
    ratings = [float(p.get("rating") or 0) for p in places if p.get("rating")]
    avg_rating = f"{(sum(ratings) / len(ratings)):.2f}" if ratings else "0.00"

    return render_template_string(
        ADMIN_DASHBOARD_HTML,
        admin_user=session.get("admin_user", "Admin"),
        overview=overview,
        places=places,
        images=images,
        users=users,
        weights=weights,
        security=security,
        logs=logs,
        cat_counts=cat_counts,
        max_cat_count=max_cat_count,
        avg_rating=avg_rating,
        active_tab=request.args.get("tab") or "overview",
        notice=request.args.get("notice"),
        error=request.args.get("error"),
    )


@app.route("/admin/places/add", methods=["POST"])
def admin_add_place():
    if not session.get("admin_token"):
        return redirect("/admin")
    lat_raw = (request.form.get("lat") or "").strip()
    lng_raw = (request.form.get("lng") or "").strip()
    lat_val = float(lat_raw) if lat_raw != "" else None
    lng_val = float(lng_raw) if lng_raw != "" else None
    if lat_val is not None and (lat_val < -90 or lat_val > 90):
        return _dash_redirect("places", error="Latitude must be between -90 and 90.")
    if lng_val is not None and (lng_val < -180 or lng_val > 180):
        return _dash_redirect("places", error="Longitude must be between -180 and 180.")
    payload = {
        "place_name": request.form.get("place_name"),
        "city": request.form.get("city"),
        "state": request.form.get("state") or "Karnataka",
        "category_id": int(request.form.get("category_id") or 3),
        "entry_fee": float(request.form.get("entry_fee") or 0),
        "distance_km": None,
        "rating": float(request.form.get("rating") or 4.5),
        "review_count": int(request.form.get("review_count") or 0),
        "popularity": int(request.form.get("popularity") or 80),
        "lat": lat_val,
        "lng": lng_val,
        "tags": request.form.get("tags") or "",
        "best_season": request.form.get("best_season") or "October to March",
        "visit_duration_hours": float(request.form.get("visit_duration_hours") or 2.0),
        "description": request.form.get("description") or "",
        "image_url": request.form.get("image_url") or "",
    }
    r = requests.post(f"{BACKEND_URL}/admin/places", json=payload, headers=_auth_headers(), timeout=3.0)
    if r.status_code == 201:
        return _dash_redirect("places", notice="Destination added successfully.")
    return _dash_redirect("places", error=(r.json() if r.content else {}).get("error", "Failed to add destination."))


@app.route("/admin/places/<place_id>/toggle", methods=["POST"])
def admin_toggle_place(place_id: str):
    if not session.get("admin_token"):
        return redirect("/admin")
    next_status = request.form.get("next_status") or "INACTIVE"
    requests.patch(f"{BACKEND_URL}/admin/places/{place_id}", json={"status": next_status}, headers=_auth_headers(), timeout=3.0)
    return _dash_redirect("places", notice=f"Destination status updated to {next_status}.")


@app.route("/admin/places/<place_id>/delete", methods=["POST"])
def admin_delete_place(place_id: str):
    if not session.get("admin_token"):
        return redirect("/admin")
    requests.delete(f"{BACKEND_URL}/admin/places/{place_id}?hard=true", headers=_auth_headers(), timeout=3.0)
    return _dash_redirect("places", notice="Destination deleted.")


@app.route("/admin/images/<place_id>", methods=["POST"])
def admin_update_image(place_id: str):
    if not session.get("admin_token"):
        return redirect("/admin")
    url = (request.form.get("image_url") or "").strip()
    r = requests.patch(
        f"{BACKEND_URL}/api/admin/images/{place_id}",
        json={"image_url": url, "verification_status": "VERIFIED" if url else "MISSING_IMAGE"},
        headers=_auth_headers(),
        timeout=3.0,
    )
    if r.status_code == 200:
        return _dash_redirect("images", notice="Destination image updated.")
    return _dash_redirect("images", error=(r.json() if r.content else {}).get("error", "Invalid image URL."))


@app.route("/admin/users/<user_id>/toggle", methods=["POST"])
def admin_toggle_user(user_id: str):
    if not session.get("admin_token"):
        return redirect("/admin")
    next_status = request.form.get("status") or "INACTIVE"
    requests.patch(f"{BACKEND_URL}/api/admin/users/{user_id}", json={"status": next_status}, headers=_auth_headers(), timeout=3.0)
    return _dash_redirect("users", notice=f"Traveler account set to {next_status}.")


@app.route("/admin/weights", methods=["POST"])
def admin_update_weights():
    if not session.get("admin_token"):
        return redirect("/admin")
    weights = {
        "wRelevance": float(request.form.get("wRelevance") or 0.0),
        "wRating": float(request.form.get("wRating") or 0.25),
        "wPopularity": float(request.form.get("wPopularity") or 0.15),
        "wPreference": float(request.form.get("wPreference") or 0.15),
        "wDistance": float(request.form.get("wDistance") or 0.10),
        "wCost": float(request.form.get("wCost") or 0.05),
        "wPersonalisation": float(request.form.get("wPersonalisation") or 0.05),
        "wSeason": float(request.form.get("wSeason") or 0.05),
    }
    r = requests.patch(f"{BACKEND_URL}/api/admin/weights", json={"weights": weights}, headers=_auth_headers(), timeout=3.0)
    if r.status_code == 200:
        return _dash_redirect("ranking", notice="Ranking weights updated.")
    return _dash_redirect("ranking", error=(r.json() if r.content else {}).get("error", "Weights must sum to 1.00."))


@app.route("/admin/weights/reset", methods=["POST"])
def admin_reset_weights():
    if not session.get("admin_token"):
        return redirect("/admin")
    r = requests.post(f"{BACKEND_URL}/api/admin/weights/reset", headers=_auth_headers(), timeout=3.0)
    if r.status_code == 200:
        return _dash_redirect("ranking", notice="Ranking weights reset to defaults.")
    return _dash_redirect("ranking", error="Could not reset ranking weights.")


@app.route("/admin/change-password", methods=["POST"])
def admin_change_password():
    if not session.get("admin_token"):
        return redirect("/admin")
    payload = {
        "current_password": request.form.get("current_password"),
        "new_password": request.form.get("new_password"),
        "confirm_password": request.form.get("confirm_password"),
    }
    r = requests.post(f"{BACKEND_URL}/api/admin/change-password", json=payload, headers=_auth_headers(), timeout=5.0)
    data = r.json() if r.content else {}
    if r.status_code == 200 and data.get("token"):
        session["admin_token"] = data["token"]
        return _dash_redirect("security", notice="Admin password updated and sessions rotated.")
    return _dash_redirect("security", error=data.get("error", "Could not update password."))


@app.route("/admin/export/<fmt>")
def admin_export(fmt: str):
    if not session.get("admin_token"):
        return redirect("/admin")
    r = requests.get(f"{BACKEND_URL}/api/admin/export?format={fmt}", headers=_auth_headers(), timeout=5.0)
    return Response(r.content, status=r.status_code, mimetype=r.headers.get("Content-Type", "application/json"))


@app.route("/admin/logout")
def admin_logout():
    logout_error = None
    if session.get("admin_token"):
        try:
            r = requests.post(f"{BACKEND_URL}/auth/logout", headers=_auth_headers(), timeout=2.0)
            if r.status_code >= 400:
                data = r.json() if r.content else {}
                logout_error = data.get("error") or data.get("message") or "Admin logout failed."
        except Exception:
            logout_error = "Could not reach backend to complete logout."
    if logout_error:
        msg = quote_plus(logout_error)
        return redirect(f"/admin/dashboard?toast={msg}&toast_type=error")
    session.pop("admin_token", None)
    session.pop("admin_user", None)
    msg = quote_plus("Admin logged out successfully.")
    return redirect(f"/admin?toast={msg}&toast_type=success")


@app.route("/<path:filename>")
def static_files(filename: str):
    return send_from_directory(BASE_DIR, filename)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", "8000")), debug=False)
