// Estimated one-rep max (Epley formula). reps>0, weight in kg.
export const epley1RM = (weight, reps) =>
  reps > 0 && weight > 0 ? +(weight * (1 + reps / 30)).toFixed(1) : null

// Best estimated 1RM across a list of {weight_kg, reps} sets.
export const bestE1RM = (sets) =>
  sets.reduce((m, s) => {
    const e = epley1RM(s.weight_kg, s.reps)
    return e && e > m ? e : m
  }, 0) || null

// Weekly volume = sum(weight * reps) for sets in the last 7 days.
export const weeklyVolume = (sets) =>
  sets.reduce((sum, s) => sum + (Number(s.weight_kg) || 0) * (Number(s.reps) || 0), 0)

// Data-driven training suggestions from logged workouts.
// Input: array of workouts, each with date + sets[{exercise_id, exerciseName, weight_kg, reps}].
export function buildSuggestions(workouts) {
  const out = []
  if (!workouts.length) {
    out.push({ kind: 'start', text: 'Log your first workout to unlock personalised suggestions.' })
    return out
  }

  // Days since last workout
  const lastDate = workouts[0].date
  const daysSince = Math.floor((Date.now() - new Date(lastDate)) / 86400000)
  if (daysSince >= 4)
    out.push({ kind: 'rest', text: `It's been ${daysSince} days since your last session. Time to get back in.` })

  // Per-exercise top weight over recent sessions → progressive overload nudge
  const byEx = {}
  for (const w of workouts) {
    for (const s of w.sets) {
      if (!s.weight_kg) continue
      const key = s.exerciseName
      ;(byEx[key] = byEx[key] || []).push({ date: w.date, weight: Number(s.weight_kg), reps: Number(s.reps) })
    }
  }
  Object.entries(byEx).forEach(([name, sets]) => {
    // top weight per date
    const topByDate = {}
    sets.forEach(s => { topByDate[s.date] = Math.max(topByDate[s.date] || 0, s.weight) })
    const dates = Object.keys(topByDate).sort().reverse()
    if (dates.length >= 2) {
      const recent = topByDate[dates[0]]
      const prev = topByDate[dates[1]]
      if (recent === prev) {
        const next = +(recent + (recent >= 40 ? 2.5 : 1.25)).toFixed(2)
        out.push({ kind: 'overload', text: `You've held ${recent}kg on ${name} for two sessions — try ${next}kg next time.` })
      }
    }
  })

  return out.slice(0, 4)
}

// Detect if the just-saved workout set a PR for any exercise.
// existingBest: { [exerciseName]: bestE1RM before this workout }
// newSets: array of {exerciseName, weight_kg, reps}
export function detectPRs(newSets, existingBest) {
  const prs = []
  const seen = {}
  for (const s of newSets) {
    const e = epley1RM(s.weight_kg, s.reps)
    if (!e) continue
    const prior = existingBest[s.exerciseName] || 0
    if (e > prior && (!seen[s.exerciseName] || e > seen[s.exerciseName])) {
      seen[s.exerciseName] = e
    }
  }
  for (const [name, e] of Object.entries(seen)) {
    if (e > (existingBest[name] || 0)) prs.push({ name, e1rm: e })
  }
  return prs
}
