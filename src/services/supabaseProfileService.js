import { supabase } from '@/utils/supabase.js'

const EXERCISE_COLS = [
  { key: 'pullup', reps: 'pullup_reps', version: 'pullup_ver' },
  { key: 'pushup', reps: 'pushup_reps', version: 'pushup_ver' },
  { key: 'squats', reps: 'squat_reps', version: 'squat_ver' },
  { key: 'vups', reps: 'vup_reps', version: 'vup_ver' },
  { key: 'burpees', reps: 'burpee_reps', version: 'burpee_ver' },
]

function mapProfileRowToModel(row) {
  if (!row) return null
  return {
    name: row.name || '',
    sex: row.sex || '',
    dob: row.dob || '',
    email: '',
    updatedAt: row.updated_at || null,
  }
}

function mapTestRowToModel(row) {
  const result = {
    id: String(row.id),
    date: row.date,
    cooper: Number(row.cooper_reps) || 0,
    updatedAt: row.updated_at || null,
  }
  for (const { key, reps, version } of EXERCISE_COLS) {
    result[key] = { reps: Number(row[reps]) || 0, version: row[version] || 'c' }
  }
  return result
}

function mapTestModelToRow(userId, test) {
  const row = {
    user_id: userId,
    date: test.date,
    cooper_reps: Number(test.cooper) || 0,
  }
  for (const { key, reps, version } of EXERCISE_COLS) {
    row[reps] = Number(test[key]?.reps) || 0
    row[version] = test[key]?.version || 'c'
  }
  return row
}

export async function fetchRemoteProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return mapProfileRowToModel(data)
}

export async function upsertRemoteProfile(userId, profile) {
  const payload = {
    user_id: userId,
    name: profile.name,
    sex: profile.sex,
    dob: profile.dob,
    updated_at: new Date().toISOString(),
  }
  const { data, error } = await supabase
    .from('profiles')
    .upsert(payload, { onConflict: 'user_id' })
    .select('*')
    .single()
  if (error) throw error
  return mapProfileRowToModel(data)
}

export async function clearRemoteProfile(userId) {
  const { error } = await supabase.from('profiles').delete().eq('user_id', userId)
  if (error) throw error
}

export async function fetchRemoteTests(userId) {
  const { data, error } = await supabase
    .from('tests')
    .select('*')
    .eq('user_id', userId)
    .order('date', { ascending: true })
  if (error) throw error
  return (data || []).map(mapTestRowToModel)
}

export async function insertRemoteTest(userId, test) {
  const payload = mapTestModelToRow(userId, test)
  const { data, error } = await supabase.from('tests').insert(payload).select('*').single()
  if (error) throw error
  return mapTestRowToModel(data)
}

export async function upsertRemoteTestByDate(userId, test) {
  const payload = { ...mapTestModelToRow(userId, test), updated_at: new Date().toISOString() }
  const { data, error } = await supabase
    .from('tests')
    .upsert(payload, { onConflict: 'user_id,date' })
    .select('*')
    .single()
  if (error) throw error
  return mapTestRowToModel(data)
}

export async function updateRemoteTest(userId, testId, test) {
  const payload = { ...mapTestModelToRow(userId, test), updated_at: new Date().toISOString() }
  const { data, error } = await supabase
    .from('tests')
    .update(payload)
    .eq('user_id', userId)
    .eq('id', testId)
    .select('*')
    .single()
  if (error) throw error
  return mapTestRowToModel(data)
}

export async function deleteRemoteTest(userId, testId) {
  const { error } = await supabase.from('tests').delete().eq('user_id', userId).eq('id', testId)
  if (error) throw error
}
