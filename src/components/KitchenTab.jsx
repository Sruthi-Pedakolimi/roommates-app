import { useState, useEffect, useMemo } from 'react'
import { supabase } from '../supabaseClient'
import './KitchenTab.css'

// Week epoch – all weeks are calculated from this Monday
const EPOCH = new Date('2025-02-03T00:00:00.000Z')

const TASKS = [
  'Clean Sink',
  'Sweep Floor',
  'Mop Floor',
  'Clean Stove Plates',
  'Clean Platforms',
]

function getWeekStart(date = new Date()) {
  const msPerWeek = 7 * 24 * 60 * 60 * 1000
  const weekIndex = Math.floor((date - EPOCH) / msPerWeek)
  const weekStart = new Date(EPOCH.getTime() + weekIndex * msPerWeek)
  return weekStart
}

function getWeekStartStr(date = new Date()) {
  const ws = getWeekStart(date)
  return ws.toISOString().split('T')[0]
}

// Returns the due date: Monday of that week (same as week start since EPOCH is a Monday)
function getDueDate(weekStartStr) {
  return new Date(weekStartStr + 'T00:00:00.000Z')
}

function formatDueDate(weekStartStr) {
  const due = getDueDate(weekStartStr)
  const opts = { weekday: 'long', month: 'short', day: 'numeric' }
  return due.toLocaleDateString('en-US', opts)
}

function formatShortDate(weekStartStr) {
  const due = getDueDate(weekStartStr)
  const opts = { month: 'short', day: 'numeric' }
  return due.toLocaleDateString('en-US', opts)
}

