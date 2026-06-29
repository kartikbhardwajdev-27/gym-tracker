import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from './supabase'
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts'
import { GLOSSARY } from './glossary'
import { bestE1RM, epley1RM, weeklyVolume, buildSuggestions, detectPRs } from './training'

const PROFILES = [{ id: 'me', label: 'Me' }, { id: 'ashwani', label: 'Ashwani' }]
const today = () => new Date().toISOString().slice(0, 10)
const daysAgo = n => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)

// ---------- Auth ----------
function Auth() {
  const [email, setEmail] = useState(''), [pw, setPw] = useState('')
  const [mode, setMode] = useState('signin'), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true); setMsg('')
    const { error } = mode === 'signin'
      ? await supabase.auth.signInWithPassword({ email, password: pw })
      : await supabase.auth.signUp({ email, password: pw })
    if (error) setMsg(error.message)
    else if (mode === 'signup') setMsg('Account created. You can sign in now.')
    setBusy(false)
  }
  return (
    <div className="min-h-full grid place-items-center p-6">
      <div className="w-full max-w-sm">
        <h1 className="font-display text-6xl tracking-wide text-lime leading-none">IRON<span className="text-white">LOG</span></h1>
        <p className="text-sub text-sm mt-1 mb-8">Your shared training log.</p>
        <div className="space-y-3">
          <input className="w-full bg-panel border border-line rounded-lg px-3 py-2.5 outline-none focus:border-lime"
            placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
          <input className="w-full bg-panel border border-line rounded-lg px-3 py-2.5 outline-none focus:border-lime"
            placeholder="Password" type="password" value={pw} onChange={e => setPw(e.target.value)} />
          <button disabled={busy} onClick={submit} className="w-full bg-lime text-ink font-semibold rounded-lg py-2.5 disabled:opacity-50">
            {mode === 'signin' ? 'Sign in' : 'Create account'}
          </button>
        </div>
        {msg && <p className="text-sm text-sub mt-3">{msg}</p>}
        <button onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')} className="text-sub text-sm mt-4 hover:text-white">
          {mode === 'signin' ? "Need an account? Create one" : 'Have an account? Sign in'}
        </button>
      </div>
    </div>
  )
}

const Card = ({ children, className = '' }) =>
  <div className={`bg-panel border border-line rounded-xl ${className}`}>{children}</div>

// ---------- Confetti ----------
function Confetti({ fire }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!fire) return
    const c = ref.current, ctx = c.getContext('2d')
    c.width = c.offsetWidth; c.height = c.offsetHeight
    const colors = ['#c6f752', '#ffffff', '#8a929b', '#5bd6c0']
    const parts = Array.from({ length: 90 }, () => ({
      x: c.width / 2, y: c.height / 3,
      vx: (Math.random() - 0.5) * 12, vy: Math.random() * -14 - 4,
      s: Math.random() * 5 + 3, c: colors[(Math.random() * colors.length) | 0],
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
    }))
    let frame = 0, raf
    const tick = () => {
      ctx.clearRect(0, 0, c.width, c.height)
      parts.forEach(p => {
        p.vy += 0.5; p.x += p.vx; p.y += p.vy; p.rot += p.vr
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot)
        ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); ctx.restore()
      })
      frame++
      if (frame < 120) raf = requestAnimationFrame(tick)
      else ctx.clearRect(0, 0, c.width, c.height)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [fire])
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-50 w-full h-full" />
}

