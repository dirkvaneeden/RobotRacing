'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

interface EventItem {
  id: string;
  name?: string;
  title?: string;
  description?: string;
  event_type?: string;
  event_date?: string;
  status: string;
}

interface RacerProfile {
  id: string; // uuid needed for event_entries foreign key
  first_name: string;
  surname: string;
  race_number: string;
  car_type: string;
  id_number: string;
  license_expiry?: string;
  is_blocked?: boolean;
}

export default function RacerRegistration() {
  // Event State
  const [events, setEvents] = useState<EventItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [loadingEvents, setLoadingEvents] = useState<boolean>(true);

  // ID & Validation State
  const [idInput, setIdInput] = useState<string>('');
  const [validatingId, setValidatingId] = useState<boolean>(false);
  const [idError, setIdError] = useState<string>('');
  const [racer, setRacer] = useState<RacerProfile | null>(null);

  // Submission State
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Fetch ONLY 'Released' events on mount
  useEffect(() => {
    const fetchReleasedEvents = async () => {
      setLoadingEvents(true);
      const { data, error } = await supabase
        .from('events')
        .select('id, description, event_type, event_date, status, created_at')
        .eq('status', 'Released')
        .order('created_at', { ascending: false });

      if (!error && data) {
        setEvents(data);
        if (data.length > 0) {
          setSelectedEventId(data[0].id);
          setSelectedEvent(data[0]);
        }
      }
      setLoadingEvents(false);
    };

    fetchReleasedEvents();
  }, []);

  // Update selected event details when dropdown changes
  const handleEventChange = (eventId: string) => {
    setSelectedEventId(eventId);
    const found = events.find((evt) => evt.id === eventId) || null;
    setSelectedEvent(found);
    setMessage(null);
  };

  // Helper to compute expiration days & status flags
  const getLicenseExpiryStatus = (expiryDateStr?: string) => {
    if (!expiryDateStr) return null;

    const expiryDate = new Date(expiryDateStr);
    const today = new Date();
    // Reset time components for accurate day-level difference
    expiryDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);

    const diffTime = expiryDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    return {
      diffDays,
      isExpired: diffDays < 0,
      isExpiringSoon: diffDays >= 0 && diffDays <= 30, // Warning threshold: 30 days
      formattedDate: expiryDate.toLocaleDateString(),
    };
  };

  // Validate ID Number against 'racers' table
  const handleValidateIdNumber = async (idNum: string) => {
    setIdInput(idNum);
    setRacer(null);
    setIdError('');
    setMessage(null);

    const cleanId = idNum.trim();
    if (!cleanId) return;

    setValidatingId(true);
    const { data, error } = await supabase
      .from('racers')
      .select('id, first_name, surname, race_number, car_type, id_number, license_expiry, is_blocked')
      .eq('id_number', cleanId)
      .single();

    if (error || !data) {
      setIdError('No racer found matching this ID number.');
      setRacer(null);
    } else if (data.is_blocked) {
      setIdError('Your account is currently blocked. Please contact the office for assistance.');
      setRacer(null);
    } else {
      setIdError('');
      setRacer(data);
    }
    setValidatingId(false);
  };

  // Submit Entry into event_entries table
  const handleEnterEvent = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedEventId) {
      setMessage({ text: 'Please select an event to enter.', type: 'error' });
      return;
    }

    if (!racer) {
      setMessage({ text: 'Valid racer profile required before entering.', type: 'error' });
      return;
    }

    if (racer.is_blocked) {
      setMessage({ text: 'Cannot register: Account is blocked. Please contact the office.', type: 'error' });
      return;
    }

    const expiryStatus = getLicenseExpiryStatus(racer.license_expiry);
    if (expiryStatus?.isExpired) {
      setMessage({
        text: 'Cannot register: Competitor license has expired. Please renew your license before entering.',
        type: 'error',
      });
      return;
    }

    setSubmitting(true);
    setMessage(null);

    const { error } = await supabase.from('event_entries').insert([
      {
        event_id: selectedEventId,
        racer_id: racer.id,
        checked_in: false,
      },
    ]);

    if (error) {
      if (error.code === '23505') {
        setMessage({
          text: `Racer ${racer.first_name} ${racer.surname} is already registered for this event!`,
          type: 'error',
        });
      } else {
        setMessage({ text: `Entry failed: ${error.message}`, type: 'error' });
      }
    } else {
      setMessage({
        text: `Entry Confirmed! #${racer.race_number} (${racer.first_name} ${racer.surname}) is registered for the event.`,
        type: 'success',
      });
      setIdInput('');
      setIdError('');
      setRacer(null);
    }

    setSubmitting(false);
  };

  const expiryInfo = racer ? getLicenseExpiryStatus(racer.license_expiry) : null;

  return (
    <div className="min-h-screen bg-[#f5f6f7] font-sans text-slate-800 flex flex-col">
      {/* Shell Bar Header */}
      <header className="bg-[#1c2d3d] text-white border-t-4 border-[#0a6ed1] shadow-md px-6 py-3 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="bg-[#0a6ed1] text-white text-xs font-bold px-2 py-1 rounded">DRIVER PORTAL</div>
          <h1 className="text-lg font-semibold tracking-wide">Event Registration & Entry</h1>
        </div>
        <div className="text-xs text-slate-300 font-mono">Competitor Self-Service</div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto p-6 md:p-8">
        {/* Header Card / Event Selection */}
        <div className="bg-white border border-[#d9d9d9] rounded-sm p-6 mb-6 shadow-sm">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#0a6ed1]">Competitor Entry</span>
              <h2 className="text-2xl font-semibold text-slate-900 mt-1">Register for Event</h2>
            </div>

            <div className="w-full md:w-80">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                Select Released Event <span className="text-rose-600">*</span>
              </label>
              {loadingEvents ? (
                <div className="text-xs text-slate-400">Loading events...</div>
              ) : events.length === 0 ? (
                <div className="text-xs text-amber-700 bg-amber-50 p-2 border border-amber-200 rounded-sm">
                  No events currently available for entry.
                </div>
              ) : (
                <select
                  value={selectedEventId}
                  onChange={(e) => handleEventChange(e.target.value)}
                  className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:border-[#0a6ed1] truncate"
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
              )}
            </div>
          </div>

          {/* Active Event Details Overview */}
          {selectedEvent && (
            <div className="mt-4 bg-[#f8f9fa] border border-[#e5e5e5] p-4 rounded-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-2">
              <div>
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Event Details
                </span>
                <p className="text-sm font-medium text-slate-800 mt-0.5">
                  {selectedEvent.description || 'No description available for this event.'}
                </p>
              </div>
              <div className="flex items-center space-x-2">
                <span className="bg-[#e8f1f5] text-[#0a6ed1] font-bold text-xs px-2.5 py-1 rounded border border-[#b2d4ec]">
                  STATUS: RELEASED
                </span>
                {selectedEvent.event_date && (
                  <span className="text-xs font-mono font-semibold text-slate-600 bg-white px-2 py-1 border border-slate-200 rounded">
                    {selectedEvent.event_date}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Status / Alert Messages */}
        {message && (
          <div
            className={`p-4 rounded-sm text-sm border mb-6 flex items-center justify-between ${
              message.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                : 'bg-rose-50 text-rose-800 border-rose-300'
            }`}
          >
            <div className="flex items-center space-x-2">
              <span className="font-bold">{message.type === 'success' ? 'Success:' : 'Error:'}</span>
              <span>{message.text}</span>
            </div>
          </div>
        )}

        {/* Competitor Verification & Entry Form */}
        <div className="bg-white border border-[#d9d9d9] rounded-sm shadow-sm overflow-hidden">
          <div className="bg-[#f8f9fa] border-b border-[#d9d9d9] px-6 py-3">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Competitor Verification
            </h3>
          </div>

          <form onSubmit={handleEnterEvent} className="p-6 md:p-8 space-y-6">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                Enter ID Number <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={idInput}
                onChange={(e) => handleValidateIdNumber(e.target.value)}
                placeholder="Enter national ID or passport number..."
                className="w-full bg-white border border-[#d9d9d9] rounded-sm p-3 text-sm font-mono text-slate-800 focus:outline-none focus:border-[#0a6ed1]"
              />

              {validatingId && (
                <p className="text-xs text-slate-500 mt-2">Searching driver database...</p>
              )}
              {idError && (
                <p className="text-xs text-rose-600 font-bold mt-2">{idError}</p>
              )}
            </div>

            {/* Confirmed Racer Card */}
            {racer && (
              <div className="bg-[#f0f7ff] border border-[#b2d4ec] p-5 rounded-sm space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#0a6ed1]">
                    Racer Profile Verified
                  </span>
                  <span className="bg-[#1c2d3d] text-white text-xs font-mono font-bold px-2 py-0.5 rounded">
                    RACE #{racer.race_number}
                  </span>
                </div>

                <div>
                  <h4 className="text-lg font-bold text-slate-900">
                    {racer.first_name} {racer.surname}
                  </h4>
                  <p className="text-xs text-slate-600 font-medium mt-0.5">
                    Vehicle: {racer.car_type || 'Not specified'}
                  </p>
                </div>

                {/* License Expiry Section */}
                <div className="pt-3 border-t border-[#b2d4ec]/60 space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-600 uppercase text-[10px] font-bold">
                      Driver License Expiry:
                    </span>
                    <span className="font-bold">
                      {expiryInfo ? (
                        <span
                          className={`px-2 py-0.5 rounded border text-xs ${
                            expiryInfo.isExpired
                              ? 'bg-rose-100 text-rose-800 border-rose-300'
                              : expiryInfo.isExpiringSoon
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          }`}
                        >
                          {expiryInfo.formattedDate} ({expiryInfo.isExpired ? `${Math.abs(expiryInfo.diffDays)} days ago` : `${expiryInfo.diffDays} days left`})
                        </span>
                      ) : (
                        <span className="text-slate-400 italic font-normal">Not recorded</span>
                      )}
                    </span>
                  </div>

                  {/* License Expiry Warnings */}
                  {expiryInfo?.isExpired && (
                    <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-sm font-semibold flex items-center space-x-1.5">
                      <span>⚠️</span>
                      <span>LICENSE EXPIRED: Competitor license has expired. Please renew to enter.</span>
                    </div>
                  )}

                  {expiryInfo?.isExpiringSoon && (
                    <div className="p-2.5 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-sm font-semibold flex items-center space-x-1.5">
                      <span>⚠️</span>
                      <span>EXPIRING SOON: Competitor license expires in {expiryInfo.diffDays} days.</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Submit Action Bar */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
              <button
                type="submit"
                disabled={
                  !racer ||
                  !selectedEventId ||
                  submitting ||
                  events.length === 0 ||
                  Boolean(expiryInfo?.isExpired) ||
                  Boolean(racer?.is_blocked)
                }
                className="w-full md:w-auto px-8 py-2.5 bg-[#0a6ed1] hover:bg-[#0854a0] text-white text-sm font-semibold rounded-sm shadow-sm transition disabled:opacity-50"
              >
                {submitting ? 'Registering...' : 'Enter Event'}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}