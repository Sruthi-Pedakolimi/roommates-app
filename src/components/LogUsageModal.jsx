import { useState } from 'react'
import { supabase } from '../supabaseClient'
import './LogUsageModal.css'

function LogUsageModal({ fundId, user, onClose, onSuccess, remainingBalance }) {
  const [washerCount, setWasherCount] = useState(0)
  const [dryerCount, setDryerCount] = useState(0)
  const [loading, setLoading] = useState(false)

  const WASHER_COST = 2
  const DRYER_COST = 2

  const totalCost = (washerCount * WASHER_COST) + (dryerCount * DRYER_COST)
  const wouldExceedBalance = totalCost > remainingBalance

  const handleSubmit = async () => {
     if (!user) {
      alert('User not authenticated!')
      return
    }
    
    if (washerCount === 0 && dryerCount === 0) {
      alert('Please enter at least 1 washer or dryer')
      return
    }

    if(wouldExceedBalance){
      alert(`Cannot log usage. Total Cost ($${totalCost}) exceeds the remaining balance`)
      return 
    }

    setLoading(true)

    const { data, error } = await supabase
      .from('laundry_usage')
      .insert([
        {
          fund_id: fundId,
          user_id: user.id,
          washer_count: washerCount,
          dryer_count: dryerCount,
        },
      ])
      .select()

    console.log('Usage logged:', { data, error })

    if (error) {
      alert('Error: ' + error.message)
      setLoading(false)
    } else {
      alert('Usage logged successfully!')
      onSuccess() // Refresh the fund data
      onClose()
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <h3>Log Laundry Usage</h3>

        <div className="usage-inputs">
          <div className="input-group">
            <label>Washers Used</label>
            <div className="counter">
              <button  onClick={() => setWasherCount(Math.max(0, washerCount - 1))}>
                -
              </button>
              <span>{washerCount}</span>
              <button onClick={() => setWasherCount(washerCount + 1)}>
                +
              </button>
            </div>
            <span className="cost">${washerCount * WASHER_COST}</span>
          </div>

          <div className="input-group">
            <label>Dryers Used</label>
            <div className="counter">
              <button onClick={() => setDryerCount(Math.max(0, dryerCount - 1))}>
                -
              </button>
              <span>{dryerCount}</span>
              <button onClick={() => setDryerCount(dryerCount + 1)}>
                +
              </button>
            </div>
            <span className="cost">${dryerCount * DRYER_COST}</span>
          </div>
        </div>

        <div className="total-cost">
          <strong>Total Cost:</strong> ${totalCost}
        </div>
        {wouldExceedBalance && (
          <div className="balance-warning">
              ⚠️ Total cost exceeds remaining balance (${remainingBalance.toFixed(2)})
          </div>
        )}

        <div className="modal-actions">
          <button 
            onClick={handleSubmit} 
            disabled={loading}
            className="submit-btn"
          >
            {loading ? 'Logging...' : 'Log Usage'}
          </button>
          <button onClick={onClose} className="cancel-btn">
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

export default LogUsageModal