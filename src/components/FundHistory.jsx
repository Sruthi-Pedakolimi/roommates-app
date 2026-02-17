import { useState, useMemo } from 'react'
import './FundHistory.css'

function FundHistory({ funds }) {
  const [isOpen, setIsOpen] = useState(false)
  const [expandedId, setExpandedId] = useState(null)

  const WASHER_COST = 2
  const DRYER_COST = 2

  // All closed funds, newest first
  const recentFunds = useMemo(() => {
    return [...funds].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  }, [funds])

  const calcFundStats = (fund) => {
    const usage = fund.laundry_usage || []
    let totalUsed = 0
    const userTotals = {}

    usage.forEach(u => {
      const cost = (u.washer_count * WASHER_COST) + (u.dryer_count * DRYER_COST)
      totalUsed += cost

      const name = u.profiles?.username || 'Unknown'
      if (!userTotals[name]) {
        userTotals[name] = { username: name, totalCost: 0, washerCount: 0, dryerCount: 0 }
      }
      userTotals[name].totalCost += cost
      userTotals[name].washerCount += u.washer_count
      userTotals[name].dryerCount += u.dryer_count
    })

    const userBreakdown = Object.values(userTotals).sort((a, b) => b.totalCost - a.totalCost)
    const history = [...usage].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))

    return { totalUsed, userBreakdown, history }
  }

  const formatDate = (dateStr) =>
    new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

  const formatShortDate = (dateStr) =>
    new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

  const toggleAccordion = (id) => {
    setExpandedId(prev => prev === id ? null : id)
  }

  if (recentFunds.length === 0) return null

  return (
    <>
      {/* Trigger Button */}
      <button className="history-trigger-btn" onClick={() => setIsOpen(true)}>
        📋 View Fund History
        <span className="history-count-badge">{recentFunds.length}</span>
      </button>

      {/* Bottom Sheet Overlay */}
      {isOpen && (
        <div className="history-overlay" onClick={() => setIsOpen(false)}>
          <div className="history-sheet" onClick={e => e.stopPropagation()}>

            {/* Sheet Handle + Header */}
            <div className="sheet-handle" />
            <div className="sheet-header">
              <div>
                <h3>📋 Fund History</h3>
                <p className="sheet-subtitle">
                  {recentFunds.length} closed fund{recentFunds.length !== 1 ? 's' : ''} · all time
                </p>
              </div>
              <button className="close-sheet-btn" onClick={() => setIsOpen(false)}>✕</button>
            </div>

            {/* Scrollable List */}
            <div className="sheet-scroll">
              {recentFunds.map(fund => {
                const { totalUsed, userBreakdown, history } = calcFundStats(fund)
                const isExpanded = expandedId === fund.id

                return (
                  <div key={fund.id} className={`fund-accordion ${isExpanded ? 'open' : ''}`}>

                    {/* Accordion Header */}
                    <div className="accordion-header" onClick={() => toggleAccordion(fund.id)}>
                      <div className="accordion-left">
                        <span className="accordion-amount">${fund.amount_added}</span>
                        <span className="accordion-meta">
                          Added by {fund.profiles?.username || 'Unknown'} · {formatShortDate(fund.created_at)}
                        </span>
                      </div>
                      <div className="accordion-right">
                        <span className="closed-badge">
                          Closed {formatShortDate(fund.closed_at || fund.updated_at)}
                        </span>
                        <span className={`chevron ${isExpanded ? 'rotated' : ''}`}>▼</span>
                      </div>
                    </div>

                    {/* Accordion Body */}
                    {isExpanded && (
                      <div className="accordion-body">

                        {/* Overview */}
                        <p className="section-label">Overview</p>
                        <div className="detail-row">
                          <span>Total Fund</span>
                          <strong>${fund.amount_added.toFixed(2)}</strong>
                        </div>
                        <div className="detail-row">
                          <span>Total Used</span>
                          <strong>${totalUsed.toFixed(2)}</strong>
                        </div>
                        <div className="detail-row">
                          <span>Opened</span>
                          <strong>{formatDate(fund.created_at)}</strong>
                        </div>
                        <div className="detail-row">
                          <span>Closed</span>
                          <strong>{formatDate(fund.closed_at || fund.updated_at)}</strong>
                        </div>

                        {/* Per-user breakdown */}
                        {userBreakdown.length > 0 && (
                          <>
                            <p className="section-label">Usage by Person</p>
                            {userBreakdown.map(user => (
                              <div key={user.username} className="usage-row">
                                <span className="usage-name">{user.username}</span>
                                <span className="usage-detail">{user.washerCount}W + {user.dryerCount}D</span>
                                <span className="usage-cost">${user.totalCost}</span>
                              </div>
                            ))}
                          </>
                        )}

                        {/* Full history */}
                        {history.length > 0 && (
                          <>
                            <p className="section-label">Full History ({history.length} entries)</p>
                            <div className="history-mini-scroll">
                              {history.map((entry, idx) => (
                                <div key={idx} className="history-mini-row">
                                  <span>{entry.profiles?.username || 'Unknown'}</span>
                                  <span>{entry.washer_count}W + {entry.dryer_count}D</span>
                                  <span>{formatShortDate(entry.created_at)}</span>
                                </div>
                              ))}
                            </div>
                          </>
                        )}

                        {history.length === 0 && (
                          <p className="no-usage-text">No usage logged for this fund.</p>
                        )}

                      </div>
                    )}
                  </div>
                )
              })}
            </div>

          </div>
        </div>
      )}
    </>
  )
}

export default FundHistory