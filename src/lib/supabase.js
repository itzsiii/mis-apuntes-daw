import { createClient } from '@supabase/supabase-js';

const rawUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Normalizar la URL eliminando /rest/v1/ si está presente para que auth y rest funcionen correctamente
const supabaseUrl = rawUrl.replace(/\/rest\/v1\/?$/, '');

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Faltan variables de entorno VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY en .env.local'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
