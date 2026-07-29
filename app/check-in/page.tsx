'use client';

import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { supabase } from '../../lib/supabase';

interface EventItem {
  id: string;
  description?: string;
  status: string;
  event_type?: string;
  event_date?: string;
}

interface Racer {
  id: string;
  race_number: string;
  id_number?: string;
  first_name: string;
  surname: string;
  car_type: string;
  license_expiry?: string;
  events_entered?: number;
  events_raced?: number;
}

interface EventEntry {
  id: string;
  event_id: string;
  racer_id: string;
  checked_in: boolean;
  racers: Racer | Racer[] | null;
}

interface ProcessedEntry {
  id: string;
  event_id: string;
  racer_id: string;
  checked_in: boolean;
  racer: Racer;
}

type LicenseStatus = 
  | { state: 'EXPIRED'; days: number }
  | { state: 'EXPIRING_SOON'; days: number }
  | { state: 'VALID'; days: number }
  | { state: 'UNSET'; days: null };

export default function AdminCheckIn() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');

  // Search States
  const [searchId, setSearchId] = useState<string>('');
  const [debouncedSearchId, setDebouncedSearchId] = useState<string>('');

  const [entries, setEntries] = useState<ProcessedEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const activeFetchController = useRef<AbortController | null>(null);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchId(e.target.value);
    if (message?.type === 'error') {
      setMessage(null);
    }
  };

  // Debounce Search Input (400ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchId(searchId.trim());
    }, 400);

    return () => clearTimeout(timer);
  }, [searchId]);

  // Load Released Events with event_type and event_date
  useEffect(() => {
    const fetchEvents = async () => {
      const { data, error } = await supabase
        .from('events')
        .select('id, description, status, event_type, event_date')
        .ilike('status', 'Released')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Supabase Events Error:', error.message);
        setMessage({ text: `Failed to load events: ${error.message}`, type: 'error' });
      }

      if (data && data.length > 0) {
        setEvents(data);
        setSelectedEventId(data[0].id);
      }
    };
    fetchEvents();
  }, []);

  // Fetch Event Entries
  const fetchEntries = useCallback(async () => {
    if (!selectedEventId) return;

    if (activeFetchController.current) {
      activeFetchController.current.abort();
    }

    const controller = new AbortController();
    activeFetchController.current = controller;

    setLoading(true);

    const cleanSearch = debouncedSearchId.trim();
    const racerRelation = cleanSearch ? 'racers!inner' : 'racers';

    let query = supabase
      .from('event_entries')
      .select(
        `
        id, 
        event_id, 
        racer_id, 
        checked_in, 
        ${racerRelation} (
          id,
          race_number,
          id_number,
          first_name,
          surname,
          car_type,
          license_expiry,
          events_entered,
          events_raced
        )
      `
      )
      .eq('event_id', selectedEventId)
      .order('checked_in', { ascending: true })
      .abortSignal(controller.signal);

    if (cleanSearch) {
      query = query.ilike('racers.id_number', `%${cleanSearch}%`);
    }

    const { data, error } = await query;

    if (controller.signal.aborted) return;

    setLoading(false);

    if (error) {
      if (error.name === 'AbortError') return;

      console.error('Fetch Error:', error);
      setMessage({ text: `Search Error: ${error.message}`, type: 'error' });
      setEntries([]);
    } else {
      setMessage(null);
      
      const rawEntries = (data || []) as unknown as EventEntry[];
      const normalized: ProcessedEntry[] = rawEntries
        .map((entry) => {
          const racerObj = Array.isArray(entry.racers) ? entry.racers[0] : entry.racers;
          if (!racerObj) return null;
          return {
            id: entry.id,
            event_id: entry.event_id,
            racer_id: entry.racer_id,
            checked_in: entry.checked_in,
            racer: racerObj,
          };
        })
        .filter((item): item is ProcessedEntry => item !== null);

      setEntries(normalized);
    }
  }, [selectedEventId, debouncedSearchId]);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  // Compute Unique Driver Stats
  const driverStats = useMemo(() => {
    const driverCheckInMap = new Map<string, boolean>();

    entries.forEach((entry) => {
      const current = driverCheckInMap.get(entry.racer_id);
      driverCheckInMap.set(entry.racer_id, (current ?? false) || entry.checked_in);
    });

    const totalDrivers = driverCheckInMap.size;
    let checkedInDrivers = 0;

    driverCheckInMap.forEach((isCheckedIn) => {
      if (isCheckedIn) checkedInDrivers++;
    });

    const pendingDrivers = totalDrivers - checkedInDrivers;
    const checkInPercentage = totalDrivers > 0 ? Math.round((checkedInDrivers / totalDrivers) * 100) : 0;

    return {
      totalDrivers,
      checkedInDrivers,
      pendingDrivers,
      checkInPercentage,
    };
  }, [entries]);

  // Handle Check-In Action
  const handleCheckIn = async (entryId: string, currentStatus: boolean) => {
    setUpdatingId(entryId);
    setMessage(null);

    const newStatus = !currentStatus;

    setEntries((prev) =>
      prev.map((item) => (item.id === entryId ? { ...item, checked_in: newStatus } : item))
    );

    const { error } = await supabase
      .from('event_entries')
      .update({ checked_in: newStatus })
      .eq('id', entryId);

    setUpdatingId(null);

    if (error) {
      console.error('Check-in Update Error:', error);
      setEntries((prev) =>
        prev.map((item) => (item.id === entryId ? { ...item, checked_in: currentStatus } : item))
      );

      setMessage({
        text: `Update failed: ${error.message}`,
        type: 'error',
      });
    } else {
      setMessage({
        text: `Driver status updated: ${newStatus ? 'CHECKED IN' : 'UNCHECKED'}`,
        type: 'success',
      });
    }
  };

  const getLicenseStatus = (dateString?: string): LicenseStatus => {
    if (!dateString) return { state: 'UNSET', days: null };

    const expiryDate = new Date(dateString);
    const today = new Date();
    
    expiryDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);

    const diffTime = expiryDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return { state: 'EXPIRED', days: Math.abs(diffDays) };
    } else if (diffDays <= 30) {
      return { state: 'EXPIRING_SOON', days: diffDays };
    } else {
      return { state: 'VALID', days: diffDays };
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f6f7] font-sans text-slate-800 flex flex-col">
      {/* Header */}
      <header className="bg-[#1c2d3d] text-white border-t-4 border-[#0a6ed1] shadow-md px-6 py-3 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="bg-[#0a6ed1] text-white text-xs font-bold px-2 py-1 rounded">ADMIN</div>
          <h1 className="text-lg font-semibold tracking-wide">Paddock Verification & Track Check-In</h1>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-6 md:p-8">
        {/* Controls Card */}
        <div className="bg-white border border-[#d9d9d9] rounded-sm p-6 mb-6 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                Active Event
              </label>
              <select
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:border-[#0a6ed1]"
              >
                {events.map((evt) => {
                  const typeLabel = evt.event_type ? `${evt.event_type} - ` : '';
                  const descLabel = evt.description || `Event ${evt.id.substring(0, 8)}`;
                  const dateLabel = evt.event_date ? ` (${evt.event_date})` : '';

                  return (
                    <option key={evt.id} value={evt.id}>
                      {`${descLabel}${dateLabel}`}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                Search Racer by ID Number
              </label>
              <input
                type="text"
                value={searchId}
                onChange={handleSearchChange}
                placeholder="Enter ID / Passport Number..."
                className="w-full bg-white border border-[#d9d9d9] rounded-sm p-2.5 text-sm font-mono text-slate-800 focus:outline-none focus:border-[#0a6ed1]"
              />
            </div>
          </div>
        </div>

        {/* Driver Stats Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="bg-white border border-[#d9d9d9] rounded-sm p-4 shadow-sm flex flex-col justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Drivers</span>
            <span className="text-2xl font-black text-slate-800 mt-1">{driverStats.totalDrivers}</span>
          </div>

          <div className="bg-white border border-emerald-200 rounded-sm p-4 shadow-sm flex flex-col justify-between border-l-4 border-l-emerald-500">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">Checked In</span>
              <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">
                {driverStats.checkInPercentage}%
              </span>
            </div>
            <span className="text-2xl font-black text-emerald-800 mt-1">{driverStats.checkedInDrivers}</span>
          </div>

          <div className="bg-white border border-amber-200 rounded-sm p-4 shadow-sm flex flex-col justify-between border-l-4 border-l-amber-500">
            <span className="text-xs font-bold text-amber-700 uppercase tracking-wider">Pending Check-In</span>
            <span className="text-2xl font-black text-amber-800 mt-1">{driverStats.pendingDrivers}</span>
          </div>
        </div>

        {/* Status Alert */}
        {message && (
          <div
            className={`p-4 rounded-sm text-sm border mb-6 flex items-center justify-between ${
              message.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                : 'bg-rose-50 text-rose-800 border-rose-300'
            }`}
          >
            <span className="font-semibold">{message.text}</span>
          </div>
        )}

        {/* Entries Table */}
        <div className="bg-white border border-[#d9d9d9] rounded-sm shadow-sm overflow-hidden">
          <div className="bg-[#f8f9fa] border-b border-[#d9d9d9] px-6 py-3 flex justify-between items-center">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Event Entries ({entries.length})
            </h3>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Searching entries...</div>
          ) : entries.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No entries found matching your query.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-600 text-xs font-bold uppercase tracking-wider border-b border-slate-200">
                    <th className="py-3 px-4">Race #</th>
                    <th className="py-3 px-4">Racer Name</th>
                    <th className="py-3 px-4">ID / Passport</th>
                    <th className="py-3 px-4">Driver History</th>
                    <th className="py-3 px-4">License Status</th>
                    <th className="py-3 px-4">Vehicle</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {entries.map((entry) => {
                    const racer = entry.racer;
                    const status = getLicenseStatus(racer.license_expiry);

                    return (
                      <tr key={entry.id} className="hover:bg-slate-50 transition">
                        <td className="py-3 px-4 font-mono font-bold text-[#0a6ed1]">
                          #{racer.race_number || '---'}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {racer.first_name} {racer.surname}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600">
                          {racer.id_number || '---'}
                        </td>
                        <td className="py-3 px-4 text-xs font-mono">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-slate-700 font-semibold">
                              Entered: <span className="text-blue-700 font-bold">{racer.events_entered ?? 0}</span>
                            </span>
                            <span className="text-slate-700 font-semibold">
                              Raced: <span className="text-emerald-700 font-bold">{racer.events_raced ?? 0}</span>
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs">
                          {status.state === 'EXPIRED' && (
                            <div className="flex flex-col items-start gap-0.5">
                              <span className="inline-flex items-center gap-1 bg-rose-100 text-rose-800 font-bold px-2 py-0.5 rounded border border-rose-300">
                                ⚠️ EXPIRED ({status.days} {status.days === 1 ? 'day' : 'days'} ago)
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono pl-0.5">{racer.license_expiry}</span>
                            </div>
                          )}

                          {status.state === 'EXPIRING_SOON' && (
                            <div className="flex flex-col items-start gap-0.5">
                              <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-900 font-bold px-2 py-0.5 rounded border border-amber-300">
                                ⏳ Expires in {status.days} {status.days === 1 ? 'day' : 'days'}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono pl-0.5">{racer.license_expiry}</span>
                            </div>
                          )}

                          {status.state === 'VALID' && (
                            <div className="flex flex-col items-start">
                              <span className="text-slate-700 font-medium">{racer.license_expiry}</span>
                              <span className="text-[10px] text-emerald-600 font-semibold">Valid ({status.days} days left)</span>
                            </div>
                          )}

                          {status.state === 'UNSET' && (
                            <span className="text-slate-400 italic">Not recorded</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-600">{racer.car_type || '---'}</td>
                        <td className="py-3 px-4">
                          {entry.checked_in ? (
                            <span className="inline-block bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2 py-0.5 rounded border border-emerald-200">
                              CHECKED IN
                            </span>
                          ) : (
                            <span className="inline-block bg-slate-100 text-slate-500 text-[11px] font-bold px-2 py-0.5 rounded border border-slate-200">
                              PENDING
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            disabled={updatingId === entry.id}
                            onClick={() => handleCheckIn(entry.id, entry.checked_in)}
                            className={`px-4 py-1.5 text-xs font-bold rounded shadow-sm transition disabled:opacity-50 ${
                              entry.checked_in
                                ? 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            }`}
                          >
                            {updatingId === entry.id
                              ? 'Saving...'
                              : entry.checked_in
                              ? 'Undo Check-In'
                              : 'Confirm & Check In'}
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
      </main>
    </div>
  );
}