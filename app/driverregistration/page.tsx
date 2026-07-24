'use client';

import { useState } from 'react';
import { supabase } from '../../lib/supabase';

export default function Home() {
  const [formData, setFormData] = useState({
    first_name: '',
    surname: '',
    id_number: '',
    cellphone: '',
    email: '',
    license_expiry: '',
    car_type: '',
    car_reg_number: '',
    race_number: '',
  });

  // Track database ID if existing record is loaded for update
  const [racerId, setRacerId] = useState<string | number | null>(null);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // 1. Search Driver Profile by ID Number
  const handleSearchID = async () => {
    const searchId = formData.id_number.trim();
    if (!searchId) {
      setMessage({ text: 'Please enter an ID / Passport Number to search.', type: 'error' });
      return;
    }

    setSearching(true);
    setMessage(null);

    try {
      const { data, error } = await supabase
        .from('racers')
        .select('*')
        .eq('id_number', searchId)
        .maybeSingle();

      if (error) {
        throw error;
      }

      if (data) {
        // Driver found - fill form & flag record for UPDATE
        setRacerId(data.id);
        setFormData({
          first_name: data.first_name || '',
          surname: data.surname || '',
          id_number: data.id_number || '',
          cellphone: data.cellphone || '',
          email: data.email || '',
          license_expiry: data.license_expiry || '',
          car_type: data.car_type || '',
          car_reg_number: data.car_reg_number || '',
          race_number: data.race_number || '',
        });
        setMessage({
          text: `Profile found for ${data.first_name} ${data.surname}! You can now update and save details.`,
          type: 'success',
        });
      } else {
        // Not found
        setRacerId(null);
        setMessage({
          text: 'No existing driver found with this ID Number. You can proceed with new registration.',
          type: 'error',
        });
      }
    } catch (err: any) {
      setMessage({ text: `Search error: ${err.message}`, type: 'error' });
    } finally {
      setSearching(false);
    }
  };

  // Reset form state to register a new driver
  const handleReset = () => {
    setRacerId(null);
    setMessage(null);
    setFormData({
      first_name: '',
      surname: '',
      id_number: '',
      cellphone: '',
      email: '',
      license_expiry: '',
      car_type: '',
      car_reg_number: '',
      race_number: '',
    });
  };

  // 2. Submit Handler (Handles both Update and New Insert)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      if (racerId) {
        // --- UPDATE EXISTING DRIVER ---
        const updatePayload = {
          cellphone: formData.cellphone,
          email: formData.email,
          license_expiry: formData.license_expiry,
          car_type: formData.car_type,
          car_reg_number: formData.car_reg_number,
          // Optional: allow updating names/ID if required
          first_name: formData.first_name,
          surname: formData.surname,
          id_number: formData.id_number,
        };

        const { error: updateError } = await supabase
          .from('racers')
          .update(updatePayload)
          .eq('id', racerId);

        if (updateError) throw updateError;

        setMessage({
          text: `Driver profile updated successfully for Race Number #${formData.race_number}!`,
          type: 'success',
        });
      } else {
        // --- INSERT NEW DRIVER ---
        let assignedRaceNumber: string;

        if (formData.race_number.trim() !== '') {
          assignedRaceNumber = formData.race_number.trim();
        } else {
          const { data: racersData, error: fetchError } = await supabase
            .from('racers')
            .select('race_number')
            .not('race_number', 'is', null);

          if (fetchError) {
            console.warn('Could not fetch latest race_number, starting default sequence:', fetchError);
          }

          let highestNum = 100000;
          if (racersData && racersData.length > 0) {
            racersData.forEach((row) => {
              const num = parseInt(row.race_number, 10);
              if (!isNaN(num) && num > highestNum) {
                highestNum = num;
              }
            });
          }
          assignedRaceNumber = (highestNum + 1).toString();
        }

        const insertPayload = {
          first_name: formData.first_name,
          surname: formData.surname,
          id_number: formData.id_number,
          cellphone: formData.cellphone,
          email: formData.email,
          license_expiry: formData.license_expiry,
          car_type: formData.car_type,
          car_reg_number: formData.car_reg_number,
          race_number: assignedRaceNumber,
        };

        const { error: insertError } = await supabase.from('racers').insert([insertPayload]);

        if (insertError) throw insertError;

        setMessage({
          text: `Driver registered successfully! Assigned Race Number: #${assignedRaceNumber}`,
          type: 'success',
        });
        handleReset();
      }
    } catch (err: any) {
      setMessage({ text: `Error processing record: ${err.message}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f6f7] font-sans text-slate-800 flex flex-col">
      {/* Shell Bar Header */}
      <header className="bg-[#1c2d3d] text-white border-t-4 border-[#0a6ed1] shadow-md px-6 py-3 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="bg-[#0a6ed1] text-white text-xs font-bold px-2 py-1 rounded">RACE</div>
          <h1 className="text-lg font-semibold tracking-wide">Drag Racing Operations | Driver Portal</h1>
        </div>
        <div className="text-xs text-slate-300 font-mono">Self-Service Portal</div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-6 md:p-8">
        {/* Banner Header */}
        <div className="bg-white border border-[#d9d9d9] rounded-sm p-6 mb-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#0a6ed1]">Driver Entry & Updates</span>
            <h2 className="text-2xl font-semibold text-slate-900 mt-1">Vehicle & Driver Profile Management</h2>
            <p className="text-sm text-slate-500">
              Search your ID number to update your existing car, license, and contact details, or enter new registration details.
            </p>
          </div>

          {/* Indicator Mode Badge */}
          {racerId ? (
            <div className="bg-amber-50 border border-amber-300 px-3 py-2 rounded-sm text-xs text-amber-900 shrink-0">
              <span className="font-bold block uppercase text-[10px] text-amber-700">Mode</span>
              Updating Driver #{formData.race_number}
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-300 px-3 py-2 rounded-sm text-xs text-slate-700 shrink-0">
              <span className="font-bold block uppercase text-[10px] text-slate-500">Mode</span>
              New Driver Mode
            </div>
          )}
        </div>

        {/* Form Container Card */}
        <div className="bg-white border border-[#d9d9d9] rounded-sm shadow-sm overflow-hidden">
          <div className="bg-[#f8f9fa] border-b border-[#d9d9d9] px-6 py-3 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              {racerId ? 'Edit Driver Record' : 'Master Record Entry Form'}
            </h3>
            {racerId && (
              <button
                type="button"
                onClick={handleReset}
                className="text-xs text-[#0a6ed1] hover:underline font-semibold"
              >
                + Register Different Driver
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-6 md:p-8 space-y-6">
            {/* Status / Message Strip */}
            {message && (
              <div
                className={`p-4 rounded-sm text-sm border flex items-center justify-between ${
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

            {/* Section 1: Personal Identification & Search */}
            <div>
              <h4 className="text-xs font-bold text-[#0a6ed1] uppercase tracking-wider mb-3 pb-1 border-b border-slate-200">
                1. Personal Identification & Search
              </h4>

              {/* ID Number Search Input Row */}
              <div className="mb-4 bg-[#f8f9fa] p-4 border border-[#e5e5e5] rounded-sm">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                  ID / Passport Number <span className="text-rose-600">*</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    name="id_number"
                    required
                    value={formData.id_number}
                    onChange={handleChange}
                    placeholder="Enter National ID or Passport Number"
                    className="flex-1 bg-white border border-[#d9d9d9] rounded-sm p-2.5 text-sm text-slate-800 font-mono placeholder-slate-400 focus:outline-none focus:border-[#0a6ed1]"
                  />
                  <button
                    type="button"
                    onClick={handleSearchID}
                    disabled={searching}
                    className="px-5 py-2.5 bg-[#1c2d3d] hover:bg-[#0a6ed1] text-white rounded-sm text-sm font-semibold shadow-sm transition disabled:opacity-50 shrink-0"
                  >
                    {searching ? 'Searching...' : 'Search Profile'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Type your ID/Passport number and click <strong>Search Profile</strong> to load your existing details for vehicle, phone, or license updates.
                </p>
              </div>

              {/* Personal Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                    First Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    name="first_name"
                    required
                    value={formData.first_name}
                    onChange={handleChange}
                    placeholder="Enter first name"
                    className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0a6ed1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                    Surname <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    name="surname"
                    required
                    value={formData.surname}
                    onChange={handleChange}
                    placeholder="Enter surname"
                    className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0a6ed1]"
                  />
                </div>
              </div>

              {/* Race Number & Contact Info */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                    Race Number
                  </label>
                  <input
                    type="text"
                    name="race_number"
                    disabled={!!racerId} // Lock race number if updating existing record
                    value={formData.race_number}
                    onChange={handleChange}
                    placeholder={racerId ? '' : 'Auto-generated if blank'}
                    className={`w-full border border-[#d9d9d9] rounded-sm p-2.5 text-sm font-mono focus:outline-none ${
                      racerId ? 'bg-slate-100 text-slate-600 font-bold' : 'bg-[#f8f9fa] text-slate-800 focus:border-[#0a6ed1]'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                    Cellphone Number <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    name="cellphone"
                    required
                    value={formData.cellphone}
                    onChange={handleChange}
                    placeholder="e.g. 082 123 4567"
                    className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0a6ed1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                    Email Address <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="email"
                    name="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="driver@example.com"
                    className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0a6ed1]"
                  />
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Drivers License Expiry Date <span className="text-rose-600">*</span>
                </label>
                <input
                  type="date"
                  name="license_expiry"
                  required
                  value={formData.license_expiry}
                  onChange={handleChange}
                  className="w-full md:w-1/2 bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm text-slate-800 focus:outline-none focus:border-[#0a6ed1]"
                />
              </div>
            </div>

            {/* Section 2: Vehicle Master Data */}
            <div className="pt-2">
              <h4 className="text-xs font-bold text-[#0a6ed1] uppercase tracking-wider mb-3 pb-1 border-b border-slate-200">
                2. Vehicle Inspection Master Details
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                    Vehicle Make & Model <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    name="car_type"
                    required
                    value={formData.car_type}
                    onChange={handleChange}
                    placeholder="e.g. Golf 7R / Audi RS3"
                    className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0a6ed1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                    Car Reg / License Plate <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    name="car_reg_number"
                    required
                    value={formData.car_reg_number}
                    onChange={handleChange}
                    placeholder="e.g. CA 123-456"
                    className="w-full bg-[#f8f9fa] border border-[#d9d9d9] rounded-sm p-2.5 text-sm text-slate-800 font-mono placeholder-slate-400 focus:outline-none focus:border-[#0a6ed1]"
                  />
                </div>
              </div>
            </div>

            {/* Footer Form Controls */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={handleReset}
                className="px-4 py-2 border border-[#d9d9d9] text-slate-600 rounded-sm text-sm hover:bg-slate-50 transition"
              >
                Reset Form
              </button>
              <button
                type="submit"
                disabled={loading}
                className={`px-6 py-2 text-white rounded-sm text-sm font-semibold shadow-sm transition disabled:opacity-50 ${
                  racerId ? 'bg-amber-600 hover:bg-amber-700' : 'bg-[#0a6ed1] hover:bg-[#0854a0]'
                }`}
              >
                {loading
                  ? 'Committing...'
                  : racerId
                  ? 'Save / Update Profile'
                  : 'Submit New Registration'}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}