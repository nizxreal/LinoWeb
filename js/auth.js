(function (global) {
  'use strict';

  const SESSION_KEY = 'lino_auth_session_v2';

  // Default accounts for static-site access gate.
  // Passwords can be changed here before deploying.
  const DEFAULT_USERS = [
    {
      username: 'admin',
      passwordHash: 'lino2026', // simple & reliable across file:// and https://
      name: 'Administrator Lab',
      role: 'Admin',
      division: 'Lead Mechatronics'
    },
    {
      username: 'teknisi',
      passwordHash: 'lab123',
      name: 'Teknisi Bengkel',
      role: 'Teknisi',
      division: 'Electronics & Soldering'
    }
  ];

  function getSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function login(username, password, remember) {
    const cleanUser = String(username || '').trim().toLowerCase();
    const cleanPass = String(password || '');
    const found = DEFAULT_USERS.find(
      (u) => u.username.toLowerCase() === cleanUser && u.passwordHash === cleanPass
    );

    if (!found) {
      return { ok: false, error: 'Username atau password salah.' };
    }

    const session = {
      username: found.username,
      name: found.name,
      role: found.role,
      division: found.division,
      loginAt: new Date().toISOString()
    };

    try {
      const serialized = JSON.stringify(session);
      sessionStorage.setItem(SESSION_KEY, serialized);
      if (remember) {
        localStorage.setItem(SESSION_KEY, serialized);
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }

    return { ok: true, session };
  }

  function logout() {
    try {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore
    }
  }

  global.LinoAuth = {
    getSession,
    login,
    logout,
    DEFAULT_USERS
  };
})(typeof window !== 'undefined' ? window : globalThis);
