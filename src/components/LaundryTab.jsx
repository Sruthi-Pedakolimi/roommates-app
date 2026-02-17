import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import CurrentFundCard from './CurrentFundCard'
import FundHistory from './FundHistory'
import LogUsageModal from './LogUsageModal'
import './LaundryTab.css'

function LaundryTab({ user }) {
  const [activeFunds, setActiveFunds] = useState([])
  const [closedFunds, setClosedFunds] = useState([])
  const [showUsageModal, setShowUsageModal] = useState(false)
  const [showAddFundModal, setShowAddFundModal] = useState(false)
  const [newFundAmount, setNewFundAmount] = useState('')
  const [selectedFundId, setSelectedFundId] = useState(null) // ✅ ADDED THIS

  useEffect(() => {
    console.log("User: ", user)
    fetchFunds()
  }, [])

  const fetchFunds = async () => {
    console.log('🔍 Fetching all funds...')
    const { data, error } = await supabase
      .from('laundry_funds')
      .select(`
        id,
        amount_added,
        added_by,
        created_at,
        is_closed,
        profiles:added_by(username),
        laundry_usage(
          washer_count,
          dryer_count,
          created_at,
          profiles:user_id(username)
        )
      `)
      .order('created_at', { ascending: false })
    console.log('📦 Fetched data:', data)
    console.log('❌ Error:', error)
    if (error) {
      console.error(error)
    } else {
      const active = data.filter(f => !f.is_closed)
      const closed = data.filter(f => f.is_closed)
      console.log('✨ Active fund found:', active)
      console.log('📚 Closed funds:', closed)
    
      setActiveFunds(active)
      setClosedFunds(closed)
    }
  }
  const addFund = async () => {
    if (!newFundAmount) {
        alert('Enter amount')
        return
    }

    console.log('🔑 Current user:', user)
    console.log('📊 Amount to add:', newFundAmount)

    const { data, error } = await supabase
        .from('laundry_funds')
        .insert([
        {
            added_by: user.id,
            amount_added: parseInt(newFundAmount),
        },
        ])
        .select()

    console.log('✅ Insert response data:', data)
    console.log('❌ Insert error:', error)

    if (error) {
        console.error('Full error object:', error)
        alert('Error: ' + error.message)
    } else {
        alert('Fund added successfully!')
        setNewFundAmount('')
        setShowAddFundModal(false)
        await fetchFunds()
    }
  }

  // ✅ ADDED THIS FUNCTION
  const closeFund = async (fundId) => {
    const confirmed = window.confirm('Are you sure you want to close this fund?')
    if (!confirmed) return

    const { error } = await supabase
      .from('laundry_funds')
      .update({ is_closed: true })
      .eq('id', fundId)

    if (error) {
      console.error('Error closing fund:', error)
      alert('Error closing fund: ' + error.message)
    } else {
      alert('Fund closed successfully!')
      await fetchFunds()
    }
  }

  return (
    <div className="laundry-tab">
      {/* Warning banner if multiple active funds */}
      {activeFunds.length > 1 && (
        <div className="warning-banner">
          ⚠️ Multiple active funds detected. You can log usage to any fund with remaining balance.
        </div>
      )}

      {/* Render all active funds */}
      {activeFunds.length > 0 ? (
        activeFunds.map(fund => {
          // Calculate remaining balance for this fund
          const WASHER_COST = 2
          const DRYER_COST = 2
          const totalUsed = (fund.laundry_usage || []).reduce((sum, usage) => {
            return sum + (usage.washer_count * WASHER_COST) + (usage.dryer_count * DRYER_COST)
          }, 0)
          const remaining = fund.amount_added - totalUsed

          return (
            <CurrentFundCard
              key={fund.id}
              fund={fund}
              onLogUsage={() => {
                setSelectedFundId(fund.id)
                setShowUsageModal(true)
              }}
              canClose={fund.added_by === user.id}
              isCloseable={remaining === 0}
              onCloseFund={() => closeFund(fund.id)}
              remainingBalance={remaining}
            />
          )
        })
      ) : (
        <div className="no-active-fund">
          <p>No active fund. Start a new one!</p>
          <button onClick={() => setShowAddFundModal(true)}>
            + Add New Fund
          </button>
        </div>
      )}
      {/* ✅ ADD THIS SECTION - New Fund Button (shows even when funds exist) */}
      {activeFunds.length > 0 && (
        <button 
          className="add-fund-button" 
          onClick={() => setShowAddFundModal(true)}
        >
          + Add New Fund
        </button>
      )}
      {/* Usage Modal */}
      {showUsageModal && (
        <LogUsageModal
          fundId={selectedFundId}
          user={user}
          onClose={() => {
            setShowUsageModal(false)
            setSelectedFundId(null)
          }}
          onSuccess={fetchFunds}
          remainingBalance={
            activeFunds.find(f => f.id === selectedFundId)
              ? (() => {
                  const fund = activeFunds.find(f => f.id === selectedFundId)
                  const WASHER_COST = 2
                  const DRYER_COST = 2
                  const totalUsed = (fund.laundry_usage || []).reduce((sum, usage) => {
                    return sum + (usage.washer_count * WASHER_COST) + (usage.dryer_count * DRYER_COST)
                  }, 0)
                  return fund.amount_added - totalUsed
                })()
              : 0
          }
        />
      )}

      {/* Add Fund Modal */}
      {showAddFundModal && (
        <div className="modal-overlay" onClick={() => setShowAddFundModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Add New Laundry Fund</h3>
            <input
              type="number"
              placeholder="Amount ($)"
              value={newFundAmount}
              onChange={(e) => setNewFundAmount(e.target.value)}
            />
            <div className="modal-actions">
              <button onClick={addFund}>Add Fund</button>
              <button onClick={() => setShowAddFundModal(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Fund History  */}
      {closedFunds.length > 0 && (
        <FundHistory funds={closedFunds} />
      )}
    </div>
  )
}

export default LaundryTab