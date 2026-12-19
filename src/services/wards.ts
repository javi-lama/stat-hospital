import type { Ward } from '@/types/domain';
import { supabase } from './supabase';

export const listWards = async (): Promise<Ward[]> => {
    const { data, error } = await supabase.from('wards').select('id, name').order('name');
    if (error) throw error;
    return data;
};
