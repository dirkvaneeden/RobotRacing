'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface Racer {
  id: string | number;
  first_name: string;
  surname: string;
  id_number: string;
  cellphone: string;
  email: string;
  car_type: string;
  car_reg_number: string;
  race_number?: string;
  license_expiry?: string;
  events_entered?: number;
  events_raced?: number;
  created_at: string;
}

interface EventItem {
  id: string;
  name?: string;
  title?: string;
  description?: string;
  event_date?: string;
  status: string;
}

interface EventEntry {
  id: string;
  event_id: string;
  racer_id: string | number;
  checked_in: boolean;
}

export default function AdminDashboard() {
  const [racers, setRacers] = useState<Racer[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [entries, setEntries] = useState<EventEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Selected Active Event for Check-in Management
  const [selectedEventId, setSelectedEventId] = useState<string>('');

  // Editing Racer State
  const [editingRacer, setEditingRacer] = useState<Racer | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Check-in Modal / Action State
  const [togglingCheckIn, setTogglingCheckIn] = useState(false);

  // Status Notification
  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    type: 'success' | 'error';
  } | null>(null);

  // Fetch Master Data
  const fetchData = async () => {
    setLoading(true);

    // 1. Fetch Racers
    const { data: racerData } = await supabase
      .from('racers')
      .select('*')
      .order('created_at', { ascending: false });

    if (racerData) setRacers(racerData);

    // 2. Fetch Events
    const { data: eventData } = await supabase
      .from('events')
      .select('*')
      .order('created_at', { ascending: false });

    if (eventData) {
      setEvents(eventData);
      if (eventData.length > 0 && !selectedEventId) {
        setSelectedEventId(eventData[0].id);
      }
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (!selectedEventId) return;

    const fetchEntriesForEvent = async () => {
      const { data } = await supabase
        .from('event_entries')
        .select('*')
        .eq('event_id', selectedEventId);

      if (data) setEntries(data);
    };

    fetchEntriesForEvent();
  }, [selectedEventId]);

  // Handle Driver Profile Update
  const handleSaveRacerProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRacer) return;

    setSavingEdit(true);
    setStatusMessage(null);

    const { error } = await supabase
      .from('racers')
      .update({
        first_name: editingRacer.first_name,
        surname: editingRacer.surname,
        id_number: editingRacer.id_number,
        cellphone: editingRacer.cellphone,
        email: editingRacer.email,
        car_type: editingRacer.car_type,
        car_reg_number: editingRacer.car_reg_number,
        license_expiry: editingRacer.license_expiry,
        events_entered: editingRacer.events_entered ?? 0,
        events_raced: editingRacer.events_raced ?? 0,
      })
      .eq('id', editingRacer.id);

    if (error) {
      setStatusMessage({ text: `Update failed: ${error.message}`, type: 'error' });
    } else {
      setStatusMessage({
        text: `Driver profile for ${editingRacer.first_name} ${editingRacer.surname} updated successfully.`,
        type: 'success',
      });
      setRacers((prev) =>
        prev.map((r) => (r.id === editingRacer.id ? editingRacer : r))
      );
      setEditingRacer(null);
    }
    setSavingEdit(false);
  };

  // Toggle or Upsert Event Entry Check-in Status & update events_entered count
  const handleToggleCheckIn = async (racerId: string | number, currentCheckedIn: boolean) => {
    if (!selectedEventId) {
      setStatusMessage({ text: 'Please select an event for check-in.', type: 'error' });
      return;
    }

    setTogglingCheckIn(true);
    setStatusMessage(null);

    const existingEntry = entries.find(
      (e) => String(e.racer_id) === String(racerId) && e.event_id === selectedEventId
    );

    if (existingEntry) {
      const { error } = await supabase
        .from('event_entries')
        .update({ checked_in: !currentCheckedIn })
        .eq('id', existingEntry.id);

      if (error) {
        setStatusMessage({ text: `Check-in update failed: ${error.message}`, type: 'error' });
      } else {
        setEntries((prev) =>
          prev.map((item) =>
            item.id === existingEntry.id ? { ...item, checked_in: !currentCheckedIn } : item
          )
        );
        setStatusMessage({
          text: `Check-in status updated to ${!currentCheckedIn ? 'CHECKED IN' : 'NOT CHECKED IN'}.`,
          type: 'success',
        });
      }
    } else {
      // Create new event entry
      const { data, error } = await supabase
        .from('event_entries')
        .insert([
          {
            event_id: selectedEventId,
            racer_id: racerId,
            checked_in: true,
          },
        ])
        .select()
        .single();

      if (error) {
        setStatusMessage({ text: `Registration check-in failed: ${error.message}`, type: 'error' });
      } else if (data) {
        setEntries((prev) => [...prev, data]);

        // Increment events_entered on racer
        const racer = racers.find((r) => String(r.id) === String(racerId));
        const updatedEntered = (racer?.events_entered || 0) + 1;

        await supabase
          .from('racers')
          .update({ events_entered: updatedEntered })
          .eq('id', racerId);

        setRacers((prev) =>
          prev.map((r) =>
            String(r.id) === String(racerId) ? { ...r, events_entered: updatedEntered } : r
          )
        );

        setStatusMessage({
          text: 'Racer added to event, checked in, and entry count updated.',
          type: 'success',
        });
      }
    }

    setTogglingCheckIn(false);
  };

  // Filter and sort racers: Checked In (1st) -> Registered (2nd) -> Unregistered (3rd)
  const filteredRacers = racers
    .filter((racer) => {
      const term = searchTerm.toLowerCase();
      return (
        racer.first_name.toLowerCase().includes(term) ||
        racer.surname.toLowerCase().includes(term) ||
        racer.car_reg_number.toLowerCase().includes(term) ||
        racer.car_type.toLowerCase().includes(term) ||
        racer.id_number.toLowerCase().includes(term)
      );
    })
    .sort((a, b) => {
      const entryA = entries.find(
        (e) => String(e.racer_id) === String(a.id) && e.event_id === selectedEventId
      );
      const entryB = entries.find(
        (e) => String(e.racer_id) === String(b.id) && e.event_id === selectedEventId
      );

      // Score weight: 2 for Checked In, 1 for Registered, 0 for Unregistered
      const scoreA = entryA?.checked_in ? 2 : entryA ? 1 : 0;
      const scoreB = entryB?.checked_in ? 2 : entryB ? 1 : 0;

      if (scoreA !== scoreB) {
        return scoreB - scoreA; // Higher score comes first
      }

      // Secondary sort alphabetically by first name
      return a.first_name.localeCompare(b.first_name);
    });

  // Calculate Real-time Event Statistics
  const totalRegisteredRacers = racers.length;
  const totalEventEntries = entries.length;
  const checkedInCount = entries.filter((e) => e.checked_in).length;
  const pendingCheckInCount = totalEventEntries - checkedInCount;

  return (
    <div className="min-h-screen bg-[#f5f6f7] font-sans text-slate-800">
      {/* Top Navigation Shell Bar */}
      <header className="bg-[#1c2d3d] text-white border-t-4 border-[#0a6ed1] shadow-md px-6 py-3 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="bg-[#0a6ed1] text-white text-xs font-bold px-2 py-1 rounded">RACE</div>
          <h1 className="text-lg font-semibold tracking-wide">
            Drag Racing Operations | Driver Management
          </h1>
        </div>
        <div className="text-xs text-slate-300 font-mono">Control Center</div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto p-6 md:p-8">
        {/* Page Banner Header */}
        <div className="bg-white border border-[#d9d9d9] rounded-sm p-6 mb-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#0a6ed1]">
              Master Data & Event Ops
            </span>
            <h2 className="text-2xl font-semibold text-slate-900 mt-1">
              Race Director Dashboard
            </h2>
            <p className="text-sm text-slate-500">
              Manage registered drivers, track career participation, and handle event gate check-ins.
            </p>
          </div>
          <button
            onClick={fetchData}
            className="bg-[#0a6ed1] hover:bg-[#0854a0] text-white text-sm font-semibold px-4 py-2 rounded-sm shadow-sm transition self-start md:self-auto"
          >
            Refresh Data
          </button>
        </div>

        {/* Live Race Statistics Dashboard Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-white border border-[#d9d9d9] rounded-sm p-4 shadow-sm border-l-4 border-l-slate-600">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Total Database Racers
            </span>
            <div className="text-3xl font-bold text-slate-900 mt-1">{totalRegisteredRacers}</div>
            <span className="text-[11px] text-slate-400">Master Roster</span>
          </div>

          <div className="bg-white border border-[#d9d9d9] rounded-sm p-4 shadow-sm border-l-4 border-l-[#0a6ed1]">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Event Entries
            </span>
            <div className="text-3xl font-bold text-[#0a6ed1] mt-1">{totalEventEntries}</div>
            <span className="text-[11px] text-slate-400">Registered for Selected Event</span>
          </div>

          <div className="bg-white border border-[#d9d9d9] rounded-sm p-4 shadow-sm border-l-4 border-l-emerald-500">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Checked In
            </span>
            <div className="text-3xl font-bold text-emerald-600 mt-1">{checkedInCount}</div>
            <span className="text-[11px] text-emerald-600 font-medium">Ready on Grid</span>
          </div>

          <div className="bg-white border border-[#d9d9d9] rounded-sm p-4 shadow-sm border-l-4 border-l-amber-500">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Pending Check-In
            </span>
            <div className="text-3xl font-bold text-amber-600 mt-1">{pendingCheckInCount}</div>
            <span className="text-[11px] text-amber-600 font-medium">Awaiting Gate</span>
          </div>
        </div>

        {/* Global Notifications */}
        {statusMessage && (
          <div
            className={`p-4 rounded-sm text-sm border mb-6 flex items-center justify-between ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                : 'bg-rose-50 text-rose-800 border-rose-300'
            }`}
          >
            <span className="font-medium">{statusMessage.text}</span>
            <button
              onClick={() => setStatusMessage(null)}
              className="text-xs font-bold uppercase opacity-60 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Filter & Active Event Bar */}
        <div className="bg-white border border-[#d9d9d9] rounded-sm p-4 mb-6 shadow-sm">
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="w-full md:w-1/2">
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1">
                Filter Driver Roster
              </label>
              <input
                type="text"
                placeholder="Search by driver name, ID, car type, or registration plate..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0a6ed1]"
              />
            </div>

            <div className="w-full md:w-96">
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1">
                Active Check-in Event
              </label>
              <select
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:border-[#0a6ed1] truncate"
              >
                {events.length === 0 ? (
                  <option value="">No events available</option>
                ) : (
                  events.map((evt) => {
                    const titleText = evt.description || evt.name || evt.title || 'Unnamed Event';
                    const dateText = evt.event_date
                      ? new Date(evt.event_date).toLocaleDateString()
                      : 'No Date';
                    const statusText = evt.status ? evt.status.toUpperCase() : 'UNKNOWN';

                    return (
                      <option key={evt.id} value={evt.id}>
                        {`${titleText} — ${dateText} [${statusText}]`}
                      </option>
                    );
                  })
                )}
              </select>
            </div>
          </div>
        </div>

        {/* Racers Grid / Table Card */}
        <div className="bg-white border border-[#d9d9d9] rounded-sm shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-slate-500">Loading master driver records...</div>
          ) : filteredRacers.length === 0 ? (
            <div className="p-8 text-center text-slate-500">
              {searchTerm
                ? 'No registered drivers match your search criteria.'
                : 'No registered drivers found in database.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#f8f9fa] text-slate-600 text-xs font-bold uppercase tracking-wider border-b border-[#d9d9d9]">
                    <th className="p-4">Driver Name</th>
                    <th className="p-4">Vehicle Details</th>
                    <th className="p-4">Plate / Reg</th>
                    <th className="p-4">Career Stats</th>
                    <th className="p-4 text-center">Event Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e9e9e9] text-sm">
                  {filteredRacers.map((racer) => {
                    const activeEntry = entries.find(
                      (e) => String(e.racer_id) === String(racer.id) && e.event_id === selectedEventId
                    );
                    const isCheckedIn = Boolean(activeEntry?.checked_in);

                    return (
                      <tr
                        key={racer.id}
                        className={`transition ${
                          isCheckedIn ? 'bg-emerald-50/40 hover:bg-emerald-50/80' : 'hover:bg-[#f0f4f8]'
                        }`}
                      >
                        <td className="p-4 font-bold text-slate-900">
                          <div>{racer.first_name} {racer.surname}</div>
                          <div className="text-xs text-slate-400 font-mono font-normal">{racer.id_number}</div>
                        </td>
                        <td className="p-4 text-slate-700 font-medium">{racer.car_type}</td>
                        <td className="p-4">
                          <span className="bg-[#e8f1f5] text-[#0a6ed1] font-mono font-bold px-2.5 py-1 rounded border border-[#b2d4ec] text-xs">
                            {racer.car_reg_number}
                          </span>
                        </td>

                        {/* Clean Totals Display: Events Entered vs Events Raced */}
                        <td className="p-4">
                          <div className="flex items-center space-x-2 text-xs">
                            <span className="bg-slate-100 text-slate-700 border border-slate-200 px-2 py-1 rounded">
                              Entered: <strong>{racer.events_entered ?? 0}</strong>
                            </span>
                            <span className="bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-1 rounded">
                              Raced: <strong>{racer.events_raced ?? 0}</strong>
                            </span>
                          </div>
                        </td>

                        {/* Live Event Check-in Badge */}
                        <td className="p-4 text-center">
                          {isCheckedIn ? (
                            <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-bold px-2.5 py-1 rounded-full uppercase">
                              Checked In
                            </span>
                          ) : activeEntry ? (
                            <span className="bg-amber-100 text-amber-800 border border-amber-300 text-[11px] font-bold px-2.5 py-1 rounded-full uppercase">
                              Registered
                            </span>
                          ) : (
                            <span className="bg-slate-100 text-slate-500 border border-slate-200 text-[11px] font-medium px-2 py-0.5 rounded">
                              Not Entered
                            </span>
                          )}
                        </td>

                        {/* Action Buttons */}
                        <td className="p-4 text-right space-x-2">
                          <button
                            onClick={() => handleToggleCheckIn(racer.id, isCheckedIn)}
                            disabled={togglingCheckIn || !selectedEventId}
                            className={`text-xs font-bold px-3 py-1.5 rounded-sm transition border ${
                              isCheckedIn
                                ? 'bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100'
                                : 'bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700'
                            }`}
                          >
                            {isCheckedIn ? 'Undo Check-in' : 'Check In'}
                          </button>

                          <button
                            onClick={() => setEditingRacer({ ...racer })}
                            className="text-xs font-bold px-3 py-1.5 bg-[#f0f4f8] text-[#0a6ed1] border border-[#b2d4ec] hover:bg-[#e0edf7] rounded-sm transition"
                          >
                            Edit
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

      {/* Edit Racer Modal Dialog */}
      {editingRacer && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#d9d9d9] rounded-sm shadow-xl max-w-lg w-full overflow-hidden">
            <div className="bg-[#1c2d3d] text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-semibold text-base">Edit Driver Master Profile</h3>
              <button
                onClick={() => setEditingRacer(null)}
                className="text-slate-300 hover:text-white text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveRacerProfile} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    First Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editingRacer.first_name}
                    onChange={(e) =>
                      setEditingRacer({ ...editingRacer, first_name: e.target.value })
                    }
                    className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2 text-sm text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Surname
                  </label>
                  <input
                    type="text"
                    required
                    value={editingRacer.surname}
                    onChange={(e) =>
                      setEditingRacer({ ...editingRacer, surname: e.target.value })
                    }
                    className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2 text-sm text-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    ID Number
                  </label>
                  <input
                    type="text"
                    required
                    value={editingRacer.id_number}
                    onChange={(e) =>
                      setEditingRacer({ ...editingRacer, id_number: e.target.value })
                    }
                    className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2 text-sm font-mono text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Cellphone
                  </label>
                  <input
                    type="text"
                    value={editingRacer.cellphone || ''}
                    onChange={(e) =>
                      setEditingRacer({ ...editingRacer, cellphone: e.target.value })
                    }
                    className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2 text-sm text-slate-800"
                  />
                </div>
              </div>

              {/* Event Participation Totals */}
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-3 border border-slate-200 rounded-sm">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Events Entered
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editingRacer.events_entered ?? 0}
                    onChange={(e) =>
                      setEditingRacer({
                        ...editingRacer,
                        events_entered: parseInt(e.target.value) || 0,
                      })
                    }
                    className="w-full bg-white border border-[#d9d9d9] rounded-sm p-2 text-sm font-semibold text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Events Raced
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editingRacer.events_raced ?? 0}
                    onChange={(e) =>
                      setEditingRacer({
                        ...editingRacer,
                        events_raced: parseInt(e.target.value) || 0,
                      })
                    }
                    className="w-full bg-white border border-[#d9d9d9] rounded-sm p-2 text-sm font-semibold text-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Vehicle Type / Model
                  </label>
                  <input
                    type="text"
                    value={editingRacer.car_type || ''}
                    onChange={(e) =>
                      setEditingRacer({ ...editingRacer, car_type: e.target.value })
                    }
                    className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2 text-sm text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Car Registration / Plate
                  </label>
                  <input
                    type="text"
                    value={editingRacer.car_reg_number || ''}
                    onChange={(e) =>
                      setEditingRacer({ ...editingRacer, car_reg_number: e.target.value })
                    }
                    className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2 text-sm font-mono text-slate-800"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setEditingRacer(null)}
                  className="px-4 py-2 border border-[#d9d9d9] text-xs font-bold text-slate-600 rounded-sm hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-6 py-2 bg-[#0a6ed1] hover:bg-[#0854a0] text-white text-xs font-bold rounded-sm shadow-sm transition disabled:opacity-50"
                >
                  {savingEdit ? 'Saving Profile...' : 'Save Profile Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}