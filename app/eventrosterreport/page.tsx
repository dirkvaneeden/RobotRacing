'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import * as XLSX from 'xlsx';

interface EventItem {
  id: string;
  description?: string;
  event_date?: string;
  created_at: string;
}

interface EventRosterItem {
  entry_id: string;
  event_id: string;
  checked_in: boolean;
  checked_in_at: string | null;
  racer_id: string;
  race_number: string;
  first_name: string;
  surname: string;
  id_number: string;
  cellphone: string;
  email: string;
  car_type: string;
  car_reg_number: string;
  total_runs: number;
}

export default function EventRosterReport() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [roster, setRoster] = useState<EventRosterItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [search, setSearch] = useState<string>('');

  // 1. Fetch all available events for the dropdown
  useEffect(() => {
    const fetchEvents = async () => {
      const { data, error } = await supabase
        .from('events')
        .select('id, description, event_date, created_at')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching events:', error.message);
      } else if (data && data.length > 0) {
        setEvents(data);
        setSelectedEventId(data[0].id); // Default to latest event
      }
    };

    fetchEvents();
  }, []);

  // 2. Fetch event entries whenever selectedEventId changes
  const fetchRoster = useCallback(async () => {
    if (!selectedEventId) return;

    setLoading(true);
    const { data, error } = await supabase
      .from('event_racer_roster')
      .select('*')
      .eq('event_id', selectedEventId)
      .order('race_number', { ascending: true });

    setLoading(false);

    if (error) {
      console.error('Error fetching roster:', error.message);
      setRoster([]);
    } else if (data) {
      setRoster(data as EventRosterItem[]);
    }
  }, [selectedEventId]);

  useEffect(() => {
    fetchRoster();
  }, [fetchRoster]);

  // Client-side search filter
  const filteredRoster = roster.filter((item) => {
    const query = search.toLowerCase();
    return (
      item.first_name?.toLowerCase().includes(query) ||
      item.surname?.toLowerCase().includes(query) ||
      item.race_number?.toLowerCase().includes(query) ||
      item.id_number?.toLowerCase().includes(query)
    );
  });

  // Selected event title helper
  const selectedEvent = events.find((e) => e.id === selectedEventId);
  const eventTitle = selectedEvent?.description || `Event ${selectedEventId.substring(0, 8)}`;

  // 3. Export Event Roster to Excel
  const exportToExcel = () => {
    const excelRows = filteredRoster.map((r) => ({
      'Race #': r.race_number || 'N/A',
      'First Name': r.first_name,
      'Surname': r.surname,
      'ID / Passport': r.id_number,
      'Cellphone': r.cellphone,
      'Email': r.email,
      'Vehicle': r.car_type,
      'Registration #': r.car_reg_number,
      'Checked-In Status': r.checked_in ? 'CHECKED IN' : 'PENDING',
      'Checked-In Time': r.checked_in_at ? new Date(r.checked_in_at).toLocaleString() : 'N/A',
      'Total Runs': r.total_runs,
    }));

    const worksheet = XLSX.utils.json_to_sheet(excelRows);
    const workbook = XLSX.utils.book_new();

    // Clean sheet name (Excel limits sheet titles to 31 chars)
    const cleanSheetName = eventTitle.substring(0, 30).replace(/[:\\/?*\[\]]/g, '');
    XLSX.utils.book_append_sheet(workbook, worksheet, cleanSheetName || 'Event Roster');

    // Auto-fit column widths
    worksheet['!cols'] = [
      { wch: 10 }, // Race #
      { wch: 16 }, // First Name
      { wch: 16 }, // Surname
      { wch: 16 }, // ID
      { wch: 15 }, // Cell
      { wch: 25 }, // Email
      { wch: 18 }, // Vehicle
      { wch: 14 }, // Reg
      { wch: 14 }, // Total Runs
      { wch: 18 }, // Status
      { wch: 22 }, // Time
    ];

    const sanitizedFilename = eventTitle.replace(/[^a-zA-Z0-9_-]/g, '_');
    XLSX.writeFile(workbook, `Roster_${sanitizedFilename}.xlsx`);
  };

  return (
    <div className="min-h-screen bg-[#f5f6f7] font-sans text-slate-800 p-6 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Top Control Bar */}
        <div className="bg-white border border-[#d9d9d9] rounded-sm p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex-1">
            <h1 className="text-xl font-bold text-slate-900 tracking-wide">Event Roster & Export</h1>
            <p className="text-xs text-slate-500 mt-1">Select an event to view entry lists and generate official trackside exports.</p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Event Selector Dropdown */}
            <div>
              <select
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm px-3 py-2 text-sm font-semibold text-slate-800 focus:outline-none focus:border-[#0a6ed1]"
              >
                {events.map((evt) => {
                  const descLabel = evt.description || `Event ${evt.id.substring(0, 8)}`;
                  const dateLabel = evt.event_date
                    ? ` (${evt.event_date})`
                    : evt.created_at
                    ? ` (${new Date(evt.created_at).toLocaleDateString()})`
                    : '';

                  return (
                    <option key={evt.id} value={evt.id}>
                      {`${descLabel}${dateLabel}`}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Quick Search Input */}
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search racer or #..."
              className="bg-white border border-[#d9d9d9] rounded-sm px-3 py-2 text-sm focus:outline-none focus:border-[#0a6ed1]"
            />

            {/* Export Button */}
            <button
              onClick={exportToExcel}
              disabled={filteredRoster.length === 0 || loading}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2.5 rounded shadow-sm transition disabled:opacity-50 flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <span>Export to Excel</span>
            </button>
          </div>
        </div>

        {/* Data Table */}
        <div className="bg-white border border-[#d9d9d9] rounded-sm shadow-sm overflow-hidden">
          <div className="bg-[#f8f9fa] border-b border-[#d9d9d9] px-6 py-3 flex justify-between items-center">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              {eventTitle} — Registered Racers ({filteredRoster.length})
            </h3>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading event roster...</div>
          ) : filteredRoster.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No entries found for this event.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-600 text-xs font-bold uppercase tracking-wider border-b border-slate-200">
                    <th className="py-3 px-4">Race #</th>
                    <th className="py-3 px-4">Racer Name</th>
                    <th className="py-3 px-4">ID Number</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Vehicle</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-center">Total Runs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRoster.map((item) => (
                    <tr key={item.entry_id} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-4 font-mono font-bold text-[#0a6ed1]">
                        #{item.race_number || '---'}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {item.first_name} {item.surname}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">{item.id_number}</td>
                      <td className="py-3 px-4 text-slate-600 text-xs">
                        <div>{item.cellphone}</div>
                        <div className="text-slate-400">{item.email}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        <div>{item.car_type}</div>
                        <div className="font-mono text-xs text-slate-400">{item.car_reg_number}</div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        {item.checked_in ? (
                          <span className="inline-block bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2.5 py-0.5 rounded border border-emerald-200">
                            CHECKED IN
                          </span>
                        ) : (
                          <span className="inline-block bg-slate-100 text-slate-500 text-[11px] font-bold px-2.5 py-0.5 rounded border border-slate-200">
                            PENDING
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-slate-900 text-base">
                        {item.total_runs ?? 0}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}