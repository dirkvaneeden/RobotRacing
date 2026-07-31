'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';

// Initialize Supabase client
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default function HomePage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [currentUser, setCurrentUser] = useState<string | null>(null);
  const [loginError, setLoginError] = useState('');
  const [loading, setLoading] = useState(false);

  // New User Creation State
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [createMsg, setCreateMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [creatingUser, setCreatingUser] = useState(false);

  // Check existing session on load
  useEffect(() => {
    const savedUser = localStorage.getItem('trackside_admin_user');
    if (savedUser) {
      setIsLoggedIn(true);
      setCurrentUser(savedUser);
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('username', username.trim())
        .eq('password', password)
        .single();

      if (error || !data) {
        setLoginError('Invalid credentials');
      } else {
        setIsLoggedIn(true);
        setCurrentUser(data.username);
        localStorage.setItem('trackside_admin_user', data.username);
        setUsername('');
        setPassword('');
      }
    } catch (err) {
      setLoginError('Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setCurrentUser(null);
    localStorage.removeItem('trackside_admin_user');
    setShowAddUserModal(false);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateMsg(null);
    setCreatingUser(true);

    try {
      const { data, error } = await supabase
        .from('users')
        .insert([
          {
            username: newUsername.trim(),
            password: newPassword,
            role: 'admin',
          },
        ])
        .select();

      if (error) {
        if (error.code === '23505') {
          setCreateMsg({ text: 'Username already exists!', type: 'error' });
        } else {
          setCreateMsg({ text: 'Failed to create user.', type: 'error' });
        }
      } else {
        setCreateMsg({ text: `User @${newUsername} created successfully!`, type: 'success' });
        setNewUsername('');
        setNewPassword('');
      }
    } catch (err) {
      setCreateMsg({ text: 'An unexpected error occurred.', type: 'error' });
    } finally {
      setCreatingUser(false);
    }
  };

  const navigationCards = [
    {
      title: 'Check-In',
      description: 'Check in racers as they arrive trackside and verify active registrations.',
      href: '/check-in',
      badge: 'Gate Operations',
      accentColor: 'border-l-emerald-500',
      iconBg: 'bg-emerald-50 text-emerald-600',
      requiresAdmin: true,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      title: 'Start Line Management',
      description: 'Staging lane control, lane assignments, and line-up management.',
      href: '/marshal',
      badge: 'Staging Lane',
      accentColor: 'border-l-orange-500',
      iconBg: 'bg-orange-50 text-orange-600',
      requiresAdmin: true,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
        </svg>
      ),
    },
        {
      title: 'Driver Events Report & Export',
      description: 'View registered racers, monitor check-in status, and export official trackside Excel sheets.',
      href: '/eventrosterreport',
      badge: 'Report',
      accentColor: 'border-l-emerald-600',
      iconBg: 'bg-emerald-50 text-emerald-700',
      requiresAdmin: true,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
    },
    {
      title: 'Driver Stats & Export',
      description: 'View registered racers, monitor check-in status, and export official trackside Excel sheets.',
      href: '/reports',
      badge: 'Report',
      accentColor: 'border-l-emerald-600',
      iconBg: 'bg-emerald-50 text-emerald-700',
      requiresAdmin: true,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
    },
    {
      title: 'Admin Dashboard',
      description: 'System-wide oversight, administrative tools, global controls, and configurations.',
      href: '/admin',
      badge: 'System Admin',
      accentColor: 'border-l-rose-500',
      iconBg: 'bg-rose-50 text-rose-600',
      requiresAdmin: true,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
    },
        {
      title: 'Event Management',
      description: 'Create new drag events, update track schedules, and configure event parameters.',
      href: '/events',
      badge: 'Admin',
      accentColor: 'border-l-amber-500',
      iconBg: 'bg-amber-50 text-amber-600',
      requiresAdmin: true,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
        </svg>
      ),
    },
        {
      title: 'Driver Registration',
      description: 'Self-service or entry kiosk for drivers registering for current or upcoming events.',
      href: '/driverregistration',
      badge: 'New Registrations',
      accentColor: 'border-l-teal-500',
      iconBg: 'bg-teal-50 text-teal-600',
      requiresAdmin: false,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
        </svg>
      ),
    },
    {
      title: 'Event Registration',
      description: 'Register for upcoming events you wish to participate in.',
      href: '/register',
      badge: 'Racers',
      accentColor: 'border-l-indigo-500',
      iconBg: 'bg-indigo-50 text-indigo-600',
      requiresAdmin: false,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ),
    },

  ];

  const visibleCards = isLoggedIn
    ? navigationCards
    : navigationCards.filter((card) => !card.requiresAdmin);

  return (
    <div className="min-h-screen bg-[#f5f6f7] font-sans text-slate-800 p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header Banner */}
        <div className="bg-white border border-[#d9d9d9] rounded-sm p-6 md:p-8 shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-1 max-w-xl">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0a6ed1]">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              <span>Trackside Operations Dashboard</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
              Drag Race Management System
            </h1>
            <p className="text-sm text-slate-500">
              Central control hub for managing event rosters, staging lanes, check-in, and registrations.
            </p>
          </div>

          {/* Admin Login & User Management Area */}
          <div className="w-full lg:w-auto bg-slate-50 p-4 rounded border border-slate-200">
            {isLoggedIn ? (
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                <div className="text-left sm:text-right">
                  <p className="text-xs text-slate-500 font-medium">Logged in as</p>
                  <p className="text-sm font-bold text-slate-900">@{currentUser}</p>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    onClick={() => {
                      setShowAddUserModal(!showAddUserModal);
                      setCreateMsg(null);
                    }}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-2 rounded transition flex items-center gap-1"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                    </svg>
                    <span>+ Add Admin</span>
                  </button>
                  <button
                    onClick={handleLogout}
                    className="bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold px-3 py-2 rounded transition"
                  >
                    Log Out
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleLogin} className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Admin Login</span>
                  {loginError && <span className="text-[11px] font-bold text-rose-600">{loginError}</span>}
                </div>
                <div className="flex flex-col sm:flex-row items-center gap-2">
                  <input
                    type="text"
                    placeholder="Username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    className="w-full sm:w-36 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:border-[#0a6ed1]"
                  />
                  <input
                    type="password"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full sm:w-36 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:border-[#0a6ed1]"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full sm:w-auto bg-[#0a6ed1] hover:bg-blue-700 text-white text-xs font-bold px-4 py-1.5 rounded transition disabled:opacity-50"
                  >
                    {loading ? '...' : 'Login'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Create New Admin User Dropdown Panel */}
        {isLoggedIn && showAddUserModal && (
          <div className="bg-white border-2 border-emerald-500 rounded p-5 shadow-md space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                  Create New Trackside Administrator
                </h3>
                <p className="text-xs text-slate-500">
                  New users will have full administrative access to all race modules.
                </p>
              </div>
              <button
                onClick={() => setShowAddUserModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="flex flex-col sm:flex-row items-end gap-3">
              <div className="w-full sm:w-1/3 space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">New Username</label>
                <input
                  type="text"
                  placeholder="e.g. donovan"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="w-full sm:w-1/3 space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Password</label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded focus:outline-none focus:border-emerald-500"
                />
              </div>
              <button
                type="submit"
                disabled={creatingUser}
                className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-5 py-2.5 rounded transition disabled:opacity-50"
              >
                {creatingUser ? 'Creating...' : 'Save User'}
              </button>
            </form>

            {createMsg && (
              <div
                className={`p-2.5 rounded text-xs font-bold ${
                  createMsg.type === 'success'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {createMsg.text}
              </div>
            )}
          </div>
        )}

        {/* Core Navigation Grid */}
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Available Modules ({visibleCards.length})
            </h2>
            <span className="text-xs text-slate-400">
              {isLoggedIn ? 'Full Admin Access' : 'Public Driver View'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleCards.map((card) => (
              <Link
                key={card.href}
                href={card.href}
                className={`group bg-white border border-[#d9d9d9] border-l-4 ${card.accentColor} rounded-sm p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3.5">
                    <div className={`p-3 rounded-md ${card.iconBg}`}>
                      {card.icon}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 group-hover:text-[#0a6ed1] transition">
                        {card.title}
                      </h3>
                      <span className="inline-block text-[10px] font-semibold text-slate-500 uppercase tracking-wider bg-slate-100 px-2 py-0.5 rounded border border-slate-200 mt-1">
                        {card.badge}
                      </span>
                    </div>
                  </div>

                  <svg className="w-5 h-5 text-slate-400 group-hover:text-[#0a6ed1] group-hover:translate-x-1 transition-all shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                  </svg>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {card.description}
                </p>
              </Link>
            ))}
          </div>
        </div>

        {/* System Info Footer */}
        <div className="bg-[#f8f9fa] border border-[#e2e8f0] rounded-sm p-4 text-center text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Connected to Supabase DB • Next.js App Router</span>
          <span className="font-mono text-[11px] text-slate-400">
            {isLoggedIn ? 'Admin Session Active' : 'Public Mode'}
          </span>
        </div>

      </div>
    </div>
  );
}