// ---------- Animated journey graph (SVG self-draws) ----------
function JourneyGraph({ points, color = '#c6f752', label, unit }) {
  const ref = useRef(null)
  const W = 320, H = 160, pad = 24
  if (points.length < 2)
    return <p className="text-sub text-sm py-10 text-center">Log {label.toLowerCase()} twice to draw your journey.</p>

  const xs = points.map((_, i) => i)
  const ys = points.map(p => p.v)
  const minY = Math.min(...ys), maxY = Math.max(...ys), span = maxY - minY || 1
  const px = i => pad + (i / (xs.length - 1)) * (W - pad * 2)
  const py = v => H - pad - ((v - minY) / span) * (H - pad * 2)
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${px(i).toFixed(1)} ${py(p.v).toFixed(1)}`).join(' ')
  const last = points.at(-1)

  return (
    <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full">
      <defs>
        <linearGradient id="jg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L ${px(points.length - 1)} ${H - pad} L ${px(0)} ${H - pad} Z`} fill="url(#jg)" opacity="0.9" />
      <path d={d} fill="none" stroke={color} strokeWidth="2.5"
        strokeLinecap="round" strokeLinejoin="round"
        style={{ strokeDasharray: 1000, strokeDashoffset: 1000, animation: 'draw 1.6s ease forwards' }} />
      <circle cx={px(points.length - 1)} cy={py(last.v)} r="4" fill={color}
        style={{ opacity: 0, animation: 'pop 0.3s ease 1.5s forwards' }} />
      <text x={px(points.length - 1)} y={py(last.v) - 10} fill="#e8ebee" fontSize="11" textAnchor="end"
        style={{ opacity: 0, animation: 'pop 0.3s ease 1.6s forwards' }}>{last.v}{unit}</text>
      <style>{`@keyframes draw{to{stroke-dashoffset:0}}@keyframes pop{to{opacity:1}}`}</style>
    </svg>
  )
}

// ---------- Volume ring ----------
function VolumeRing({ volume, goal = 15000 }) {
  const pct = Math.min(volume / goal, 1)
  const R = 42, C = 2 * Math.PI * R
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 100 100" className="w-24 h-24 -rotate-90">
        <circle cx="50" cy="50" r={R} fill="none" stroke="#262b31" strokeWidth="8" />
        <circle cx="50" cy="50" r={R} fill="none" stroke="#c6f752" strokeWidth="8" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - pct)}
          style={{ transition: 'stroke-dashoffset 1.2s ease' }} />
      </svg>
      <div>
        <div className="font-display text-3xl">{(volume / 1000).toFixed(1)}<span className="text-sub text-base ml-1">t</span></div>
        <div className="text-sub text-xs">lifted this week</div>
      </div>
    </div>
  )
}

