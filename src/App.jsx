import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import LaundryTab from './components/LaundryTab'
import KitchenTab from './components/KitchenTab'

import './App.css'

function App() {
  const [user, setUser] = useState(null)
  const [email, setEmail] = useState('')
  const [activeTab, setActiveTab] = useState('laundry')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      setUser(session?.user ?? null)
      setLoading(false)
    }

    checkUser()

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null)
      }
    )

    return () => {
      listener.subscription.unsubscribe()
    }
  }, [])

  const ensureProfileExists = async (currentUser) => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', currentUser.id)
      .single()

    if (!data) {
      await supabase.from('profiles').insert([
        {
          id: currentUser.id,
          username: currentUser.email.split('@')[0],
        },
      ])
    }
  }

  const login = async () => {
    const { error } = await supabase.auth.signInWithOtp({ email })

    if (error) {
      alert(error.message)
    } else {
      alert('Check your email for login link!')
    }
  }

  const logout = async () => {
    await supabase.auth.signOut()
  }

  if (loading) {
    return <div>Loading...</div>
  }

  // Login screen
  if (!user) {
    return (
      <div className="login-container">
        <h2>🏠 Roommate Manager</h2>
        <input
          type="email"
          placeholder="Enter your email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button onClick={login}>Send Magic Link</button>
      </div>
    )
  }

  // Main app
  return (
    <div className="app-container">
      <header className="app-header">
        <h2>🏠 Roommate Manager</h2>
        <button onClick={logout} className="logout-btn">Logout</button>
      </header>

      {/* ↓ ADD Kitchen tab button here */}
      <div className="tab-navigation">
        <button 
          className={activeTab === 'laundry' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('laundry')}
        >
          💵 Laundry
        </button>
        <button 
          className={activeTab === 'kitchen' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('kitchen')}
        >
          🍳 Kitchen
        </button>
      </div>

      {/* ↓ ADD Kitchen tab render here */}
      <div className="tab-content">
        {activeTab === 'laundry' && <LaundryTab user={user} />}
        {activeTab === 'kitchen' && <KitchenTab user={user} />}
      </div>
    </div>
  )
}

export default App