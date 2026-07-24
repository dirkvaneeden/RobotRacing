import { supabase } from './supabase'; // Adjust path to your Supabase client

export async function closeEvent(eventId: string) {
  try {
    const { data, error } = await supabase.rpc('close_event_and_update_stats', {
      p_event_id: eventId,
    });

    if (error) {
      console.error('Error closing event:', error.message);
      return { success: false, message: error.message };
    }

    if (!data.success) {
      console.error('RPC Error:', data.error);
      return { success: false, message: data.error };
    }

    return { success: true, data };
  } catch (err) {
    console.error('Unexpected error:', err);
    return { success: false, message: 'Failed to process event closure.' };
  }
}