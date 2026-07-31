'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import * as XLSX from 'xlsx';

interface RacerStatItem {
  id: string;
  first_name: string;
  surname: string;
  id_number: string;
  cellphone: string;
  email: string;
  car_type: string;
  car_reg_number: string;
  race_number: number | null;
  events_entered: number;
  events_raced: number;
  is_blocked: boolean;
}

export default function RacerStatsReport() {
  const [racers, setRacers] = useState<RacerStatItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [bracketFilter, setBracketFilter] = useState<string>('ALL');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // 1. Fetch racer data (filtering out drivers who have never entered an event at DB level)
  const fetchRacerStats = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('racers')
      .select(
        'id, first_name, surname, id_number, cellphone, email, car_type, car_reg_number, race_number, events_entered, events_raced, is_blocked'
      )
      .gt('events_entered', 0) // Only query drivers with >0 entries
      .order('surname', { ascending: true });

    setLoading(false);

    if (error) {
      console.error('Error fetching racer stats:', error.message);
    } else if (data) {
      setRacers(data as RacerStatItem[]);
    }
  }, []);

  useEffect(() => {
    fetchRacerStats();
  }, [fetchRacerStats]);

  // 2. Attendance percentage & bracket helper
  const calculateBracket = (entered: number, raced: number) => {
    if (!entered || entered === 0) return { pct: 0, label: 'NONE', color: 'bg-slate-100 text-slate-700 border-slate-200' };
    const pct = Math.round((raced / entered) * 100);

    if (pct <= 30) {
      return { pct, label: 'RED', color: 'bg-red-100 text-red-800 border-red-200' };
    } else if (pct <= 70) {
      return { pct, label: 'AMBER', color: 'bg-amber-100 text-amber-800 border-amber-200' };
    } else {
      return { pct, label: 'GREEN', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
    }
  };

  // 3. Toggle racer blocked status
  const toggleBlockStatus = async (racerId: string, currentStatus: boolean) => {
    setUpdatingId(racerId);
    const nextStatus = !currentStatus;

    const { error } = await supabase
      .from('racers')
      .update({ is_blocked: nextStatus })
      .eq('id', racerId);

    setUpdatingId(null);

    if (error) {
      alert(`Failed to update block status: ${error.message}`);
    } else {
      setRacers((prev) =>
        prev.map((r) => (r.id === racerId ? { ...r, is_blocked: nextStatus } : r))
      );
    }
  };

  // 4. Filtering logic (excludes drivers with 0 entered events)
  const filteredRacers = racers.filter((r) => {
    const entered = r.events_entered || 0;
    
    // Explicitly exclude drivers who haven't entered any events
    if (entered === 0) {
      return false;
    }

    const raced = r.events_raced || 0;
    const bracket = calculateBracket(entered, raced);

    // Filter by Bracket
    if (bracketFilter !== 'ALL' && bracket.label !== bracketFilter) {
      return false;
    }

    // Filter by Search Query
    const q = search.toLowerCase();
    return (
      r.first_name?.toLowerCase().includes(q) ||
      r.surname?.toLowerCase().includes(q) ||
      r.id_number?.toLowerCase().includes(q) ||
      r.car_reg_number?.toLowerCase().includes(q) ||
      String(r.race_number || '').includes(q)
    );
  });

  // 5. Excel Export
  const exportToExcel = () => {
    const rows = filteredRacers.map((r) => {
      const entered = r.events_entered || 0;
      const raced = r.events_raced || 0;
      const bracket = calculateBracket(entered, raced);

      return {
        'Race #': r.race_number || 'N/A',
        'First Name': r.first_name,
        'Surname': r.surname,
        'ID / Passport': r.id_number,
        'Cellphone': r.cellphone,
        'Email': r.email,
        'Vehicle': r.car_type,
        'Registration #': r.car_reg_number,
        'Events Entered': entered,
        'Events Raced': raced,
        'Attendance %': `${bracket.pct}%`,
        'Bracket Classification': bracket.label,
        'Account Status': r.is_blocked ? 'BLOCKED' : 'ACTIVE',
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Active Racer Stats');
    XLSX.writeFile(workbook, `Active_Racer_Stats_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <div className="min-h-screen bg-[#f5f6f7] font-sans text-slate-800 p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Top Control Bar */}
        <div className="bg-white border border-[#d9d9d9] rounded-sm p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-wide">Active Racer Participation & Status Report</h1>
            <p className="text-xs text-slate-500 mt-1">
              Classifying active drivers by show-rate percentage (Red ≤30%, Amber 31–70%, Green ≥71%). Drivers with 0 entries are excluded.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Bracket Filter Dropdown */}
            <select
              value={bracketFilter}
              onChange={(e) => setBracketFilter(e.target.value)}
              className="bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm px-3 py-2 text-sm font-semibold text-slate-800 focus:outline-none focus:border-[#0a6ed1]"
            >
              <option value="ALL">All Active Brackets</option>
              <option value="GREEN">Green (71% – 100%)</option>
              <option value="AMBER">Amber (31% – 70%)</option>
              <option value="RED">Red (1% – 30%)</option>
            </select>

            {/* Quick Search */}
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search racer, ID or reg..."
              className="bg-white border border-[#d9d9d9] rounded-sm px-3 py-2 text-sm focus:outline-none focus:border-[#0a6ed1]"
            />

            {/* Export Button */}
            <button
              onClick={exportToExcel}
              disabled={filteredRacers.length === 0 || loading}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2.5 rounded shadow-sm transition disabled:opacity-50"
            >
              Export Excel
            </button>
          </div>
        </div>

        {/* Stats Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="bg-white border border-[#d9d9d9] rounded-sm p-4 shadow-sm">
            <div className="text-xs font-bold text-slate-500 uppercase">Active Entered Drivers</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {racers.filter((r) => (r.events_entered || 0) > 0).length}
            </div>
          </div>
          <div className="bg-white border border-emerald-200 rounded-sm p-4 shadow-sm bg-emerald-50/30">
            <div className="text-xs font-bold text-emerald-700 uppercase">Green Bracket (≥71%)</div>
            <div className="text-2xl font-bold text-emerald-800 mt-1">
              {racers.filter((r) => (r.events_entered || 0) > 0 && calculateBracket(r.events_entered, r.events_raced || 0).label === 'GREEN').length}
            </div>
          </div>
          <div className="bg-white border border-amber-200 rounded-sm p-4 shadow-sm bg-amber-50/30">
            <div className="text-xs font-bold text-amber-700 uppercase">Amber Bracket (31–70%)</div>
            <div className="text-2xl font-bold text-amber-800 mt-1">
              {racers.filter((r) => (r.events_entered || 0) > 0 && calculateBracket(r.events_entered, r.events_raced || 0).label === 'AMBER').length}
            </div>
          </div>
          <div className="bg-white border border-red-200 rounded-sm p-4 shadow-sm bg-red-50/30">
            <div className="text-xs font-bold text-red-700 uppercase">Red Bracket (1–30%)</div>
            <div className="text-2xl font-bold text-red-800 mt-1">
              {racers.filter((r) => (r.events_entered || 0) > 0 && calculateBracket(r.events_entered, r.events_raced || 0).label === 'RED').length}
            </div>
          </div>
        </div>

        {/* Data Table */}
        <div className="bg-white border border-[#d9d9d9] rounded-sm shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading racer statistics...</div>
          ) : filteredRacers.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No active drivers with entries found matching criteria.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-600 text-xs font-bold uppercase tracking-wider border-b border-slate-200">
                    <th className="py-3 px-4">Race #</th>
                    <th className="py-3 px-4">Racer</th>
                    <th className="py-3 px-4">Vehicle</th>
                    <th className="py-3 px-4 text-center">Entered</th>
                    <th className="py-3 px-4 text-center">Raced</th>
                    <th className="py-3 px-4 text-center">Participation</th>
                    <th className="py-3 px-4 text-center">Bracket</th>
                    <th className="py-3 px-4 text-center">Actions / Block Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRacers.map((racer) => {
                    const entered = racer.events_entered || 0;
                    const raced = racer.events_raced || 0;
                    const bracket = calculateBracket(entered, raced);

                    return (
                      <tr key={racer.id} className="hover:bg-slate-50 transition">
                        <td className="py-3 px-4 font-mono font-bold text-[#0a6ed1]">
                          #{racer.race_number || '---'}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{racer.first_name} {racer.surname}</div>
                          <div className="text-xs text-slate-400 font-mono">{racer.id_number}</div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          <div>{racer.car_type}</div>
                          <div className="font-mono text-slate-400">{racer.car_reg_number}</div>
                        </td>
                        <td className="py-3 px-4 text-center font-semibold text-slate-800">{entered}</td>
                        <td className="py-3 px-4 text-center font-semibold text-slate-800">{raced}</td>
                        <td className="py-3 px-4 text-center font-bold text-slate-900">
                          {bracket.pct}%
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded border ${bracket.color}`}>
                            {bracket.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => toggleBlockStatus(racer.id, racer.is_blocked)}
                            disabled={updatingId === racer.id}
                            className={`px-3 py-1.5 rounded text-xs font-bold transition shadow-sm ${
                              racer.is_blocked
                                ? 'bg-red-600 hover:bg-red-700 text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300'
                            }`}
                          >
                            {updatingId === racer.id
                              ? 'Updating...'
                              : racer.is_blocked
                              ? 'UN-BLOCK'
                              : 'Block'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}