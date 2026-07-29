'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

interface EventItem {
  id: string;
  description?: string;
  title?: string;
  event_type?: string;
  event_date?: string;
  status: string;
}

interface RacerInfo {
  first_name: string;
  surname: string;
  car_type: string;
  race_number: string;
}

interface EventEntryResult {
  id: string;
  checked_in: boolean;
  racers: RacerInfo | null;
}

export default function MarshalDashboard() {
  // Event state
  const [events, setEvents] = useState<EventItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [loadingEvents, setLoadingEvents] = useState<boolean>(true);

  // Staging state
  const [lane1Input, setLane1Input] = useState<string>('');
  const [lane2Input, setLane2Input] = useState<string>('');

  // Validated racer details
  const [racer1, setRacer1] = useState<RacerInfo | null>(null);
  const [racer2, setRacer2] = useState<RacerInfo | null>(null);

  // Validation / Loading states
  const [validating1, setValidating1] = useState<boolean>(false);
  const [validating2, setValidating2] = useState<boolean>(false);
  const [error1, setError1] = useState<string>('');
  const [error2, setError2] = useState<string>('');

  // Race Control workflow
  const [raceStaged, setRaceStaged] = useState<boolean>(false);
  const [activeRaceLogId, setActiveRaceLogId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Fetch ONLY 'Released' events on mount
  useEffect(() => {
    const fetchReleasedEvents = async () => {
      setLoadingEvents(true);
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .ilike('status', 'Released')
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
    handleResetLanes();
  };

  // Debounced validation for Lane 1 against event_entries table
  useEffect(() => {
    let isCurrent = true;
    const num = lane1Input.trim();

    if (!num) {
      setRacer1(null);
      setError1('');
      setValidating1(false);
      return;
    }

    if (!selectedEventId) {
      setError1('Please select an active released event.');
      setRacer1(null);
      setValidating1(false);
      return;
    }

    setValidating1(true);
    setError1('');

    const timer = setTimeout(async () => {
      const { data, error } = await supabase
        .from('event_entries')
        .select(
          `
          id,
          checked_in,
          racers!inner (
            first_name,
            surname,
            car_type,
            race_number
          )
        `
        )
        .eq('event_id', selectedEventId)
        .eq('racers.race_number', num)
        .eq('checked_in', true)
        .maybeSingle();

      if (!isCurrent) return;

      setValidating1(false);

      if (error) {
        console.error('Lane 1 Search Error:', error.message);
        setError1(`Error: ${error.message}`);
        setRacer1(null);
      } else if (!data || !data.racers) {
        setError1('Race number not found or racer is not checked in.');
        setRacer1(null);
      } else {
        // Extract racer info safely from joined racers object
        const racer = data.racers as unknown as RacerInfo;
        setRacer1({
          first_name: racer.first_name,
          surname: racer.surname,
          car_type: racer.car_type,
          race_number: racer.race_number || num,
        });
        setError1('');
      }
    }, 350);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [lane1Input, selectedEventId]);

  // Debounced validation for Lane 2 against event_entries table
  useEffect(() => {
    let isCurrent = true;
    const num = lane2Input.trim();

    if (!num) {
      setRacer2(null);
      setError2('');
      setValidating2(false);
      return;
    }

    if (!selectedEventId) {
      setError2('Please select an active released event.');
      setRacer2(null);
      setValidating2(false);
      return;
    }

    setValidating2(true);
    setError2('');

    const timer = setTimeout(async () => {
      const { data, error } = await supabase
        .from('event_entries')
        .select(
          `
          id,
          checked_in,
          racers!inner (
            first_name,
            surname,
            car_type,
            race_number
          )
        `
        )
        .eq('event_id', selectedEventId)
        .eq('racers.race_number', num)
        .eq('checked_in', true)
        .maybeSingle();

      if (!isCurrent) return;

      setValidating2(false);

      if (error) {
        console.error('Lane 2 Search Error:', error.message);
        setError2(`Error: ${error.message}`);
        setRacer2(null);
      } else if (!data || !data.racers) {
        setError2('Race number not found or racer is not checked in.');
        setRacer2(null);
      } else {
        const racer = data.racers as unknown as RacerInfo;
        setRacer2({
          first_name: racer.first_name,
          surname: racer.surname,
          car_type: racer.car_type,
          race_number: racer.race_number || num,
        });
        setError2('');
      }
    }, 350);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [lane2Input, selectedEventId]);

  // Step 1: Stage Race and Insert Log
  const handleStageRace = async () => {
    if (!selectedEventId) {
      setMessage({ text: 'Please select an active released event before staging.', type: 'error' });
      return;
    }

    if (!racer1 || !racer2) {
      setMessage({ text: 'Both lanes must have valid racers staged.', type: 'error' });
      return;
    }

    if (racer1.race_number === racer2.race_number) {
      setMessage({ text: 'A racer cannot compete against themselves.', type: 'error' });
      return;
    }

    setSubmitting(true);
    setMessage(null);

    const { data, error } = await supabase
      .from('race_logs')
      .insert([
        {
          event_id: selectedEventId,
          lane_1_race_number: racer1.race_number,
          lane_2_race_number: racer2.race_number,
          winner: null,
        },
      ])
      .select()
      .single();

    if (error) {
      setMessage({ text: `Failed to stage race: ${error.message}`, type: 'error' });
    } else {
      setActiveRaceLogId(data.id);
      setRaceStaged(true);
      setMessage({
        text: `Race staged successfully! Select the winning lane once the run completes.`,
        type: 'success',
      });
    }
    setSubmitting(false);
  };

  // Step 2: Record Race Winner
  const handleSelectWinner = async (winningRaceNumber: string) => {
    if (!activeRaceLogId) return;

    setSubmitting(true);
    const { error } = await supabase
      .from('race_logs')
      .update({ winner: winningRaceNumber })
      .eq('id', activeRaceLogId);

    if (error) {
      setMessage({ text: `Error updating winner: ${error.message}`, type: 'error' });
    } else {
      setMessage({
        text: `Winner confirmed: #${winningRaceNumber}! Ready for next heat.`,
        type: 'success',
      });
      handleResetLanes();
    }
    setSubmitting(false);
  };

  // Soft Reset: Clears racers & inputs but keeps selectedEventId intact
  const handleResetLanes = () => {
    setLane1Input('');
    setLane2Input('');
    setRacer1(null);
    setRacer2(null);
    setError1('');
    setError2('');
    setRaceStaged(false);
    setActiveRaceLogId(null);
  };

  return (
    <div className="min-h-screen bg-[#f5f6f7] font-sans text-slate-800 flex flex-col">
      {/* Shell Bar Header */}
      <header className="bg-[#1c2d3d] text-white border-t-4 border-[#0a6ed1] shadow-md px-6 py-3 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="bg-[#0a6ed1] text-white text-xs font-bold px-2 py-1 rounded">MARSHAL</div>
          <h1 className="text-lg font-semibold tracking-wide">
            Drag Racing Operations | Trackside Staging
          </h1>
        </div>
        <div className="text-xs text-slate-300 font-mono">Race Control Panel</div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto p-6 md:p-8">
        {/* Active Released Event Header Card */}
        <div className="bg-white border border-[#d9d9d9] rounded-sm p-6 mb-6 shadow-sm">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#0a6ed1]">
                Trackside Control
              </span>
              <h2 className="text-2xl font-semibold text-slate-900 mt-1">Staging & Lineup Screen</h2>
            </div>

            <div className="w-full md:w-96">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                Active Released Event <span className="text-rose-600">*</span>
              </label>
              {loadingEvents ? (
                <div className="text-xs text-slate-400">Filtering released events...</div>
              ) : events.length === 0 ? (
                <div className="text-xs text-amber-700 bg-amber-50 p-2 border border-amber-200 rounded-sm">
                  No events currently in <strong>Released</strong> status.
                </div>
              ) : (
                <select
                  value={selectedEventId}
                  onChange={(e) => handleEventChange(e.target.value)}
                  disabled={raceStaged}
                  className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:border-[#0a6ed1] disabled:opacity-60 truncate"
                >
                  {events.map((evt) => {
                    const eventTitle = evt.event_type || evt.description || evt.title || 'Unnamed Event';
                    const eventDate = evt.event_date
                      ? ` (${new Date(evt.event_date).toLocaleDateString()})`
                      : '';
                    return (
                      <option key={evt.id} value={evt.id}>
                        {eventTitle}{eventDate}
                      </option>
                    );
                  })}
                </select>
              )}
            </div>
          </div>

          {/* Event Description & Details Block */}
          {selectedEvent && (
            <div className="mt-4 bg-[#f8f9fa] border border-[#e5e5e5] p-4 rounded-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-2">
              <div>
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Event Description & Track Notes
                </span>
                <p className="text-sm font-medium text-slate-800 mt-0.5">
                  {selectedEvent.description || 'No description provided for this event.'}
                </p>
              </div>
              <div className="flex items-center space-x-2">
                <span className="bg-[#e8f1f5] text-[#0a6ed1] font-bold text-xs px-2.5 py-1 rounded border border-[#b2d4ec]">
                  STATUS: RELEASED
                </span>
                {selectedEvent.event_date && (
                  <span className="text-xs font-mono font-semibold text-slate-600 bg-white px-2 py-1 border border-slate-200 rounded">
                    {new Date(selectedEvent.event_date).toLocaleDateString()}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Status / Message Strip */}
        {message && (
          <div
            className={`p-4 rounded-sm text-sm border mb-6 flex items-center justify-between ${
              message.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                : 'bg-rose-50 text-rose-800 border-rose-300'
            }`}
          >
            <div className="flex items-center space-x-2">
              <span className="font-bold">{message.type === 'success' ? 'Status:' : 'Error:'}</span>
              <span>{message.text}</span>
            </div>
          </div>
        )}

        {/* Staging Form Card */}
        <div className="bg-white border border-[#d9d9d9] rounded-sm shadow-sm overflow-hidden">
          <div className="bg-[#f8f9fa] border-b border-[#d9d9d9] px-6 py-3 flex justify-between items-center">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Lane Staging Matrix
            </h3>
            <button
              type="button"
              onClick={handleResetLanes}
              className="text-xs text-[#0a6ed1] font-semibold hover:underline"
            >
              Clear Lanes
            </button>
          </div>

          <div className="p-6 md:p-8 space-y-6">
            {/* 2-Lane Staging Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* LANE 1 CARD */}
              <div
                className={`p-5 rounded-sm border ${
                  racer1 ? 'bg-[#f0f7ff] border-[#b2d4ec]' : 'bg-[#f8f9fa] border-[#d9d9d9]'
                }`}
              >
                <div className="flex justify-between items-center mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#0a6ed1]">
                    Left Lane
                  </span>
                  <span className="bg-[#1c2d3d] text-white text-[10px] font-mono font-bold px-2 py-0.5 rounded">
                    LANE 1
                  </span>
                </div>

                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Race Number
                </label>
                <input
                  type="text"
                  disabled={raceStaged}
                  value={lane1Input}
                  onChange={(e) => setLane1Input(e.target.value)}
                  placeholder="e.g. 101"
                  className="w-full bg-white border border-[#d9d9d9] rounded-sm p-2.5 text-sm font-mono text-slate-800 focus:outline-none focus:border-[#0a6ed1] disabled:bg-slate-100"
                />

                {validating1 && (
                  <p className="text-xs text-slate-500 mt-2">Validating race number...</p>
                )}
                {error1 && <p className="text-xs text-rose-600 font-bold mt-2">{error1}</p>}

                {racer1 && (
                  <div className="mt-4 pt-3 border-t border-[#b2d4ec] text-sm">
                    <p className="font-bold text-slate-900">
                      {racer1.first_name} {racer1.surname}
                    </p>
                    <p className="text-xs text-slate-600 font-medium mt-0.5">{racer1.car_type}</p>
                  </div>
                )}
              </div>

              {/* LANE 2 CARD */}
              <div
                className={`p-5 rounded-sm border ${
                  racer2 ? 'bg-[#f0f7ff] border-[#b2d4ec]' : 'bg-[#f8f9fa] border-[#d9d9d9]'
                }`}
              >
                <div className="flex justify-between items-center mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#0a6ed1]">
                    Right Lane
                  </span>
                  <span className="bg-[#1c2d3d] text-white text-[10px] font-mono font-bold px-2 py-0.5 rounded">
                    LANE 2
                  </span>
                </div>

                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Race Number
                </label>
                <input
                  type="text"
                  disabled={raceStaged}
                  value={lane2Input}
                  onChange={(e) => setLane2Input(e.target.value)}
                  placeholder="e.g. 102"
                  className="w-full bg-white border border-[#d9d9d9] rounded-sm p-2.5 text-sm font-mono text-slate-800 focus:outline-none focus:border-[#0a6ed1] disabled:bg-slate-100"
                />

                {validating2 && (
                  <p className="text-xs text-slate-500 mt-2">Validating race number...</p>
                )}
                {error2 && <p className="text-xs text-rose-600 font-bold mt-2">{error2}</p>}

                {racer2 && (
                  <div className="mt-4 pt-3 border-t border-[#b2d4ec] text-sm">
                    <p className="font-bold text-slate-900">
                      {racer2.first_name} {racer2.surname}
                    </p>
                    <p className="text-xs text-slate-600 font-medium mt-0.5">{racer2.car_type}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Stage Action / Winner Selection Controls */}
            <div className="pt-4 border-t border-slate-100 flex flex-col md:flex-row items-center justify-between gap-4">
              <button
                type="button"
                onClick={handleResetLanes}
                className="w-full md:w-auto px-4 py-2 border border-[#d9d9d9] text-slate-600 rounded-sm text-sm hover:bg-slate-50 transition"
              >
                Reset Staging
              </button>

              {!raceStaged ? (
                <button
                  type="button"
                  onClick={handleStageRace}
                  disabled={!racer1 || !racer2 || submitting || events.length === 0}
                  className="w-full md:w-auto px-8 py-2.5 bg-[#0a6ed1] hover:bg-[#0854a0] text-white text-sm font-semibold rounded-sm shadow-sm transition disabled:opacity-50"
                >
                  {submitting ? 'Staging Race...' : 'Stage Race Heat'}
                </button>
              ) : (
                <div className="w-full md:w-auto flex flex-col md:flex-row items-center gap-3">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                    Select Winner:
                  </span>
                  <button
                    type="button"
                    onClick={() => racer1 && handleSelectWinner(racer1.race_number)}
                    disabled={submitting}
                    className="w-full md:w-auto px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-sm shadow-sm transition disabled:opacity-50"
                  >
                    Lane 1 Winner (#{racer1?.race_number})
                  </button>
                  <button
                    type="button"
                    onClick={() => racer2 && handleSelectWinner(racer2.race_number)}
                    disabled={submitting}
                    className="w-full md:w-auto px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-sm shadow-sm transition disabled:opacity-50"
                  >
                    Lane 2 Winner (#{racer2?.race_number})
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}