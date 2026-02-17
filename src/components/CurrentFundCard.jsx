import { useMemo, useRef, useEffect } from 'react'
import './CurrentFundCard.css'

function CurrentFundCard({ fund, onLogUsage, canClose, isCloseable, onCloseFund, remainingBalance }) {
  // Calculate total usage and per-user breakdown
  const historyScrollRef = useRef(null)
  // Auto-scroll to top when history updates
  useEffect(() => {
    if (historyScrollRef.current) {
      historyScrollRef.current.scrollTop = 0
    }
  }, [fund.laundry_usage?.length])

  const calculations = useMemo(() => {
    if (!fund || !fund.laundry_usage) {
      return {
        totalUsed: 0,
        remaining: fund?.amount_added || 0,
        userBreakdown: [],
        history: []
      }
    }

    const WASHER_COST = 2
    const DRYER_COST = 2

    let totalUsed = 0
    const userTotals = {}

    // Calculate per-user totals
    fund.laundry_usage.forEach(usage => {
      const cost = (usage.washer_count * WASHER_COST) + (usage.dryer_count * DRYER_COST)
      totalUsed += cost

      const username = usage.profiles?.username || 'Unknown'
      if (!userTotals[username]) {
        userTotals[username] = {
          username,
          totalCost: 0,
          washerCount: 0,
          dryerCount: 0
        }
      }

      userTotals[username].totalCost += cost
      userTotals[username].washerCount += usage.washer_count
      userTotals[username].dryerCount += usage.dryer_count
    })

    // Convert to array and sort by total cost
    const userBreakdown = Object.values(userTotals).sort((a, b) => b.totalCost - a.totalCost)

    // Get all history sorted by date (newest first)
    const history = [...fund.laundry_usage]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))

    return {
      totalUsed,
      remaining: fund.amount_added - totalUsed,
      userBreakdown,
      history
    }
  }, [fund])

  if (!fund) return null

  const { totalUsed, remaining, userBreakdown, history } = calculations
  const percentUsed = (totalUsed / fund.amount_added) * 100

  return (
    <div className="current-fund-card">
      {/* Header */}
      <div className="fund-header">
        <h3>💵 Current Fund</h3>
        <span className="fund-amount">${fund.amount_added}</span>
      </div>

      {/* Added by info */}
      <p className="fund-meta">
        Added by <strong>{fund.profiles?.username}</strong> on{' '}
        {new Date(fund.created_at).toLocaleDateString()}
      </p>

      {/* Balance Display */}
      <div className="balance-section">
        <div className="balance-bar-container">
          <div 
            className="balance-bar-used" 
            style={{ width: `${percentUsed}%` }}
          />
        </div>
        <div className="balance-info">
          <div className="balance-item">
            <span className="label">Used</span>
            <span className="value">${totalUsed.toFixed(2)}</span>
          </div>
          <div className="balance-item highlight">
            <span className="label">Remaining</span>
            <span className="value remaining">${remaining.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Per-User Breakdown */}
      {userBreakdown.length > 0 && (
        <div className="user-breakdown">
          <h4>Usage by Person</h4>
          {userBreakdown.map(user => (
            <div key={user.username} className="user-row">
              <span className="username">{user.username}</span>
              <span className="usage-details">
                {user.washerCount}W + {user.dryerCount}D = ${user.totalCost}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Complete History with Scroll */}
      {history.length > 0 && (
        <div className="history-section">
          <h4>Complete History ({history.length} entries)</h4>
          <div className="history-scroll" ref={historyScrollRef}>
            {history.map((entry, idx) => (
              <div key={idx} className="history-row">
                <span className="history-user">
                  {entry.profiles?.username || 'Unknown'}
                </span>
                <span className="history-details">
                  {entry.washer_count}W + {entry.dryer_count}D
                </span>
                <span className="history-time">
                  {new Date(entry.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric'
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    
      {/* Action Buttons */}
      <div className="card-actions">
        <button 
          onClick={onLogUsage}
          disabled={remaining <= 0}  
          className={remaining <= 0 ? 'log-usage-btn disabled' : 'log-usage-btn'}  
        >
          {remaining > 0 ? '+ Log Usage' : 'Fund Depleted'} 
        </button>

        {canClose && (
          <button 
            onClick={onCloseFund}
            disabled={!isCloseable}
            className={!isCloseable ? 'close-fund-btn disabled' : 'close-fund-btn'}
            title={!isCloseable ? 'Fund must be fully depleted ($0 remaining) to close' : 'Close this fund'}
          >
            Close Fund
          </button>
        )}
      </div>
    </div>
  )
}

export default CurrentFundCard