// ---------- Dashboard ----------
function Dashboard({ profile }) {
  const [metrics, setMetrics] = useState([])
  const [workoutCount, setWorkoutCount] = useState(0)
  const [suggestions, setSuggestions] = useState([])
  const [volume, setVolume] = useState(0)

  useEffect(() => {
    (async () => {
      const { data: m } = await supabase.from('body_metrics')
        .select('date,weight_kg').eq('profile', profile).order('date')
      setMetrics((m || []).filter(r => r.weight_kg != null).map(r => ({ date: r.date, v: Number(r.weight_kg) })))

      const { count } = await supabase.from('workouts')
        .select('id', { count: 'exact', head: true }).eq('profile', profile)
      setWorkoutCount(count || 0)

      const { data: ws } = await supabase.from('workouts')
        .select('id,date,workout_sets(weight_kg,reps,exercises(name))')
        .eq('profile', profile).order('date', { ascending: false }).limit(20)
      const workouts = (ws || []).map(w => ({
        date: w.date,
        sets: (w.workout_sets || []).map(s => ({
          exerciseName: s.exercises?.name || '—', weight_kg: s.weight_kg, reps: s.reps,
        })),
      }))
      setSuggestions(buildSuggestions(workouts))
      const recent = workouts.filter(w => w.date >= daysAgo(7)).flatMap(w => w.sets)
      setVolume(weeklyVolume(recent))
    })()
  }, [profile])

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4">
          <div className="text-sub text-xs uppercase tracking-wider">Workouts</div>
          <div className="font-display text-4xl mt-1">{workoutCount}</div>
        </Card>
        <Card className="p-4 flex items-center"><VolumeRing volume={volume} /></Card>
      </div>

      {suggestions.length > 0 && (
        <Card className="p-4">
          <div className="text-sub text-xs uppercase tracking-wider mb-3">Suggestions</div>
          <div className="space-y-2">
            {suggestions.map((s, i) => (
              <div key={i} className="flex gap-2 text-sm">
                <span className="text-lime">›</span><span>{s.text}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card className="p-4">
        <div className="text-sub text-xs uppercase tracking-wider mb-2">Your journey · weight</div>
        <JourneyGraph points={metrics} label="Weight" unit="kg" />
      </Card>
    </div>
  )
}

// ---------- Log Workout (Me / Ashwani tabs, like Chrome) ----------
function LogWorkout({ userId, onPR }) {
  const [exercises, setExercises] = useState([])
  // separate in-progress buffers per lifter — switching tabs never loses entries
  const [buffers, setBuffers] = useState({ me: [], ashwani: [] })
  const [active, setActive] = useState('me')
  const [saving, setSaving] = useState(false), [done, setDone] = useState(false)
  const [newEx, setNewEx] = useState('')

  const rows = buffers[active]

  const load = useCallback(async () => {
    const { data } = await supabase.from('exercises').select('*').order('name')
    setExercises(data || [])
  }, [])
  useEffect(() => { load() }, [load])

  const addExercise = async () => {
    if (!newEx.trim()) return
    const { data } = await supabase.from('exercises').insert({ name: newEx.trim(), user_id: userId }).select().single()
    setNewEx(''); if (data) setExercises(e => [...e, data].sort((a, b) => a.name.localeCompare(b.name)))
  }
  const setBuf = (lifter, fn) => setBuffers(b => ({ ...b, [lifter]: fn(b[lifter]) }))
  const addRow = () => setBuf(active, r => [...r, { exercise_id: exercises[0]?.id || '', reps: '', weight: '' }])
  const setRow = (i, k, v) => setBuf(active, r => r.map((row, j) => j === i ? { ...row, [k]: v } : row))
  const delRow = i => setBuf(active, r => r.filter((_, j) => j !== i))
  // copy the last set's exercise+weight to a fresh row — fast for straight sets
  const repeatLast = () => {
    const last = rows.at(-1)
    if (!last) return addRow()
    setBuf(active, r => [...r, { ...last }])
  }

  const totalPending = buffers.me.length + buffers.ashwani.length

  const save = async () => {
    if (!totalPending) return
    setSaving(true)
    const nameOf = id => exercises.find(e => e.id === id)?.name || '—'

    // existing bests for PR detection
    const { data: prior } = await supabase.from('workout_sets')
      .select('weight_kg,reps,exercises(name)').limit(2000)
    const existingBest = {}
    for (const s of prior || []) {
      const n = s.exercises?.name; if (!n) continue
      const e = epley1RM(s.weight_kg, s.reps)
      if (e && e > (existingBest[n] || 0)) existingBest[n] = e
    }

    const allNewSets = []
    // one workout per lifter who actually logged sets
    for (const lifter of ['me', 'ashwani']) {
      const buf = buffers[lifter].filter(r => r.exercise_id)
      if (!buf.length) continue
      const { data: w } = await supabase.from('workouts')
        .insert({ profile: lifter, user_id: userId, date: today() }).select().single()
      const perEx = {}
      const payload = buf.map(r => {
        perEx[r.exercise_id] = (perEx[r.exercise_id] || 0) + 1
        return {
          user_id: userId, workout_id: w.id, profile: lifter,
          exercise_id: r.exercise_id, set_number: perEx[r.exercise_id],
          reps: r.reps ? Number(r.reps) : null, weight_kg: r.weight ? Number(r.weight) : null,
        }
      })
      await supabase.from('workout_sets').insert(payload)
      payload.forEach(p => allNewSets.push({
        exerciseName: nameOf(p.exercise_id), weight_kg: p.weight_kg, reps: p.reps,
      }))
    }

    const prs = detectPRs(allNewSets, existingBest)
    setSaving(false); setDone(true); setBuffers({ me: [], ashwani: [] })
    if (prs.length) onPR(prs)
    setTimeout(() => setDone(false), 2500)
  }

  return (
    <div className="space-y-4">
      {/* Chrome-style lifter tabs */}
      <div className="flex gap-1">
        {PROFILES.map(p => {
          const n = buffers[p.id].length
          return (
            <button key={p.id} onClick={() => setActive(p.id)}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-t-lg border-b-2 text-sm font-medium transition
                ${active === p.id ? 'bg-panel border-lime text-white' : 'bg-ink border-line text-sub'}`}>
              {p.label}
              {n > 0 && <span className={`text-xs rounded-full px-1.5 ${active === p.id ? 'bg-lime text-ink' : 'bg-line text-sub'}`}>{n}</span>}
            </button>
          )
        })}
      </div>

      <Card className="p-4">
        <div className="flex gap-2">
          <input className="flex-1 bg-ink border border-line rounded-lg px-3 py-2 text-sm outline-none focus:border-lime"
            placeholder="Add an exercise to your library" value={newEx} onChange={e => setNewEx(e.target.value)} />
          <button onClick={addExercise} className="px-4 bg-line rounded-lg text-sm">Add</button>
        </div>
      </Card>

      <Card className="p-4 space-y-3">
        <div className="text-sub text-xs uppercase tracking-wider">
          Logging for {active === 'me' ? 'Me' : 'Ashwani'}
        </div>
        {rows.length === 0 && <p className="text-sub text-sm">No sets yet. Add one below.</p>}
        {rows.map((r, i) => (
          <div key={i} className="flex gap-2 items-center">
            <select value={r.exercise_id} onChange={e => setRow(i, 'exercise_id', e.target.value)}
              className="flex-1 bg-ink border border-line rounded-lg px-2 py-2 text-sm outline-none">
              {exercises.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
            <input className="w-16 bg-ink border border-line rounded-lg px-2 py-2 text-sm text-center" placeholder="reps"
              inputMode="numeric" value={r.reps} onChange={e => setRow(i, 'reps', e.target.value)} />
            <input className="w-20 bg-ink border border-line rounded-lg px-2 py-2 text-sm text-center" placeholder="kg"
              inputMode="decimal" value={r.weight} onChange={e => setRow(i, 'weight', e.target.value)} />
            <button onClick={() => delRow(i)} className="text-sub px-2">✕</button>
          </div>
        ))}
        <div className="flex gap-2">
          <button onClick={addRow} disabled={!exercises.length}
            className="flex-1 border border-line rounded-lg py-2 text-sm text-sub hover:text-white disabled:opacity-40">+ Add set</button>
          <button onClick={repeatLast} disabled={!rows.length}
            className="px-4 border border-line rounded-lg py-2 text-sm text-sub hover:text-white disabled:opacity-40">Repeat last</button>
        </div>
      </Card>

      <button onClick={save} disabled={saving || !totalPending}
        className="w-full bg-lime text-ink font-semibold rounded-lg py-3 disabled:opacity-50">
        {saving ? 'Saving…' : done ? 'Saved ✓' :
          totalPending === 0 ? 'Add a set to save' :
          buffers.me.length && buffers.ashwani.length
            ? `Save session (Me ${buffers.me.length} · Ashwani ${buffers.ashwani.length})`
            : `Save session (${totalPending} set${totalPending > 1 ? 's' : ''})`}
      </button>
    </div>
  )
}

// ---------- Body ----------
function Body({ profile, userId }) {
  const [weight, setWeight] = useState(''), [bf, setBf] = useState('')
  const [history, setHistory] = useState([]), [done, setDone] = useState(false)
  const load = useCallback(async () => {
    const { data } = await supabase.from('body_metrics')
      .select('*').eq('profile', profile).order('date', { ascending: false }).limit(30)
    setHistory(data || [])
  }, [profile])
  useEffect(() => { load() }, [load])
  const save = async () => {
    if (!weight && !bf) return
    await supabase.from('body_metrics').insert({
      profile, user_id: userId, date: today(),
      weight_kg: weight ? Number(weight) : null, body_fat_pct: bf ? Number(bf) : null,
    })
    setWeight(''); setBf(''); setDone(true); load(); setTimeout(() => setDone(false), 2000)
  }
  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3">
        <div className="flex gap-2">
          <input className="flex-1 bg-ink border border-line rounded-lg px-3 py-2.5 outline-none focus:border-lime"
            placeholder="Weight (kg)" inputMode="decimal" value={weight} onChange={e => setWeight(e.target.value)} />
          <input className="flex-1 bg-ink border border-line rounded-lg px-3 py-2.5 outline-none focus:border-lime"
            placeholder="Body fat % (optional)" inputMode="decimal" value={bf} onChange={e => setBf(e.target.value)} />
        </div>
        <button onClick={save} className="w-full bg-lime text-ink font-semibold rounded-lg py-2.5">
          {done ? 'Logged ✓' : 'Log for today'}</button>
      </Card>
      <Card className="p-4">
        <div className="text-sub text-xs uppercase tracking-wider mb-3">Recent entries</div>
        {history.length === 0 ? <p className="text-sub text-sm">Nothing logged yet.</p> :
          <div className="divide-y divide-line">
            {history.map(h => (
              <div key={h.id} className="flex justify-between py-2 text-sm">
                <span className="text-sub">{h.date}</span>
                <span>{h.weight_kg ?? '—'} kg{h.body_fat_pct != null && ` · ${h.body_fat_pct}%`}</span>
              </div>
            ))}
          </div>}
      </Card>
    </div>
  )
}

// ---------- History + per-exercise 1RM ----------
function History({ profile }) {
  const [items, setItems] = useState([])
  const [bests, setBests] = useState([])
  useEffect(() => {
    (async () => {
      const { data: ws } = await supabase.from('workouts')
        .select('id,date,workout_sets(reps,weight_kg,set_number,exercises(name))')
        .eq('profile', profile).order('date', { ascending: false }).limit(30)
      setItems(ws || [])
      const byEx = {}
      for (const w of ws || []) for (const s of w.workout_sets || []) {
        const n = s.exercises?.name; if (!n) continue
        ;(byEx[n] = byEx[n] || []).push(s)
      }
      setBests(Object.entries(byEx).map(([name, sets]) => ({ name, e1rm: bestE1RM(sets) }))
        .filter(b => b.e1rm).sort((a, b) => b.e1rm - a.e1rm))
    })()
  }, [profile])
  return (
    <div className="space-y-4">
      {bests.length > 0 && (
        <Card className="p-4">
          <div className="text-sub text-xs uppercase tracking-wider mb-2">Estimated 1RM (best)</div>
          <div className="space-y-1">
            {bests.map(b => (
              <div key={b.name} className="flex justify-between text-sm">
                <span>{b.name}</span><span className="text-lime font-medium">{b.e1rm} kg</span>
              </div>
            ))}
          </div>
        </Card>
      )}
      {items.length === 0 && <p className="text-sub text-sm">No workouts logged yet.</p>}
      {items.map(w => {
        const byEx = {}
        for (const s of w.workout_sets || []) { const n = s.exercises?.name || '—'; (byEx[n] = byEx[n] || []).push(s) }
        return (
          <Card key={w.id} className="p-4">
            <div className="text-sub text-xs uppercase tracking-wider mb-2">{w.date}</div>
            {Object.entries(byEx).map(([name, sets]) => (
              <div key={name} className="flex justify-between text-sm py-0.5">
                <span>{name}</span>
                <span className="text-sub">{sets.map(s => `${s.weight_kg ?? '—'}×${s.reps ?? '—'}`).join('  ')}</span>
              </div>
            ))}
          </Card>
        )
      })}
    </div>
  )
}

// ---------- Learn (glossary) ----------
function Learn() {
  const [q, setQ] = useState(''), [open, setOpen] = useState(null)
  const list = GLOSSARY.filter(g =>
    g.term.toLowerCase().includes(q.toLowerCase()) || g.tag.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="space-y-3">
      <input className="w-full bg-panel border border-line rounded-lg px-3 py-2.5 outline-none focus:border-lime"
        placeholder="Search techniques, principles…" value={q} onChange={e => setQ(e.target.value)} />
      {list.map(g => (
        <Card key={g.term} className="p-4 cursor-pointer" >
          <div onClick={() => setOpen(open === g.term ? null : g.term)} className="flex items-start justify-between">
            <div>
              <div className="font-medium">{g.term}</div>
              <div className="text-sub text-sm">{g.short}</div>
            </div>
            <span className="text-[10px] uppercase tracking-wider text-lime border border-line rounded px-2 py-0.5 ml-2 shrink-0">{g.tag}</span>
          </div>
          {open === g.term && <p className="text-sm text-sub mt-3 leading-relaxed border-t border-line pt-3">{g.long}</p>}
        </Card>
      ))}
      {list.length === 0 && <p className="text-sub text-sm">No matches.</p>}
    </div>
  )
}

// ---------- Shell ----------
const TABS = [
  { id: 'home', label: 'Home' }, { id: 'log', label: 'Log' },
  { id: 'body', label: 'Body' }, { id: 'history', label: 'History' }, { id: 'learn', label: 'Learn' },
]

export default function App() {
  const [session, setSession] = useState(null), [ready, setReady] = useState(false)
  const [profile, setProfile] = useState('me'), [tab, setTab] = useState('home')
  const [confetti, setConfetti] = useState(0), [prBanner, setPrBanner] = useState(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const handlePR = (prs) => {
    setConfetti(c => c + 1)
    setPrBanner(prs)
    setTimeout(() => setPrBanner(null), 4000)
  }

  if (!ready) return <div className="min-h-full grid place-items-center text-sub">Loading…</div>
  if (!session) return <Auth />
  const userId = session.user.id

  return (
    <div className="min-h-full max-w-md mx-auto flex flex-col">
      <Confetti fire={confetti} />
      {prBanner && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-lime text-ink rounded-xl px-4 py-3 shadow-lg max-w-xs">
          <div className="font-display text-2xl leading-none">NEW PR! 🔥</div>
          {prBanner.map(p => <div key={p.name} className="text-sm font-medium">{p.name} · est. {p.e1rm}kg 1RM</div>)}
        </div>
      )}
      <header className="flex items-center justify-between p-4">
        <h1 className="font-display text-3xl tracking-wide text-lime">IRON<span className="text-white">LOG</span></h1>
        <button onClick={() => supabase.auth.signOut()} className="text-sub text-sm">Sign out</button>
      </header>
      {tab !== 'log' && tab !== 'learn' && (
        <div className="px-4">
          <div className="flex bg-panel border border-line rounded-xl p-1">
            {PROFILES.map(p => (
              <button key={p.id} onClick={() => setProfile(p.id)}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${profile === p.id ? 'bg-lime text-ink' : 'text-sub'}`}>
                {p.label}</button>
            ))}
          </div>
        </div>
      )}
      <main className="flex-1 p-4">
        {tab === 'home' && <Dashboard profile={profile} key={'h' + profile} />}
        {tab === 'log' && <LogWorkout userId={userId} onPR={handlePR} />}
        {tab === 'body' && <Body profile={profile} userId={userId} key={'b' + profile} />}
        {tab === 'history' && <History profile={profile} key={'y' + profile} />}
        {tab === 'learn' && <Learn />}
      </main>
      <nav className="sticky bottom-0 bg-ink/95 backdrop-blur border-t border-line grid grid-cols-5">
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`py-3 text-xs ${tab === t.id ? 'text-lime' : 'text-sub'}`}>{t.label}</button>
        ))}
      </nav>
    </div>
  )
}
