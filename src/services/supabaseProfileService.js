import { supabase } from '@/utils/supabase.js'

function isMissingColumnError(error, columnName) {
  const message = String(error?.message || '').toLowerCase()
  return message.includes(`'${String(columnName).toLowerCase()}' column`)
}

function mapProfileRowToModel(row) {
  if (!row) return null
  return {
    name: row.name || '',
    sex: row.sex || row.gender || '',
    dob: row.dob || '',
    email: '',
    updatedAt: row.updated_at || null,
  }
}

function mapTestRowToModel(row) {
  return {
    id: String(row.id),
    date: row.date,
    pullup: { reps: Number(row.pullup_reps) || 0, version: row.pullup_ver || 'c' },
    pushup: { reps: Number(row.pushup_reps) || 0, version: row.pushup_ver || 'c' },
    squats: { reps: Number(row.squat_reps) || 0, version: row.squat_ver || 'c' },
    vups: { reps: Number(row.vup_reps) || 0, version: row.vup_ver || 'c' },
    burpees: { reps: Number(row.burpee_reps) || 0, version: row.burpee_ver || 'c' },
    cooper: Number(row.cooper_reps) || 0,
    updatedAt: row.updated_at || null,
  }
}

function mapTestModelToRow(userId, test) {
  return {
    user_id: userId,
    date: test.date,
    pullup_reps: Number(test.pullup?.reps) || 0,
    pullup_ver: test.pullup?.version || 'c',
    pushup_reps: Number(test.pushup?.reps) || 0,
    pushup_ver: test.pushup?.version || 'c',
    squat_reps: Number(test.squats?.reps) || 0,
    squat_ver: test.squats?.version || 'c',
    vup_reps: Number(test.vups?.reps) || 0,
    vup_ver: test.vups?.version || 'c',
    burpee_reps: Number(test.burpees?.reps) || 0,
    burpee_ver: test.burpees?.version || 'c',
    cooper_reps: Number(test.cooper) || 0,
  }
}

export async function fetchRemoteProfile(userId) {
  const { data, error } = await supabase.from('profiles').select('*').eq('user_id', userId).maybeSingle()
  if (error) throw error
  return mapProfileRowToModel(data)
}

export async function upsertRemoteProfile(userId, profile) {
  const now = new Date().toISOString()
  const attempts = [
    // Current schema
    { user_id: userId, name: profile.name, sex: profile.sex, dob: profile.dob, updated_at: now },
    // Backward compatibility: schemas using `gender` instead of `sex`
    { user_id: userId, name: profile.name, gender: profile.sex, dob: profile.dob, updated_at: now },
    // Backward compatibility: legacy schema without updated_at
    { user_id: userId, name: profile.name, sex: profile.sex, dob: profile.dob },
    // Backward compatibility: legacy schema with `gender` and no updated_at
    { user_id: userId, name: profile.name, gender: profile.sex, dob: profile.dob },
  ]

  let lastError = null
  for (const attempt of attempts) {
    const { data, error } = await supabase.from('profiles').upsert(attempt, { onConflict: 'user_id' }).select('*').single()
    if (!error) return mapProfileRowToModel(data)

    lastError = error
    const sexMissing = isMissingColumnError(error, 'sex')
    const updatedAtMissing = isMissingColumnError(error, 'updated_at')

    if (!sexMissing && !updatedAtMissing) {
      throw error
    }
  }

  throw lastError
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
  const basePayload = mapTestModelToRow(userId, test)
  const attempts = [{ ...basePayload, updated_at: new Date().toISOString() }, basePayload]

  let lastError = null
  for (const payload of attempts) {
    const { data, error } = await supabase
      .from('tests')
      .upsert(payload, { onConflict: 'user_id,date' })
      .select('*')
      .single()
    if (!error) return mapTestRowToModel(data)

    lastError = error
    if (!isMissingColumnError(error, 'updated_at')) {
      throw error
    }
  }

  throw lastError
}

export async function updateRemoteTest(userId, testId, test) {
  const basePayload = mapTestModelToRow(userId, test)
  const attempts = [{ ...basePayload, updated_at: new Date().toISOString() }, basePayload]

  let lastError = null
  for (const payload of attempts) {
    const { data, error } = await supabase
      .from('tests')
      .update(payload)
      .eq('user_id', userId)
      .eq('id', testId)
      .select('*')
      .single()
    if (!error) return mapTestRowToModel(data)

    lastError = error
    if (!isMissingColumnError(error, 'updated_at')) {
      throw error
    }
  }

  throw lastError
}

export async function deleteRemoteTest(userId, testId) {
  const { error } = await supabase.from('tests').delete().eq('user_id', userId).eq('id', testId)
  if (error) throw error
}