function KitchenTab({ user }) {
  const [logs, setLogs] = useState([])
  const [reminder, setReminder] = useState(null)
  const [userProfile, setUserProfile] = useState(null)
  const [allProfiles, setAllProfiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [marking, setMarking] = useState(false)
  const [showReminderModal, setShowReminderModal] = useState(false)
  const [reminderDays, setReminderDays] = useState(3)

  // Local checkbox state — resets on reload, purely for UX
  const [checkedTasks, setCheckedTasks] = useState({})

  const currentWeekStr = getWeekStartStr()

  const msPerWeek = 7 * 24 * 60 * 60 * 1000
  const currentWeekIndex = Math.floor((new Date() - EPOCH) / msPerWeek)
  const assignedRotationOrder = ((currentWeekIndex % 3) + 3) % 3

  const assignedUsername = allProfiles.find(p => p.rotation_order === assignedRotationOrder)?.username || '...'
  const isMyWeek = userProfile?.rotation_order === assignedRotationOrder

  // Check if current week is overdue (past due date and not done)
  const isOverdue = useMemo(() => {
    const due = getDueDate(currentWeekStr)
    const now = new Date()
    return now > new Date(due.getTime() + 7 * 24 * 60 * 60 * 1000)
  }, [currentWeekStr])

  useEffect(() => {
    if (user) fetchData()
  }, [user])

  const fetchData = async () => {
    setLoading(true)

    const threeWeeksAgo = new Date()
    threeWeeksAgo.setDate(threeWeeksAgo.getDate() - 21)
    const threeWeeksAgoStr = threeWeeksAgo.toISOString().split('T')[0]

    const [logsRes, reminderRes, userProfileRes, allProfilesRes] = await Promise.all([
      supabase
        .from('kitchen_logs')
        .select(`id, week_start, done_by, done_at, profiles:done_by(username)`)
        .gte('week_start', threeWeeksAgoStr)
        .order('week_start', { ascending: false }),
      supabase
        .from('kitchen_reminders')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle(),
      supabase
        .from('profiles')
        .select('id, username, rotation_order')
        .eq('id', user.id)
        .single(),
      supabase
        .from('profiles')
        .select('id, username, rotation_order')
        .order('rotation_order', { ascending: true })
    ])

    if (logsRes.error) console.error('Logs error:', logsRes.error)
    else setLogs(logsRes.data || [])

    if (reminderRes.error) console.error('Reminder error:', reminderRes.error)
    else {
      setReminder(reminderRes.data)
      if (reminderRes.data) setReminderDays(reminderRes.data.days_before)
    }

    if (userProfileRes.error) console.error('Profile error:', userProfileRes.error)
    else setUserProfile(userProfileRes.data)

    if (allProfilesRes.error) console.error('All profiles error:', allProfilesRes.error)
    else setAllProfiles(allProfilesRes.data || [])

    setLoading(false)
  }

  const toggleTask = (task) => {
    setCheckedTasks(prev => ({ ...prev, [task]: !prev[task] }))
  }

  const checkedCount = TASKS.filter(t => checkedTasks[t]).length
  const allChecked = checkedCount === TASKS.length
  const progressPct = Math.round((checkedCount / TASKS.length) * 100)

  const markDone = async () => {
    if (!isMyWeek) {
      alert("It's not your week!")
      return
    }
    if (!allChecked) {
      alert('Please check off all tasks first!')
      return
    }

    setMarking(true)
    const { error } = await supabase
      .from('kitchen_logs')
      .insert([{ week_start: currentWeekStr, done_by: user.id }])
      .select()

    if (error) {
      console.error('Mark done error:', error)
      alert('Error: ' + error.message)
    } else {
      await fetchData()
      setCheckedTasks({})
    }
    setMarking(false)
  }

  const saveReminder = async () => {
    const { error } = await supabase
      .from('kitchen_reminders')
      .upsert({ user_id: user.id, days_before: reminderDays }, { onConflict: 'user_id' })

    if (error) {
      alert('Error saving reminder: ' + error.message)
    } else {
      setShowReminderModal(false)
      await fetchData()
    }
  }

  const removeReminder = async () => {
    const { error } = await supabase
      .from('kitchen_reminders')
      .delete()
      .eq('user_id', user.id)

    if (error) {
      alert('Error removing reminder: ' + error.message)
    } else {
      setReminder(null)
      setShowReminderModal(false)
    }
  }

  const currentWeekLog = useMemo(() =>
    logs.find(l => l.week_start === currentWeekStr)
  , [logs, currentWeekStr])

  const pastLogs = useMemo(() =>
    logs.filter(l => l.week_start !== currentWeekStr)
  , [logs, currentWeekStr])

  // Build last 3 past weeks
  const pastWeeks = useMemo(() => {
    const weeks = []
    for (let i = 1; i <= 3; i++) {
      const d = new Date()
      d.setDate(d.getDate() - i * 7)
      const ws = getWeekStartStr(d)
      const weekIdx = Math.floor((d - EPOCH) / msPerWeek)
      const rotOrder = ((weekIdx % 3) + 3) % 3
      const assignedName = allProfiles.find(p => p.rotation_order === rotOrder)?.username || '...'
      const log = pastLogs.find(l => l.week_start === ws)
      weeks.push({
        weekStart: ws,
        assigned: assignedName,
        log: log || null,
        missed: !log
      })
    }
    return weeks
  }, [pastLogs, allProfiles])

  // Reminder banner logic
  const showReminderBanner = useMemo(() => {
    if (!reminder || currentWeekLog) return false
    const weekStart = new Date(currentWeekStr + 'T00:00:00.000Z')
    const reminderDate = new Date(weekStart.getTime() - reminder.days_before * 24 * 60 * 60 * 1000)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    return today >= reminderDate
  }, [reminder, currentWeekStr, currentWeekLog])

  if (loading) return <div className="kitchen-loading">Loading...</div>

  return (
    <div className="kitchen-tab">

      {/* Reminder Banner */}
      {showReminderBanner && isMyWeek && (
        <div className="reminder-banner">
          🔔 Reminder: It's your week to clean the kitchen!
          <span className="reminder-week">Due {formatDueDate(currentWeekStr)}</span>
        </div>
      )}

      {/* This Week Card */}
      <div className="kitchen-card">
        <div className="kitchen-card-header">
          <div>
            <h3>🍳 Kitchen Cleaning</h3>
            <p className={`due-date ${isOverdue && !currentWeekLog ? 'overdue' : ''}`}>
              {currentWeekLog
                ? `Done ✓`
                : isOverdue
                  ? `Overdue — was due ${formatDueDate(currentWeekStr)}`
                  : `Due ${formatDueDate(currentWeekStr)}`
              }
            </p>
          </div>
          <div className="card-header-right">
            <div className="assigned-badge">
              {assignedUsername}'s week
            </div>
            {/* Settings icon for reminder */}
            <button
              className="settings-btn"
              onClick={() => setShowReminderModal(true)}
              title="Reminder settings"
              aria-label="Reminder settings"
            >
              ⚙️
            </button>
          </div>
        </div>

        {/* Progress bar — only show when it's my week and not done */}
        {isMyWeek && !currentWeekLog && (
          <div className="progress-container">
            <div className="progress-bar-track">
              <div
                className="progress-bar-fill"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="progress-label">
              {checkedCount}/{TASKS.length} done
            </span>
          </div>
        )}

        {/* Tasks checklist */}
        <div className="tasks-list">
          {TASKS.map(task => {
            const checked = currentWeekLog ? true : !!checkedTasks[task]
            const interactive = isMyWeek && !currentWeekLog
            return (
              <div
                key={task}
                className={`task-item ${checked ? 'done' : ''} ${interactive ? 'interactive' : ''}`}
                onClick={() => interactive && toggleTask(task)}
              >
                <span className="task-check">
                  {checked ? '✓' : '○'}
                </span>
                <span className="task-label">{task}</span>
              </div>
            )
          })}
        </div>

        {/* Status / Action */}
        {currentWeekLog ? (
          <div className="done-status">
            ✅ Done by <strong>{currentWeekLog.profiles?.username}</strong> on{' '}
            {new Date(currentWeekLog.done_at).toLocaleDateString('en-US', {
              month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
            })}
          </div>
        ) : isMyWeek ? (
          <>
            {!allChecked && checkedCount > 0 && (
              <p className="tasks-hint">Check off all tasks to mark as done</p>
            )}
            {checkedCount === 0 && (
              <p className="tasks-hint">Tap tasks above to check them off</p>
            )}
            <button
              className="mark-done-btn"
              onClick={markDone}
              disabled={marking || !allChecked}
            >
              {marking ? 'Saving...' : '✓ Mark as Done'}
            </button>
          </>
        ) : (
          <div className="waiting-status">
            ⏳ Waiting for {assignedUsername} to mark it done
          </div>
        )}
      </div>

      {/* Past 3 Weeks History */}
      <div className="history-card">
        <h4>Last 3 Weeks</h4>
        {pastWeeks.map(week => (
          <div key={week.weekStart} className="history-week-row">
            <div className="history-week-left">
              <span className={`status-dot ${week.missed ? 'dot-missed' : 'dot-done'}`} />
              <div>
                <p className="history-week-range">{formatShortDate(week.weekStart)}</p>
                <p className="history-week-assigned">{week.assigned}'s week</p>
              </div>
            </div>
            <div className="history-week-right">
              {week.log ? (
                <span className="history-done-by">
                  ✓ {week.log.profiles?.username}
                </span>
              ) : (
                <span className="history-missed">Missed</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Reminder Modal */}
      {showReminderModal && (
        <div className="modal-overlay" onClick={() => setShowReminderModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h3>🔔 My Reminder</h3>
            <p className="modal-subtitle">Get a reminder before your week starts</p>

            <div className="days-selector">
              {[1, 2, 3, 4, 5].map(d => (
                <button
                  key={d}
                  className={`day-btn ${reminderDays === d ? 'selected' : ''}`}
                  onClick={() => setReminderDays(d)}
                >
                  {d}d
                </button>
              ))}
            </div>
            <p className="days-label">
              Remind me <strong>{reminderDays} day{reminderDays !== 1 ? 's' : ''}</strong> before my week starts
            </p>

            <div className="modal-actions">
              <button className="submit-btn" onClick={saveReminder}>Save</button>
              <button className="cancel-btn" onClick={() => setShowReminderModal(false)}>Cancel</button>
            </div>

            {reminder && (
              <button className="remove-reminder-btn" onClick={removeReminder}>
                Remove Reminder
              </button>
            )}
          </div>
        </div>
      )}

    </div>
  )
}

export default KitchenTab