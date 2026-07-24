'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface Event {
  id: string;
  created_at: string;
  event_date: string;
  event_type: 'Robot Racing' | 'Street To Strip';
  description: string | null;
  status: 'In Planning' | 'Released' | 'Cancelled' | 'Complete';
}

export default function EventsManagement() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Status notification state for in-page messages
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // New Event Form State
  const [newEvent, setNewEvent] = useState({
    event_date: '',
    event_type: 'Robot Racing' as const,
    description: '',
    status: 'In Planning' as const,
  });

  const fetchEvents = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .order('event_date', { ascending: true });

    if (!error && data) {
      setEvents(data as Event[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  // Create Event
  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMessage(null);

    const { error } = await supabase.from('events').insert([
      {
        event_date: newEvent.event_date,
        event_type: newEvent.event_type,
        description: newEvent.description || null,
        status: newEvent.status,
      },
    ]);

    if (!error) {
      setShowCreateModal(false);
      setNewEvent({
        event_date: '',
        event_type: 'Robot Racing',
        description: '',
        status: 'In Planning',
      });
      fetchEvents();
      setStatusMessage({
        type: 'success',
        text: 'Event created successfully!',
      });
      setTimeout(() => setStatusMessage(null), 4000);
    } else {
      setStatusMessage({
        type: 'error',
        text: `Error creating event: ${error.message}`,
      });
    }
    setSubmitting(false);
  };

  // Update Event Details
  const handleUpdateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEvent) return;
    setSubmitting(true);
    setStatusMessage(null);

    const { error } = await supabase
      .from('events')
      .update({
        event_date: editingEvent.event_date,
        event_type: editingEvent.event_type,
        status: editingEvent.status,
        description: editingEvent.description || null,
      })
      .eq('id', editingEvent.id);

    if (!error) {
      setEditingEvent(null);
      fetchEvents();
      setStatusMessage({
        type: 'success',
        text: 'Event updated successfully!',
      });
      setTimeout(() => setStatusMessage(null), 4000);
    } else {
      setStatusMessage({
        type: 'error',
        text: `Error updating event: ${error.message}`,
      });
    }
    setSubmitting(false);
  };

  // Close Event Handler (RPC Call + In-Page Banner)
  const handleCloseEvent = async (id: string) => {
    setStatusMessage(null);
    setSubmitting(true);

    try {
      const { data, error } = await supabase.rpc('close_event_and_update_stats', {
        p_event_id: id,
      });

      if (error) {
        console.error('RPC Error:', error);
        setStatusMessage({
          type: 'error',
          text: `Database error closing event: ${error.message}`,
        });
        setSubmitting(false);
        return;
      }

      if (data && data.success === false) {
        setStatusMessage({
          type: 'error',
          text: `RPC Execution failed: ${data.error}`,
        });
        setSubmitting(false);
        return;
      }

      if (editingEvent?.id === id) {
        setEditingEvent(null);
      }

      await fetchEvents();

      setStatusMessage({
        type: 'success',
        text: `Event closed successfully! (Entered: ${data.racers_entered_updated}, Raced: ${data.racers_raced_updated})`,
      });

      setTimeout(() => {
        setStatusMessage(null);
      }, 4000);
    } catch (err: any) {
      console.error('Unexpected error:', err);
      setStatusMessage({
        type: 'error',
        text: `An unexpected error occurred: ${err.message || err}`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Quick Status Update Handler
  const handleQuickStatusChange = async (id: string, newStatus: Event['status']) => {
    setStatusMessage(null);
    const { error } = await supabase
      .from('events')
      .update({ status: newStatus })
      .eq('id', id);

    if (!error) {
      fetchEvents();
      setStatusMessage({
        type: 'success',
        text: `Status updated to ${newStatus}.`,
      });
      setTimeout(() => setStatusMessage(null), 3000);
    } else {
      setStatusMessage({
        type: 'error',
        text: `Error updating status: ${error.message}`,
      });
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Released':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case 'In Planning':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'Complete':
        return 'bg-slate-100 text-slate-700 border-slate-300';
      case 'Cancelled':
        return 'bg-rose-100 text-rose-800 border-rose-300';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-300';
    }
  };

  // Filter out Completed and Cancelled events unless 'showArchived' is toggled on
  const visibleEvents = events.filter((event) => {
    if (showArchived) return true;
    return event.status !== 'Complete' && event.status !== 'Cancelled';
  });

  return (
    <div className="min-h-screen bg-[#f5f6f7] font-sans text-slate-800">
      {/* Top Navigation Shell */}
      <header className="bg-[#1c2d3d] text-white border-t-4 border-[#0a6ed1] shadow-md px-6 py-3 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="bg-[#0a6ed1] text-white text-xs font-bold px-2 py-1 rounded">RACE</div>
          <h1 className="text-lg font-semibold tracking-wide">Drag Racing Operations | Event Management</h1>
        </div>
        <div className="text-xs text-slate-300 font-mono">Control Center</div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto p-6 md:p-8">
        {/* Banner */}
        <div className="bg-white border border-[#d9d9d9] rounded-sm p-6 mb-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#0a6ed1]">Master Data</span>
            <h2 className="text-2xl font-semibold text-slate-900 mt-1">Race Events Master List</h2>
            <p className="text-sm text-slate-500">Configure, schedule, and launch active track day events.</p>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setShowArchived(!showArchived)}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm border border-slate-300 px-3 py-2 rounded-sm transition"
            >
              {showArchived ? 'Hide Archived' : 'Show All (Inc. Complete/Cancelled)'}
            </button>
            <button
              onClick={() => setShowCreateModal(true)}
              className="bg-[#0a6ed1] hover:bg-[#0854a0] text-white text-sm font-semibold px-4 py-2 rounded-sm shadow-sm transition"
            >
              + Create New Event
            </button>
          </div>
        </div>

        {/* In-Page Notification Banner */}
        {statusMessage && (
          <div
            className={`mb-6 p-4 rounded-sm border shadow-sm transition-all ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-rose-50 border-rose-300 text-rose-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">{statusMessage.text}</p>
              <button
                type="button"
                onClick={() => setStatusMessage(null)}
                className="text-xs font-semibold underline ml-4 hover:opacity-75"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Event Cards Grid */}
        {loading ? (
          <div className="bg-white border border-[#d9d9d9] rounded-sm p-8 text-center text-slate-500">
            Loading master event records...
          </div>
        ) : visibleEvents.length === 0 ? (
          <div className="bg-white border border-[#d9d9d9] rounded-sm p-8 text-center text-slate-500">
            {showArchived
              ? 'No events found.'
              : 'No active events found. All current events are either completed or cancelled.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleEvents.map((event) => (
              <div
                key={event.id}
                className="bg-white border border-[#d9d9d9] rounded-sm shadow-sm hover:shadow-md transition flex flex-col justify-between"
              >
                {/* Card Header */}
                <div className="p-5 border-b border-slate-100">
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${getStatusBadge(event.status)}`}>
                      {event.status}
                    </span>
                    <span className="text-xs text-slate-400 font-mono">ID: #{event.id.slice(0, 8)}</span>
                  </div>
                  <h3 className="text-xl font-bold text-slate-900">{event.event_type}</h3>
                  <p className="text-xs text-slate-500 mt-1">📅 Date: <strong className="text-slate-700">{event.event_date}</strong></p>
                </div>

                {/* Card Body */}
                <div className="p-5 flex-1">
                  <p className="text-sm text-slate-600 line-clamp-3">
                    {event.description || 'No additional event notes provided.'}
                  </p>
                </div>

                {/* Quick Status Bar */}
                <div className="px-5 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-1 text-xs">
                  <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">Quick Action:</span>
                  <div className="flex space-x-1">
                    {event.status === 'In Planning' && (
                      <button
                        onClick={() => handleQuickStatusChange(event.id, 'Released')}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-1 rounded text-[11px] font-medium transition"
                      >
                        Release
                      </button>
                    )}
                    {event.status !== 'Complete' && (
                      <button
                        onClick={() => handleCloseEvent(event.id)}
                        disabled={submitting}
                        className="bg-slate-700 hover:bg-slate-800 text-white px-2 py-1 rounded text-[11px] font-medium transition disabled:opacity-50"
                      >
                        Close Event
                      </button>
                    )}
                    {event.status !== 'Cancelled' && (
                      <button
                        onClick={() => handleQuickStatusChange(event.id, 'Cancelled')}
                        className="bg-rose-600 hover:bg-rose-700 text-white px-2 py-1 rounded text-[11px] font-medium transition"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>

                {/* Card Footer */}
                <div className="bg-[#fafafa] px-5 py-3 border-t border-slate-100 flex items-center justify-end text-xs">
                  <button
                    onClick={() => setEditingEvent({ ...event })}
                    className="text-[#0a6ed1] font-semibold hover:underline"
                  >
                    View Details / Edit &rarr;
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* CREATE EVENT MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#d9d9d9] rounded-sm shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="bg-[#1c2d3d] text-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-base font-semibold">Create Event Master Record</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white text-lg">
                &times;
              </button>
            </div>

            <form onSubmit={handleCreateEvent} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Event Type
                </label>
                <select
                  value={newEvent.event_type}
                  onChange={(e) => setNewEvent({ ...newEvent, event_type: e.target.value as any })}
                  className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm text-slate-800 focus:outline-none focus:border-[#0a6ed1]"
                >
                  <option value="Robot Racing">Robot Racing</option>
                  <option value="Street To Strip">Street To Strip</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Event Date
                </label>
                <input
                  type="date"
                  required
                  value={newEvent.event_date}
                  onChange={(e) => setNewEvent({ ...newEvent, event_date: e.target.value })}
                  className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm text-slate-800 focus:outline-none focus:border-[#0a6ed1]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Status
                </label>
                <select
                  value={newEvent.status}
                  onChange={(e) => setNewEvent({ ...newEvent, status: e.target.value as any })}
                  className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm text-slate-800 focus:outline-none focus:border-[#0a6ed1]"
                >
                  <option value="In Planning">In Planning</option>
                  <option value="Released">Released</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="Complete">Complete</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Description / Event Notes
                </label>
                <textarea
                  rows={3}
                  placeholder="Enter details about vehicle classes, entry fees, or rules..."
                  value={newEvent.description}
                  onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                  className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm text-slate-800 focus:outline-none focus:border-[#0a6ed1]"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 border border-[#d9d9d9] text-slate-600 rounded-sm text-sm hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-[#0a6ed1] hover:bg-[#0854a0] text-white rounded-sm text-sm font-semibold"
                >
                  {submitting ? 'Saving...' : 'Save Master Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT / VIEW DETAILS MODAL */}
      {editingEvent && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-[#d9d9d9] rounded-sm shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="bg-[#1c2d3d] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold">Event Master Record Details</h3>
                <span className="text-xs text-slate-300 font-mono">UUID: {editingEvent.id}</span>
              </div>
              <button onClick={() => setEditingEvent(null)} className="text-slate-400 hover:text-white text-lg">
                &times;
              </button>
            </div>

            <form onSubmit={handleUpdateEvent} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Event Type
                </label>
                <select
                  value={editingEvent.event_type}
                  onChange={(e) => setEditingEvent({ ...editingEvent, event_type: e.target.value as any })}
                  className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm text-slate-800 focus:outline-none focus:border-[#0a6ed1]"
                >
                  <option value="Robot Racing">Robot Racing</option>
                  <option value="Street To Strip">Street To Strip</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Event Date
                </label>
                <input
                  type="date"
                  required
                  value={editingEvent.event_date}
                  onChange={(e) => setEditingEvent({ ...editingEvent, event_date: e.target.value })}
                  className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm text-slate-800 focus:outline-none focus:border-[#0a6ed1]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Status
                </label>
                <select
                  value={editingEvent.status}
                  onChange={(e) => setEditingEvent({ ...editingEvent, status: e.target.value as any })}
                  className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm text-slate-800 focus:outline-none focus:border-[#0a6ed1]"
                >
                  <option value="In Planning">In Planning</option>
                  <option value="Released">Released</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="Complete">Complete</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Description / Event Notes
                </label>
                <textarea
                  rows={4}
                  value={editingEvent.description || ''}
                  onChange={(e) => setEditingEvent({ ...editingEvent, description: e.target.value })}
                  className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm text-slate-800 focus:outline-none focus:border-[#0a6ed1]"
                />
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                {editingEvent.status !== 'Complete' ? (
                  <button
                    type="button"
                    onClick={() => handleCloseEvent(editingEvent.id)}
                    disabled={submitting}
                    className="px-3 py-2 bg-slate-700 hover:bg-slate-800 text-white rounded-sm text-xs font-medium transition disabled:opacity-50"
                  >
                    Close Event Now
                  </button>
                ) : (
                  <span className="text-xs text-slate-400 font-medium">Event is Closed</span>
                )}

                <div className="flex space-x-3">
                  <button
                    type="button"
                    onClick={() => setEditingEvent(null)}
                    className="px-4 py-2 border border-[#d9d9d9] text-slate-600 rounded-sm text-sm hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 bg-[#0a6ed1] hover:bg-[#0854a0] text-white rounded-sm text-sm font-semibold"
                  >
                    {submitting ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}